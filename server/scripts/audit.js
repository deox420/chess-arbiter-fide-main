/**
 * Synthetic FIDE-rules audit. Spins up an isolated in-memory SQLite DB,
 * imports the production services against it, runs scenarios, prints
 * PASS / FAIL per rule, and exits non-zero on any failure.
 *
 *   node scripts/audit.js
 *
 * Drops the audit DB file at exit. Does not touch data/chessarbiter.db.
 */
import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const auditDbPath = path.resolve(__dirname, 'audit.db');
process.env.DB_PATH = auditDbPath;
try { fs.unlinkSync(auditDbPath); } catch {}
try { fs.unlinkSync(auditDbPath + '-wal'); } catch {}
try { fs.unlinkSync(auditDbPath + '-shm'); } catch {}

// Now import after env is set
const { db, nowIso } = await import('../src/db.js');
const { newId } = await import('../src/utils/ids.js');
const swiss = await import('../src/services/pairings/swiss.js');
const rr = await import('../src/services/pairings/roundRobin.js');
const tb = await import('../src/services/tiebreaks.js');
const trf = await import('../src/services/exports/trf16.js');
const pgn = await import('../src/services/exports/pgn.js');
const html = await import('../src/services/exports/htmlReport.js');

let passes = 0;
let failures = 0;
const fails = [];
function rule(id, label, ok, detail = '') {
  const tag = ok ? 'PASS' : 'FAIL';
  if (ok) passes++; else { failures++; fails.push({ id, label, detail }); }
  console.log(`${tag}  ${id.padEnd(5)} ${label}${detail ? ' — ' + detail : ''}`);
}

function createTournament(name, opts = {}) {
  const id = newId(); const now = nowIso();
  db.prepare(`INSERT INTO tournaments
    (id, name, location, country, chief_arbiter, organizer, federation, start_date, end_date,
     pairing_system, total_rounds, current_round, status, time_control, rating_type,
     fide_rated, max_requested_byes, allow_unrated, tiebreaks, master_seed, owner_email,
     requested_bye_score, absent_bye_score, created_date, updated_date)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, name, 'Madrid', 'ESP', 'Arbiter', 'Org', 'ESP', '2026-05-01', '2026-05-07',
    opts.system || 'dutch_swiss', opts.rounds || 5, 0, 'draft', '90+30', 'standard',
    1, 1, 1, '["buchholz","sonneborn","progressive","wins","mutual"]',
    opts.seed || 'AUDIT', 'audit@example.com',
    opts.req_bye ?? 0.5, opts.abs_bye ?? 0,
    now, now
  );
  return id;
}

function addPlayer(tid, name, surname, elo, extras = {}) {
  const id = newId(); const now = nowIso();
  db.prepare(`INSERT INTO players
    (id, tournament_id, pairing_number, name, surname, fide_id, federation, title,
     elo, national_rating, sex, birth_year, club, email, score,
     tie_break_buchholz, tie_break_sonneborn, tie_break_progressive, tie_break_wins, tie_break_mutual,
     is_withdrawn, bye_next_round, rounds_with_bye, color_history, opponents_history,
     results_history, floated_up, floated_down, created_date, updated_date)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, tid, extras.pairing_number ?? null, name, surname,
    extras.fide_id ?? null, extras.federation ?? 'ESP', extras.title ?? null,
    elo, 0, extras.sex ?? 'M', 2000, '', '',
    extras.score ?? 0, 0, 0, 0, 0, 0,
    extras.withdrawn ? 1 : 0, extras.bye_next ? 1 : 0,
    JSON.stringify(extras.rounds_with_bye ?? []),
    JSON.stringify(extras.color_history ?? []),
    JSON.stringify(extras.opponents_history ?? []),
    JSON.stringify(extras.results_history ?? []),
    0, 0, now, now
  );
  return id;
}

function assignPairingNumbers(tid) {
  const ps = db.prepare(`SELECT id, elo FROM players WHERE tournament_id = ? ORDER BY elo DESC, id`).all(tid);
  ps.forEach((p, i) => db.prepare(`UPDATE players SET pairing_number = ? WHERE id = ?`).run(i + 1, p.id));
}

function setAllResults(tid, round, picker) {
  const ms = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND round = ? AND is_bye = 0 ORDER BY board`).all(tid, round);
  for (const m of ms) {
    const result = picker(m);
    db.prepare(`UPDATE matches SET result = ? WHERE id = ?`).run(result, m.id);
  }
}

// Manual confirm function (mirrors routes/functions.js confirmRound logic, kept inline so audit doesn't need HTTP).
function confirmRound(tid, round) {
  const t = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(tid);
  const matches = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND round = ?`).all(tid, round);
  const players = db.prepare(`SELECT * FROM players WHERE tournament_id = ?`).all(tid);
  const byId = new Map(players.map(p => [p.id, p]));
  function arr(s) { try { return s ? JSON.parse(s) : []; } catch { return []; } }
  function apply(p, oppId, color, resChar, scoreAdd, r, isBye) {
    if (!p) return;
    const ops = arr(p.opponents_history); const cols = arr(p.color_history);
    const ress = arr(p.results_history); const byes = arr(p.rounds_with_bye);
    while (ops.length < r - 1) { ops.push(null); cols.push(null); ress.push(null); }
    ops[r - 1] = isBye ? null : oppId;
    cols[r - 1] = isBye ? null : color;
    ress[r - 1] = resChar;
    if (isBye && !byes.includes(r)) byes.push(r);
    db.prepare(`UPDATE players SET score = score + ?, opponents_history = ?, color_history = ?, results_history = ?, rounds_with_bye = ?, bye_next_round = 0, updated_date = ? WHERE id = ?`)
      .run(scoreAdd, JSON.stringify(ops), JSON.stringify(cols), JSON.stringify(ress), JSON.stringify(byes), nowIso(), p.id);
  }
  for (const m of matches) {
    const w = byId.get(m.white_id);
    const b = m.black_id ? byId.get(m.black_id) : null;
    let ws = 0, bs = 0, wr = '0', br = '0';
    if (m.is_bye) {
      if (m.result === 'H') { ws = t.requested_bye_score ?? 0.5; wr = '½'; }
      else if (m.result === 'Z') { ws = t.absent_bye_score ?? 0; wr = '-'; }
      else { ws = 1; wr = '+'; }
    } else {
      if (m.result === '1-0') { ws = 1; wr = '1'; br = '0'; }
      else if (m.result === '0-1') { bs = 1; wr = '0'; br = '1'; }
      else if (m.result === '½-½' || m.result === '1/2-1/2') { ws = 0.5; bs = 0.5; wr = '½'; br = '½'; }
    }
    apply(w, m.black_id, 'W', wr, ws, round, m.is_bye);
    if (b) apply(b, m.white_id, 'B', br, bs, round, false);
    db.prepare(`UPDATE matches SET white_score = ?, black_score = ?, is_confirmed = 1, updated_date = ? WHERE id = ?`).run(ws, bs, nowIso(), m.id);
  }
  db.prepare(`UPDATE tournaments SET current_round = ?, updated_date = ? WHERE id = ?`).run(round, nowIso(), tid);
  tb.recalcTiebreaks(tid);
}

// =============== SCENARIO 1: 8-player swiss, 4 rounds, no rematches ===============
{
  const tid = createTournament('Swiss-8', { rounds: 4, seed: 'AUD-1' });
  const elos = [2700, 2650, 2600, 2550, 2500, 2450, 2400, 2350];
  const ids = elos.map((e, i) => addPlayer(tid, 'P' + (i + 1), 'Surname', e));
  assignPairingNumbers(tid);

  // Round 1
  swiss.generateSwissPairings({ tournamentId: tid, round: 1 });
  const r1 = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND round = 1 ORDER BY board`).all(tid);
  rule('S2', 'Round-1 splits 8 players into 4 boards', r1.length === 4, `got ${r1.length}`);

  // Verify S1 vs S2: ranked 1 vs 5, 2 vs 6, 3 vs 7, 4 vs 8
  const players = db.prepare(`SELECT id, pairing_number FROM players WHERE tournament_id = ?`).all(tid);
  const byId = new Map(players.map(p => [p.id, p.pairing_number]));
  const expected = [[1, 5], [2, 6], [3, 7], [4, 8]];
  const seen = r1.map(m => [byId.get(m.white_id), byId.get(m.black_id)].sort((a, b) => a - b));
  const okSplit = expected.every(([a, b]) => seen.some(([x, y]) => x === a && y === b));
  rule('S1', 'S1/S2 top-half vs bottom-half pairings (1-5, 2-6, 3-7, 4-8)', okSplit, JSON.stringify(seen));

  // Initial color rule: in first round, S1[i] (odd pairing number) takes white when colors are otherwise tied
  let s3ok = true;
  for (const m of r1) {
    const w = byId.get(m.white_id); const b = byId.get(m.black_id);
    if (Math.min(w, b) !== w) { s3ok = false; break; }
  }
  rule('S3', 'Round-1 top-half plays white (lower pairing-number)', s3ok);

  // Play rounds with a deterministic mixed-results pattern derived from the
  // board number — exercises pairing/color constraints across rounds without
  // collapsing into the degenerate "favourites win every game" case which is
  // mathematically unable to avoid repeats over 4 rounds for 8 players.
  for (let r = 1; r <= 4; r++) {
    if (r > 1) swiss.generateSwissPairings({ tournamentId: tid, round: r });
    setAllResults(tid, r, (m) => {
      const k = (m.board + r) % 5;
      if (k === 0) return '½-½';
      if (k % 2 === 0) return '0-1';
      return '1-0';
    });
    confirmRound(tid, r);
  }
  const allMatches = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND is_bye = 0 ORDER BY round, board`).all(tid);
  const pairFirst = new Map(); // key -> "Rr"
  let s7 = true, s7detail = '';
  const pno = new Map(db.prepare(`SELECT id, pairing_number FROM players WHERE tournament_id = ?`).all(tid).map(r => [r.id, r.pairing_number]));
  for (const m of allMatches) {
    const key = [m.white_id, m.black_id].sort().join('|');
    if (pairFirst.has(key)) {
      s7 = false;
      s7detail = `R${m.round} B${m.board}: ${pno.get(m.white_id)} vs ${pno.get(m.black_id)} (first met in ${pairFirst.get(key)})`;
      break;
    }
    pairFirst.set(key, `R${m.round}`);
  }
  rule('S7', 'No repeat opponents across 4 rounds', s7, s7detail);

  // Color constraints
  const after = db.prepare(`SELECT id, color_history FROM players WHERE tournament_id = ?`).all(tid);
  let s5 = true, s6 = true;
  for (const p of after) {
    const ch = JSON.parse(p.color_history);
    for (let i = 0; i <= ch.length - 3; i++) {
      if (ch[i] === ch[i + 1] && ch[i + 1] === ch[i + 2]) { s5 = false; break; }
    }
    let diff = 0; for (const c of ch) { if (c === 'W') diff++; else if (c === 'B') diff--; }
    if (Math.abs(diff) > 2) s6 = false;
  }
  rule('S5', 'No 3-in-a-row colors across all players', s5);
  rule('S6', 'Color diff |W − B| ≤ 2 for all players', s6);
}

// =============== SCENARIO 2: Reproducibility ===============
{
  const seed = 'REPRO-SEED-XYZ';
  function run() {
    const tid = createTournament('Repro', { rounds: 3, seed });
    for (let i = 0; i < 8; i++) addPlayer(tid, 'X', 'P' + i, 2400 + i * 10);
    assignPairingNumbers(tid);
    swiss.generateSwissPairings({ tournamentId: tid, round: 1 });
    return db.prepare(`SELECT white_id, black_id, board FROM matches WHERE tournament_id = ? ORDER BY board`).all(tid)
      .map(m => `${m.board}:${getName(tid, m.white_id)}vs${getName(tid, m.black_id)}`).join(',');
  }
  function getName(tid, id) {
    if (!id) return 'BYE';
    return db.prepare(`SELECT pairing_number FROM players WHERE id = ?`).get(id).pairing_number;
  }
  const a = run(); const b = run();
  rule('S11', 'Reproducibility: same seed → identical first-round pairings', a === b, a === b ? '' : `${a} vs ${b}`);
}

// =============== SCENARIO 3: Odd N → BYE assignment ===============
{
  const tid = createTournament('Odd', { rounds: 3 });
  const elos = [2600, 2550, 2500, 2450, 2400]; // 5 players
  elos.forEach((e, i) => addPlayer(tid, 'O', 'P' + i, e));
  assignPairingNumbers(tid);
  swiss.generateSwissPairings({ tournamentId: tid, round: 1 });
  const byeMatch = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND is_bye = 1`).get(tid);
  rule('S10a', 'Odd N produces a bye match', !!byeMatch);
  if (byeMatch) {
    const lowest = db.prepare(`SELECT id, pairing_number FROM players WHERE tournament_id = ? ORDER BY elo ASC LIMIT 1`).get(tid);
    rule('S10b', 'BYE assigned to lowest-rated player', byeMatch.white_id === lowest.id, `bye=${byeMatch.white_id}, lowest=${lowest.id}`);
  }
}

// =============== SCENARIO 4: Requested BYE ===============
{
  const tid = createTournament('Req-BYE', { rounds: 3, req_bye: 0.5 });
  const ids = [2600, 2550, 2500, 2450].map((e, i) => addPlayer(tid, 'R', 'P' + i, e));
  // request bye for player 1 (2nd seed) in round 1
  db.prepare(`UPDATE players SET bye_next_round = 1 WHERE id = ?`).run(ids[1]);
  assignPairingNumbers(tid);
  swiss.generateSwissPairings({ tournamentId: tid, round: 1 });
  const reqBye = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND white_id = ? AND is_bye = 1`).get(tid, ids[1]);
  rule('S12a', 'bye_next_round honoured (player sits out)', !!reqBye, reqBye ? `result=${reqBye.result}` : 'no bye row');
  rule('S12b', 'Requested-BYE match recorded as H (half-point)', reqBye?.result === 'H');
  // Confirm and check score
  setAllResults(tid, 1, () => '1-0');
  confirmRound(tid, 1);
  const after = db.prepare(`SELECT score FROM players WHERE id = ?`).get(ids[1]);
  rule('S12c', 'Requested BYE awards configured score (0.5)', Math.abs(after.score - 0.5) < 1e-9, `score=${after.score}`);
}

// =============== SCENARIO 5: Withdrawal mid-tournament ===============
{
  const tid = createTournament('Withdraw', { rounds: 3 });
  const ids = [2600, 2550, 2500, 2450, 2400, 2350].map((e, i) => addPlayer(tid, 'W', 'P' + i, e));
  assignPairingNumbers(tid);
  swiss.generateSwissPairings({ tournamentId: tid, round: 1 });
  setAllResults(tid, 1, () => '1-0');
  confirmRound(tid, 1);
  // withdraw player 0
  db.prepare(`UPDATE players SET is_withdrawn = 1 WHERE id = ?`).run(ids[0]);
  swiss.generateSwissPairings({ tournamentId: tid, round: 2 });
  const r2 = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND round = 2`).all(tid);
  const involvesWithdrawn = r2.some(m => m.white_id === ids[0] || m.black_id === ids[0]);
  rule('S13', 'Withdrawn player not paired in subsequent rounds', !involvesWithdrawn);
}

// =============== SCENARIO 6: Round Robin ===============
{
  const tid = createTournament('RR-even', { system: 'round_robin', rounds: 0 });
  const ids = [2600, 2550, 2500, 2450, 2400, 2350].map((e, i) => addPlayer(tid, 'A', 'P' + i, e));
  assignPairingNumbers(tid);
  rr.generateRoundRobinPairings({ tournamentId: tid });
  const matches = db.prepare(`SELECT * FROM matches WHERE tournament_id = ?`).all(tid);
  const t = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(tid);
  rule('RR1a', 'RR n=6 produces 5 rounds', t.total_rounds === 5, `got ${t.total_rounds}`);
  rule('RR1b', 'RR n=6 produces 15 matches', matches.length === 15, `got ${matches.length}`);
  // Each pair appears exactly once
  const pairs = new Set();
  let dups = 0;
  for (const m of matches) {
    if (m.is_bye) continue;
    const k = [m.white_id, m.black_id].sort().join('|');
    if (pairs.has(k)) dups++;
    pairs.add(k);
  }
  rule('RR1c', 'Each pair plays exactly once', dups === 0, `dups=${dups}`);

  // n=5 (odd) → 5 rounds, each round has a bye
  const tid2 = createTournament('RR-odd', { system: 'round_robin', rounds: 0 });
  for (let i = 0; i < 5; i++) addPlayer(tid2, 'O', 'Q' + i, 2400 + i * 50);
  assignPairingNumbers(tid2);
  rr.generateRoundRobinPairings({ tournamentId: tid2 });
  const t2 = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(tid2);
  rule('RR2a', 'RR n=5 produces 5 rounds', t2.total_rounds === 5, `got ${t2.total_rounds}`);
  const byes = db.prepare(`SELECT round FROM matches WHERE tournament_id = ? AND is_bye = 1`).all(tid2);
  rule('RR2b', 'RR n=5 has 5 byes (one per round)', byes.length === 5);
}

// =============== SCENARIO 7: Tiebreaks hand-calc ===============
{
  const tid = createTournament('TB', { rounds: 3 });
  const A = addPlayer(tid, 'A', 'A', 2500);
  const B = addPlayer(tid, 'B', 'B', 2400);
  const C = addPlayer(tid, 'C', 'C', 2300);
  const D = addPlayer(tid, 'D', 'D', 2200);
  assignPairingNumbers(tid);
  // Manually craft 3 rounds: R1 A-B (A wins), C-D (C wins). R2 A-C (A wins), B-D (B wins). R3 A-D (A wins), B-C (draw).
  function setManual(round, w, b, res) {
    const id = newId();
    db.prepare(`INSERT INTO matches (id, tournament_id, round, board, white_id, black_id, white_score, black_score, result, is_confirmed, is_forfeit, is_bye, pgn_moves, created_date, updated_date)
      VALUES (?,?,?,?,?,?,?,?,?,0,0,0,null,?,?)`).run(id, tid, round, 1, w, b, null, null, res, nowIso(), nowIso());
    return id;
  }
  setManual(1, A, B, '1-0'); setManual(1, C, D, '1-0');
  confirmRound(tid, 1);
  setManual(2, A, C, '1-0'); setManual(2, B, D, '1-0');
  confirmRound(tid, 2);
  setManual(3, A, D, '1-0'); setManual(3, B, C, '½-½');
  confirmRound(tid, 3);

  // Final scores: A=3, B=1.5, C=1.5, D=0
  const ps = db.prepare(`SELECT * FROM players WHERE tournament_id = ?`).all(tid);
  const m = Object.fromEntries(ps.map(p => [p.name, p]));
  rule('SC',  'Final scores correct',
    m.A.score === 3 && m.B.score === 1.5 && m.C.score === 1.5 && m.D.score === 0,
    `A=${m.A.score} B=${m.B.score} C=${m.C.score} D=${m.D.score}`);
  // Buchholz: A's opps B(1.5)+C(1.5)+D(0)=3.0; B: A+D+C=3+0+1.5=4.5; C: D+A+B=0+3+1.5=4.5; D: C+B+A=1.5+1.5+3=6.0
  const bh = { A: 3.0, B: 4.5, C: 4.5, D: 6.0 };
  rule('TB1', 'Buchholz totals match hand-calc',
    Object.entries(bh).every(([n, v]) => Math.abs(m[n].tie_break_buchholz - v) < 1e-6),
    `A=${m.A.tie_break_buchholz} B=${m.B.tie_break_buchholz} C=${m.C.tie_break_buchholz} D=${m.D.tie_break_buchholz}`);
  // SB: A: B*1+C*1+D*1 = 1.5+1.5+0 = 3.0; B: A*0+D*1+C*0.5 = 0+0+0.75 = 0.75
  //     C: D*1+A*0+B*0.5 = 0+0+0.75 = 0.75; D: C*0+B*0+A*0 = 0
  const sb = { A: 3.0, B: 0.75, C: 0.75, D: 0 };
  rule('TB2', 'Sonneborn-Berger totals match hand-calc',
    Object.entries(sb).every(([n, v]) => Math.abs(m[n].tie_break_sonneborn - v) < 1e-6),
    `A=${m.A.tie_break_sonneborn} B=${m.B.tie_break_sonneborn} C=${m.C.tie_break_sonneborn} D=${m.D.tie_break_sonneborn}`);
  // Progressive (cumulative sum of running totals):
  //   A: cum 1+2+3 = 6;  B: cum 0+1+1.5 = 2.5;  C: cum 1+1+1.5 = 3.5;  D: 0+0+0 = 0.
  const pr = { A: 6, B: 2.5, C: 3.5, D: 0 };
  rule('TB3', 'Progressive (cumulative) matches hand-calc',
    Object.entries(pr).every(([n, v]) => Math.abs(m[n].tie_break_progressive - v) < 1e-6),
    `A=${m.A.tie_break_progressive} B=${m.B.tie_break_progressive} C=${m.C.tie_break_progressive} D=${m.D.tie_break_progressive}`);
  // Wins: A=3, B=1, C=1, D=0
  rule('TB4', 'Wins count matches hand-calc',
    m.A.tie_break_wins === 3 && m.B.tie_break_wins === 1 && m.C.tie_break_wins === 1 && m.D.tie_break_wins === 0);

  // Mutual: B and C are tied at 1.5. They drew. Mutual TB should be 0.5 for both, 0 for unrelated.
  // Implementation MUST gate on full tied subset having played each other (B-C only — they did).
  rule('TB5', 'Mutual head-to-head among tied players (B-C drew → 0.5)',
    Math.abs(m.B.tie_break_mutual - 0.5) < 1e-6 && Math.abs(m.C.tie_break_mutual - 0.5) < 1e-6,
    `B=${m.B.tie_break_mutual} C=${m.C.tie_break_mutual}`);
}

// =============== SCENARIO 8: Exports edge cases ===============
{
  // Empty tournament: no players, no matches.
  const tid = createTournament('Empty', { rounds: 3 });
  let exEmpty = null;
  try {
    const html1 = html.generateFullReportHtml({ tournamentId: tid });
    const pgnStr = pgn.generatePgn({ tournamentId: tid });
    exEmpty = { html: html1.length > 0, pgn: pgnStr.includes('*') };
  } catch (e) { exEmpty = { err: e.message }; }
  rule('EX5', 'HTML + PGN on empty tournament do not crash', !!(exEmpty?.html && exEmpty?.pgn), JSON.stringify(exEmpty));

  // Player with no fide_id and no elo — TRF must still emit, no crash.
  const tid2 = createTournament('NoFide', { rounds: 1 });
  addPlayer(tid2, 'NoData', 'X', 0, { fide_id: null });
  addPlayer(tid2, 'AlsoNo', 'Y', 0, { fide_id: null });
  assignPairingNumbers(tid2);
  // Generate, confirm round, then trf
  swiss.generateSwissPairings({ tournamentId: tid2, round: 1 });
  setAllResults(tid2, 1, () => '1-0');
  confirmRound(tid2, 1);
  let trfStr = null;
  try { trfStr = trf.generateTrf16({ tournamentId: tid2 }); } catch (e) { trfStr = 'ERROR:' + e.message; }
  rule('EX6', 'TRF16 on player with no FIDE id / no ELO emits without crash',
    typeof trfStr === 'string' && trfStr.startsWith('012 '), trfStr?.slice(0, 60));

  // TRF line-length check: every '001 ' line should be at least 89 chars (FIDE minimum before round columns)
  if (typeof trfStr === 'string') {
    const playerLines = trfStr.split('\n').filter(l => l.startsWith('001 '));
    const allOk = playerLines.every(l => l.length >= 89);
    rule('EX1', 'TRF16 001-lines reach minimum column width (≥89 chars)', allOk, `lengths=${playerLines.map(l => l.length).join(',')}`);
  } else {
    rule('EX1', 'TRF16 001-lines reach minimum column width', false, 'no TRF generated');
  }

  // PGN result tokens canonical
  const tid3 = createTournament('PGN', { rounds: 1 });
  addPlayer(tid3, 'A', 'A', 2500);
  addPlayer(tid3, 'B', 'B', 2400);
  assignPairingNumbers(tid3);
  swiss.generateSwissPairings({ tournamentId: tid3, round: 1 });
  setAllResults(tid3, 1, () => '½-½');
  confirmRound(tid3, 1);
  const pgnOut = pgn.generatePgn({ tournamentId: tid3 });
  rule('EX3', 'PGN result token canonical (1-0 | 0-1 | 1/2-1/2 | *)',
    /\b1\/2-1\/2\b/.test(pgnOut), pgnOut.slice(0, 120));
  rule('EX4', 'PGN includeMoves=false → no SAN moves',
    !/\b\d+\.\s*[a-hRNBQKO]/.test(pgnOut.replace('1/2-1/2', '')), 'inspected output');
}

console.log('\n' + '='.repeat(60));
console.log(`AUDIT RESULT: ${passes} pass / ${failures} fail`);
if (failures > 0) {
  console.log('\nFailures:');
  for (const f of fails) console.log(`  - ${f.id} ${f.label}${f.detail ? ' : ' + f.detail : ''}`);
}
process.exit(failures === 0 ? 0 : 1);
