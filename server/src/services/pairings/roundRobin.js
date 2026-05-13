import { db, nowIso } from '../../db.js';
import { newId } from '../../utils/ids.js';

/**
 * Berger / circle algorithm. Generates ALL rounds for a round-robin
 * tournament in one shot, returns array of matches.
 * If the player count is odd, inserts a dummy "BYE" slot that rotates.
 */
export function generateRoundRobinPairings({ tournamentId }) {
  const t = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(tournamentId);
  if (!t) throw new Error('tournament_not_found');

  const players = db
    .prepare(`SELECT * FROM players WHERE tournament_id = ? AND is_withdrawn = 0 ORDER BY pairing_number ASC, elo DESC`)
    .all(tournamentId);
  if (players.length < 2) throw new Error('not_enough_players');

  // If pairings already exist for any round, refuse.
  const has = db.prepare(`SELECT COUNT(*) AS c FROM matches WHERE tournament_id = ?`).get(tournamentId).c;
  if (has > 0) return db.prepare(`SELECT * FROM matches WHERE tournament_id = ? ORDER BY round, board`).all(tournamentId);

  let list = players.map((p) => p.id);
  const dummy = list.length % 2 === 1 ? '__BYE__' : null;
  if (dummy) list.push(dummy);

  const n = list.length;
  const totalRounds = n - 1;
  const rounds = [];

  // Berger fixed first player, rotate the rest
  let arr = list.slice();
  for (let r = 0; r < totalRounds; r++) {
    const roundPairs = [];
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      // Alternate colors per Berger: in even rounds (0-indexed), top player is white;
      // for inner pairs, alternate as the algorithm dictates.
      const white = i % 2 === r % 2 ? a : b;
      const black = white === a ? b : a;
      roundPairs.push([white, black]);
    }
    rounds.push(roundPairs);
    // Rotate: keep arr[0] fixed, move last to position 1
    arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
  }

  // Update tournament total_rounds if 0 / different
  db.prepare(`UPDATE tournaments SET total_rounds = ?, updated_date = ? WHERE id = ?`).run(totalRounds, nowIso(), tournamentId);

  const insert = db.prepare(
    `INSERT INTO matches (id, tournament_id, round, board, white_id, black_id, white_score, black_score, result, is_confirmed, is_forfeit, is_bye, pgn_moves, created_date, updated_date)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  );
  const now = nowIso();
  const created = [];
  const tx = db.transaction(() => {
    rounds.forEach((roundPairs, idx) => {
      const round = idx + 1;
      let board = 1;
      for (const [w, b] of roundPairs) {
        const id = newId();
        if (w === '__BYE__' || b === '__BYE__') {
          const real = w === '__BYE__' ? b : w;
          insert.run(id, tournamentId, round, board++, real, null, 1, 0, '+', 1, 0, 1, null, now, now);
          created.push({ id, round, white_id: real, is_bye: true });
        } else {
          insert.run(id, tournamentId, round, board++, w, b, null, null, '*', 0, 0, 0, null, now, now);
          created.push({ id, round, white_id: w, black_id: b });
        }
      }
    });
  });
  tx();
  return created;
}
