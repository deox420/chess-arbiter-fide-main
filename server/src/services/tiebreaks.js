import { db, nowIso } from '../db.js';

/**
 * Recompute tie-breaks for all players in a tournament after a confirmed round.
 *  - Buchholz (full): sum of all opponents' final scores.
 *      For a bye/unplayed round, virtual opponent score = the player's own score
 *      at the time of the bye + 0.5 per remaining round (FIDE TT 5.3.1 simplified).
 *  - Sonneborn-Berger: sum(opponent_score * own_result_against_them).
 *  - Progressive (cumulative): sum of running totals across rounds.
 *  - Wins: number of rounds with result == 1 (and not BYE-W like '+').
 *  - Mutual: best treated only when relevant; placeholder = direct result.
 */
export function recalcTiebreaks(tournamentId) {
  const players = db.prepare(`SELECT * FROM players WHERE tournament_id = ?`).all(tournamentId);
  const tournament = db.prepare(`SELECT total_rounds FROM tournaments WHERE id = ?`).get(tournamentId);
  const totalRounds = tournament?.total_rounds ?? 0;
  const byId = new Map(players.map((p) => [p.id, p]));

  const hist = (p) => ({
    opponents: safeArr(p.opponents_history),
    results: safeArr(p.results_history),
    colors: safeArr(p.color_history),
    byes: safeArr(p.rounds_with_bye),
  });

  const finalScore = (id) => byId.get(id)?.score ?? 0;

  // Running totals (progressive needs round-by-round)
  function progressive(p) {
    const h = hist(p);
    let cum = 0;
    let total = 0;
    for (let i = 0; i < h.results.length; i++) {
      cum += scoreOf(h.results[i]);
      total += cum;
    }
    return total;
  }

  function buchholz(p) {
    const h = hist(p);
    let sum = 0;
    for (let i = 0; i < h.opponents.length; i++) {
      const oppId = h.opponents[i];
      if (oppId && byId.has(oppId)) {
        sum += finalScore(oppId);
      } else {
        // virtual opponent for bye / unplayed
        sum += (p.score ?? 0) + Math.max(0, totalRounds - h.opponents.length) * 0.5;
      }
    }
    return sum;
  }

  function sonneborn(p) {
    const h = hist(p);
    let sum = 0;
    for (let i = 0; i < h.opponents.length; i++) {
      const oppId = h.opponents[i];
      const res = scoreOf(h.results[i]);
      const oppScore = oppId && byId.has(oppId) ? finalScore(oppId) : (p.score ?? 0);
      sum += oppScore * res;
    }
    return sum;
  }

  function wins(p) {
    return safeArr(p.results_history).filter((r) => r === '1').length;
  }

  // Pre-group players by final score so we can check whether the whole
  // tied subset met. FIDE direct-encounter rule (C.02.13.4): the mutual
  // tiebreak is meaningful only when every member of the tied group has
  // played every other member. Otherwise it returns 0 for everyone.
  const scoreGroups = new Map();
  for (const p of players) {
    const key = (p.score ?? 0).toFixed(4);
    if (!scoreGroups.has(key)) scoreGroups.set(key, []);
    scoreGroups.get(key).push(p);
  }
  const fullMet = new Map(); // playerId → score added or null
  for (const [, group] of scoreGroups) {
    if (group.length < 2) continue;
    const opponents = group.map((p) => new Set(safeArr(p.opponents_history).filter(Boolean)));
    let complete = true;
    for (let i = 0; i < group.length && complete; i++) {
      for (let j = 0; j < group.length && complete; j++) {
        if (i === j) continue;
        if (!opponents[i].has(group[j].id)) complete = false;
      }
    }
    if (!complete) continue;
    // All met — compute each player's score against the rest of the subset.
    for (const p of group) {
      const h = hist(p);
      const setIds = new Set(group.map((g) => g.id));
      let s = 0;
      for (let i = 0; i < h.opponents.length; i++) {
        if (h.opponents[i] && setIds.has(h.opponents[i])) {
          s += scoreOf(h.results[i]);
        }
      }
      fullMet.set(p.id, s);
    }
  }
  function mutual(p) {
    return fullMet.has(p.id) ? fullMet.get(p.id) : 0;
  }

  const upd = db.prepare(`
    UPDATE players SET
      tie_break_buchholz = ?, tie_break_sonneborn = ?, tie_break_progressive = ?,
      tie_break_wins = ?, tie_break_mutual = ?, updated_date = ?
    WHERE id = ?
  `);

  const now = nowIso();
  const tx = db.transaction(() => {
    for (const p of players) {
      upd.run(buchholz(p), sonneborn(p), progressive(p), wins(p), mutual(p), now, p.id);
    }
  });
  tx();
  return { ok: true, players: players.length };
}

export function scoreOf(r) {
  if (r === '1' || r === '+' || r === 'W') return 1;
  if (r === '½' || r === '0.5' || r === 'D' || r === '=') return 0.5;
  return 0;
}

function safeArr(s) {
  try { return s ? JSON.parse(s) : []; } catch { return []; }
}
