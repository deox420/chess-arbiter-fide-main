import { db } from '../../db.js';
import dayjs from 'dayjs';

function pgnDate(s) {
  const d = dayjs(s);
  if (!s || !d.isValid()) return '????.??.??';
  return d.format('YYYY.MM.DD');
}
function safeName(p) { return p ? `${p.surname || ''}, ${p.name || ''}`.trim() : 'Unknown'; }
function resultToken(m) {
  if (m.is_bye) return m.result === 'H' ? '*' : '1-0';
  if (m.result === '1-0' || m.result === '0-1' || m.result === '½-½' || m.result === '1/2-1/2') {
    return m.result === '½-½' ? '1/2-1/2' : m.result;
  }
  return '*';
}

function gameBlock({ t, m, white, black }, includeMoves) {
  const tags = [
    ['Event', t.name || 'ChessArbiter Event'],
    ['Site', `${t.location || ''}${t.country ? ', ' + t.country : ''}`.trim() || 'Unknown'],
    ['Date', pgnDate(t.start_date)],
    ['Round', String(m.round)],
    ['White', safeName(white)],
    ['Black', safeName(black)],
    ['Result', resultToken(m)],
    ['WhiteElo', String(white?.elo || '')],
    ['BlackElo', String(black?.elo || '')],
    white?.title ? ['WhiteTitle', white.title] : null,
    black?.title ? ['BlackTitle', black.title] : null,
    ['WhiteFideId', String(white?.fide_id || '')],
    ['BlackFideId', String(black?.fide_id || '')],
  ].filter(Boolean);

  const tagLines = tags.map(([k, v]) => `[${k} "${String(v).replace(/"/g, '\\"')}"]`).join('\n');
  const body = includeMoves && m.pgn_moves ? '\n\n' + m.pgn_moves.trim() + ' ' + resultToken(m) : '\n\n' + resultToken(m);
  return tagLines + body;
}

export function generatePgn({ tournamentId, includeMoves = false }) {
  const t = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(tournamentId);
  if (!t) throw new Error('tournament_not_found');
  const matches = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND black_id IS NOT NULL ORDER BY round, board`).all(tournamentId);
  if (matches.length === 0) {
    return `[Event "${t.name}"]\n[Result "*"]\n\n*\n`;
  }
  const players = new Map(db.prepare(`SELECT * FROM players WHERE tournament_id = ?`).all(tournamentId).map((p) => [p.id, p]));
  return matches.map((m) => gameBlock({ t, m, white: players.get(m.white_id), black: players.get(m.black_id) }, includeMoves)).join('\n\n') + '\n';
}

export function generateRoundPgn({ tournamentId, round, includeMoves = false }) {
  const t = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(tournamentId);
  if (!t) throw new Error('tournament_not_found');
  const matches = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND round = ? AND black_id IS NOT NULL ORDER BY board`).all(tournamentId, round);
  if (matches.length === 0) return `[Event "${t.name}"]\n[Round "${round}"]\n[Result "*"]\n\n*\n`;
  const players = new Map(db.prepare(`SELECT * FROM players WHERE tournament_id = ?`).all(tournamentId).map((p) => [p.id, p]));
  return matches.map((m) => gameBlock({ t, m, white: players.get(m.white_id), black: players.get(m.black_id) }, includeMoves)).join('\n\n') + '\n';
}
