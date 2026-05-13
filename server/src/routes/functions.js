import express from 'express';
import { db, nowIso } from '../db.js';
import { newId } from '../utils/ids.js';
import { generateSwissPairings } from '../services/pairings/swiss.js';
import { generateRoundRobinPairings } from '../services/pairings/roundRobin.js';
import { recalcTiebreaks, scoreOf } from '../services/tiebreaks.js';
import { generateRoundHtml, generateFullReportHtml } from '../services/exports/htmlReport.js';
import { generateTrf16 } from '../services/exports/trf16.js';
import { generatePgn, generateRoundPgn } from '../services/exports/pgn.js';
import { fairPlayCsv, fairPlayPdf } from '../services/exports/fairPlayReport.js';
import { isOwnerOrChief } from '../middleware/auth.js';

const router = express.Router();

router.post('/generateSwissPairings', (req, res) => {
  try {
    const { tournament_id, round } = req.body || {};
    if (!tournament_id || !round) return res.status(400).json({ error: 'missing_params' });
    const data = generateSwissPairings({ tournamentId: tournament_id, round: Number(round), advanced: false });
    res.json({ ok: true, matches: data });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/generateAdvancedSwissPairings', (req, res) => {
  try {
    const { tournament_id, round } = req.body || {};
    if (!tournament_id || !round) return res.status(400).json({ error: 'missing_params' });
    const data = generateSwissPairings({ tournamentId: tournament_id, round: Number(round), advanced: true });
    res.json({ ok: true, matches: data });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/generateRoundRobinPairings', (req, res) => {
  try {
    const { tournament_id } = req.body || {};
    if (!tournament_id) return res.status(400).json({ error: 'missing_tournament_id' });
    const data = generateRoundRobinPairings({ tournamentId: tournament_id });
    res.json({ ok: true, matches: data });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/calculateAdvancedTiebreaks', (req, res) => {
  try {
    const { tournament_id } = req.body || {};
    if (!tournament_id) return res.status(400).json({ error: 'missing_tournament_id' });
    const r = recalcTiebreaks(tournament_id);
    res.json(r);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/logArbiterAction', (req, res) => {
  const { tournament_id, action_type, description, old_value, new_value } = req.body || {};
  if (!action_type) return res.status(400).json({ error: 'missing_action_type' });
  const id = newId();
  const now = nowIso();
  db.prepare(
    `INSERT INTO arbiter_logs (id, tournament_id, user_email, action_type, description, old_value, new_value, created_date)
     VALUES (?,?,?,?,?,?,?,?)`
  ).run(
    id,
    tournament_id || null,
    req.user?.email || null,
    action_type,
    description || '',
    old_value !== undefined ? JSON.stringify(old_value) : null,
    new_value !== undefined ? JSON.stringify(new_value) : null,
    now
  );
  res.json({ ok: true, id });
});

/**
 * Confirm a round: apply all match results to player histories, update scores,
 * recompute tiebreaks, then bump tournament.current_round.
 */
router.post('/confirmRound', (req, res) => {
  const { tournament_id, round } = req.body || {};
  if (!tournament_id || !round) return res.status(400).json({ error: 'missing_params' });

  const t = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(tournament_id);
  if (!t) return res.status(404).json({ error: 'tournament_not_found' });

  const matches = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND round = ?`).all(tournament_id, round);
  if (matches.length === 0) return res.status(400).json({ error: 'no_matches' });

  // Refuse if any match is still '*'
  const pending = matches.filter((m) => !m.result || m.result === '*');
  if (pending.length > 0) return res.status(400).json({ error: 'pending_results', count: pending.length });

  const players = db.prepare(`SELECT * FROM players WHERE tournament_id = ?`).all(tournament_id);
  const byId = new Map(players.map((p) => [p.id, p]));

  const tx = db.transaction(() => {
    for (const m of matches) {
      const w = byId.get(m.white_id);
      const b = m.black_id ? byId.get(m.black_id) : null;
      let wScore = 0, bScore = 0;
      let wRes = '0', bRes = '0';
      if (m.is_bye) {
        if (m.result === 'H') { wScore = t.requested_bye_score ?? 0.5; wRes = '½'; }
        else if (m.result === 'Z') { wScore = t.absent_bye_score ?? 0; wRes = '-'; }
        else { wScore = 1; wRes = '+'; }
      } else {
        if (m.result === '1-0') { wScore = 1; bScore = 0; wRes = '1'; bRes = '0'; }
        else if (m.result === '0-1') { wScore = 0; bScore = 1; wRes = '0'; bRes = '1'; }
        else if (m.result === '½-½' || m.result === '1/2-1/2') { wScore = 0.5; bScore = 0.5; wRes = '½'; bRes = '½'; }
        else if (m.result === '+/-') { wScore = 1; bScore = 0; wRes = '+'; bRes = '-'; }
        else if (m.result === '-/+') { wScore = 0; bScore = 1; wRes = '-'; bRes = '+'; }
      }

      applyToPlayer(w, m.black_id, 'W', wRes, wScore, round, m.is_bye);
      if (b) applyToPlayer(b, m.white_id, 'B', bRes, bScore, round, false);

      // ensure white_score/black_score persist
      db.prepare(`UPDATE matches SET white_score = ?, black_score = ?, is_confirmed = 1, updated_date = ? WHERE id = ?`)
        .run(wScore, bScore, nowIso(), m.id);
    }
    db.prepare(`UPDATE tournaments SET current_round = ?, updated_date = ? WHERE id = ?`)
      .run(Math.max(t.current_round, Number(round)), nowIso(), tournament_id);
  });
  tx();

  recalcTiebreaks(tournament_id);
  res.json({ ok: true });
});

function applyToPlayer(p, oppId, color, resChar, scoreAdd, round, isBye) {
  if (!p) return;
  const opps = safeArr(p.opponents_history);
  const cols = safeArr(p.color_history);
  const ress = safeArr(p.results_history);
  const byes = safeArr(p.rounds_with_bye);
  // Ensure arrays are at correct length (pad nulls for any missed rounds)
  while (opps.length < round - 1) { opps.push(null); cols.push(null); ress.push(null); }
  opps[round - 1] = isBye ? null : oppId;
  cols[round - 1] = isBye ? null : color;
  ress[round - 1] = resChar;
  if (isBye && !byes.includes(round)) byes.push(round);
  db.prepare(
    `UPDATE players SET score = score + ?, opponents_history = ?, color_history = ?, results_history = ?, rounds_with_bye = ?, bye_next_round = 0, updated_date = ? WHERE id = ?`
  ).run(scoreAdd, JSON.stringify(opps), JSON.stringify(cols), JSON.stringify(ress), JSON.stringify(byes), nowIso(), p.id);
}
function safeArr(s) { try { return s ? JSON.parse(s) : []; } catch { return []; } }

router.post('/generateRoundPdf', (req, res) => {
  try {
    const { tournament_id, round } = req.body || {};
    if (!tournament_id || !round) return res.status(400).json({ error: 'missing_params' });
    const html = generateRoundHtml({ tournamentId: tournament_id, round: Number(round) });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="round-${round}.html"`);
    res.send(html);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/generateFullReportPdf', (req, res) => {
  try {
    const { tournament_id } = req.body || {};
    if (!tournament_id) return res.status(400).json({ error: 'missing_tournament_id' });
    const html = generateFullReportHtml({ tournamentId: tournament_id });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="report.html"`);
    res.send(html);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/generateTrf16', (req, res) => {
  try {
    const { tournament_id } = req.body || {};
    if (!tournament_id) return res.status(400).json({ error: 'missing_tournament_id' });
    if (!isOwnerOrChief(tournament_id, req.user.email)) return res.status(403).json({ error: 'forbidden' });
    const text = generateTrf16({ tournamentId: tournament_id });
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="tournament.trf"`);
    res.send(text);
  } catch (e) {
    const code = e.code === 409 ? 409 : 400;
    res.status(code).json({ error: e.message });
  }
});

router.post('/generatePgn', (req, res) => {
  try {
    const { tournament_id, includeMoves = false } = req.body || {};
    if (!tournament_id) return res.status(400).json({ error: 'missing_tournament_id' });
    const text = generatePgn({ tournamentId: tournament_id, includeMoves: !!includeMoves });
    res.setHeader('Content-Type', 'application/x-chess-pgn; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="tournament.pgn"`);
    res.send(text);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/generateRoundPgn', (req, res) => {
  try {
    const { tournament_id, round, includeMoves = false } = req.body || {};
    if (!tournament_id || !round) return res.status(400).json({ error: 'missing_params' });
    const text = generateRoundPgn({ tournamentId: tournament_id, round: Number(round), includeMoves: !!includeMoves });
    res.setHeader('Content-Type', 'application/x-chess-pgn; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="round-${round}.pgn"`);
    res.send(text);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/generateFairPlayReport', (req, res) => {
  const { tournament_id, format = 'pdf' } = req.body || {};
  if (!tournament_id) return res.status(400).json({ error: 'missing_tournament_id' });
  try {
    if (format === 'csv') {
      const csv = fairPlayCsv(tournament_id);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="fair-play.csv"`);
      return res.send(csv);
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="fair-play.pdf"`);
    fairPlayPdf(tournament_id, res);
  } catch (e) { res.status(400).json({ error: e.message }); }
});

export default router;
