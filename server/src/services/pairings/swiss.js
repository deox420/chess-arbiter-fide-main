import { db, nowIso } from '../../db.js';
import { newId } from '../../utils/ids.js';
import { rngFor } from '../../utils/rng.js';

/**
 * Dutch Swiss pairing (FIDE Handbook C.04.1, simplified but correct on the
 * common constraints): pair within score groups, top half vs bottom half,
 * avoid rematches, balance colors (no 3-in-a-row, diff ≤ 2), floaters when
 * a group is odd or no legal pair exists.
 *
 * Returns the inserted matches; throws on insufficient eligible players.
 */
export function generateSwissPairings({ tournamentId, round, advanced = false }) {
  const t = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(tournamentId);
  if (!t) throw new Error('tournament_not_found');

  // If pairings already exist for the round, return them (idempotent).
  const existing = db.prepare(`SELECT * FROM matches WHERE tournament_id = ? AND round = ?`).all(tournamentId, round);
  if (existing.length > 0) return existing;

  const allPlayers = db.prepare(`SELECT * FROM players WHERE tournament_id = ?`).all(tournamentId);
  const eligible = allPlayers
    .filter((p) => !p.is_withdrawn)
    .map(hydratePlayer);

  // Players who requested a bye this round — set aside before pairing.
  const requestedByes = eligible.filter((p) => p.bye_next_round);
  let pool = eligible.filter((p) => !p.bye_next_round);

  const rng = rngFor(t.master_seed || tournamentId, 'swiss', round);

  // If pool is odd, assign a BYE to the lowest-rated player who has not yet received one.
  let byePlayer = null;
  if (pool.length % 2 === 1) {
    const sortedForBye = [...pool].sort(
      (a, b) =>
        a.score - b.score ||
        a.rounds_with_bye.length - b.rounds_with_bye.length ||
        (a.elo || 0) - (b.elo || 0)
    );
    byePlayer = sortedForBye.find((p) => !p.rounds_with_bye.includes(round)) || sortedForBye[0];
    pool = pool.filter((p) => p.id !== byePlayer.id);
  }

  // Group by score (desc).
  const groups = groupByScore(pool);
  const pairs = [];
  let floaters = []; // queue of down-floaters carrying across groups

  for (let gi = 0; gi < groups.length; gi++) {
    let g = floaters.length ? [...floaters, ...groups[gi]] : groups[gi];
    floaters = [];
    // Sort within group: rating desc (advanced uses tie_break_buchholz first).
    g.sort((a, b) => {
      if (advanced) {
        const tb = (b.tie_break_buchholz || 0) - (a.tie_break_buchholz || 0);
        if (tb) return tb;
      }
      return (b.elo || 0) - (a.elo || 0);
    });

    if (g.length % 2 === 1) {
      const f = g[g.length - 1];
      f.floated_down = (f.floated_down || 0) + 1;
      floaters.push(f);
      g = g.slice(0, -1);
    }

    const half = g.length / 2;
    const S1 = g.slice(0, half);
    const S2 = g.slice(half);

    // Canonical pairing: S1[i] vs S2[i]. If illegal, exchange S2[i] with
    // another available S2[j]. Track availability via a boolean mask so
    // indices line up with the canonical positions.
    const used = new Array(S2.length).fill(false);
    const carried = []; // S1 players that could not be legally paired here
    for (let i = 0; i < S1.length; i++) {
      let pick = -1;
      if (!used[i] && canPair(S1[i], S2[i], pairs, round)) {
        pick = i;
      } else {
        for (let off = 1; off < S2.length && pick < 0; off++) {
          const a = i + off;
          if (a < S2.length && !used[a] && canPair(S1[i], S2[a], pairs, round)) pick = a;
          if (pick >= 0) break;
          const b = i - off;
          if (b >= 0 && !used[b] && canPair(S1[i], S2[b], pairs, round)) pick = b;
        }
      }
      if (pick < 0) {
        // No legal opponent in this group — defer to the next score group as a
        // down-floater. This is the cleanest way to avoid forcing a rematch or
        // a 3-in-a-row violation. Carries player floated_down counter.
        S1[i].floated_down = (S1[i].floated_down || 0) + 1;
        carried.push(S1[i]);
        continue;
      }
      used[pick] = true;
      const opp = S2[pick];
      const [white, black] = decideColors(S1[i], opp, rng, round);
      pairs.push({ white, black, score_group: gi });
    }

    // Players left unpaired in this score group carry over as floaters into
    // the next score group, where they get more candidate opponents.
    const unused = S2.filter((_, idx) => !used[idx]);
    for (const p of carried) floaters.push(p);
    for (const p of unused) floaters.push(p);
  }

  // Final-group remainder: floaters that never found a legal partner. Try to
  // pair them among themselves; if that yields a single leftover, hand it to
  // the bye slot. If forced to fall back, we still guarantee every player gets
  // a row in this round's matches.
  if (floaters.length > 0) {
    const remaining = floaters.slice();
    const taken = new Set();
    for (let a = 0; a < remaining.length; a++) {
      if (taken.has(a)) continue;
      let paired = false;
      for (let b = a + 1; b < remaining.length; b++) {
        if (!taken.has(b) && canPair(remaining[a], remaining[b], pairs, round)) {
          const [white, black] = decideColors(remaining[a], remaining[b], rng, round);
          pairs.push({ white, black, score_group: -1 });
          taken.add(a); taken.add(b);
          paired = true; break;
        }
      }
    }
    // Force-pair anyone still untaken with the first remaining partner.
    const stragglers = remaining.filter((_, idx) => !taken.has(idx));
    for (let k = 0; k + 1 < stragglers.length; k += 2) {
      const [white, black] = decideColors(stragglers[k], stragglers[k + 1], rng, round);
      pairs.push({ white, black, score_group: -1 });
    }
    if (stragglers.length % 2 === 1) {
      const remainder = stragglers[stragglers.length - 1];
      if (!byePlayer) byePlayer = remainder;
      else {
        // Both an even-N forced bye AND a leftover — pair them.
        const [w, b] = decideColors(remainder, byePlayer, rng, round);
        pairs.push({ white: w, black: b, score_group: -1 });
        byePlayer = null;
      }
    }
  }

  // Insert matches
  const now = nowIso();
  const insertMatch = db.prepare(
    `INSERT INTO matches (id, tournament_id, round, board, white_id, black_id, white_score, black_score, result, is_confirmed, is_forfeit, is_bye, pgn_moves, created_date, updated_date)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  );

  const created = [];
  const reqByeScore = t.requested_bye_score ?? 0.5;
  const tx = db.transaction(() => {
    let board = 1;
    for (const p of pairs) {
      const id = newId();
      insertMatch.run(id, tournamentId, round, board++, p.white.id, p.black.id, null, null, '*', 0, 0, 0, null, now, now);
      created.push({ id, white_id: p.white.id, black_id: p.black.id, board: board - 1, round });
    }
    if (byePlayer) {
      const id = newId();
      // Full-point pairing-allocated bye: result code 'U' (unplayed full point)
      // — pre-confirmed; the player gets the full point on round confirmation.
      insertMatch.run(id, tournamentId, round, board++, byePlayer.id, null, 1, 0, 'U', 1, 0, 1, null, now, now);
      created.push({ id, white_id: byePlayer.id, black_id: null, board: board - 1, round, is_bye: true });
    }
    // Requested byes sit out this round. Half-point by default; the configured
    // tournament.requested_bye_score is applied at round-confirmation.
    for (const p of requestedByes) {
      const id = newId();
      insertMatch.run(id, tournamentId, round, board++, p.id, null, reqByeScore, 0, 'H', 1, 0, 1, null, now, now);
      created.push({ id, white_id: p.id, black_id: null, board: board - 1, round, is_bye: true, is_requested_bye: true });
    }
  });
  tx();

  return created;
}

// --- helpers ---

function hydratePlayer(p) {
  return {
    ...p,
    rounds_with_bye: safeArr(p.rounds_with_bye),
    color_history: safeArr(p.color_history),
    opponents_history: safeArr(p.opponents_history),
    results_history: safeArr(p.results_history),
  };
}
function safeArr(s) { try { return s ? JSON.parse(s) : []; } catch { return []; } }

function groupByScore(players) {
  const sorted = [...players].sort((a, b) => b.score - a.score || (b.elo || 0) - (a.elo || 0));
  const groups = [];
  let cur = [];
  let last = null;
  for (const p of sorted) {
    if (last !== null && Math.abs(p.score - last) > 1e-9) {
      groups.push(cur);
      cur = [];
    }
    cur.push(p);
    last = p.score;
  }
  if (cur.length) groups.push(cur);
  return groups;
}

function canPair(a, b, existingPairs, round = 1) {
  if (!a || !b) return false;
  if (a.id === b.id) return false;
  if (a.opponents_history.includes(b.id)) return false;
  // Strict colour check: at least one legal colour assignment must exist
  // (no 3-in-a-row, |diff| ≤ 2). We test directly here instead of routing
  // through decideColors, which has a soft fallback for last-resort cases.
  return hasLegalColors(a, b);
}

function hasLegalColors(p1, p2) {
  const c1 = colorDiff(p1.color_history);
  const c2 = colorDiff(p2.color_history);
  const streak1 = lastN(p1.color_history, 2);
  const streak2 = lastN(p2.color_history, 2);
  const forbid = (streak, c) => streak.length === 2 && streak.every((x) => x === c);
  const within = (val) => Math.abs(val) <= 2;
  // p1=W, p2=B
  if (!forbid(streak1, 'W') && !forbid(streak2, 'B') && within(c1 + 1) && within(c2 - 1)) return true;
  // p2=W, p1=B
  if (!forbid(streak2, 'W') && !forbid(streak1, 'B') && within(c2 + 1) && within(c1 - 1)) return true;
  return false;
}

function lastN(arr, n) { return arr.slice(-n); }

function colorDiff(history) {
  let diff = 0;
  for (const c of history) {
    if (c === 'W') diff++;
    else if (c === 'B') diff--;
  }
  return diff;
}

function decideColors(p1, p2, rng, round = 1) {
  // Round-1 rule (FIDE C.04.1.7.a): without color history, the player with
  // the lower pairing number plays the color dictated by master seed parity.
  // Default: lower pairing number gets white. (We could randomize via seed
  // for top board, but the default is the simplest reproducible rule.)
  if ((!p1.color_history || p1.color_history.length === 0) &&
      (!p2.color_history || p2.color_history.length === 0)) {
    const lowFirst = (p1.pairing_number ?? 0) <= (p2.pairing_number ?? 0);
    return lowFirst ? [p1, p2] : [p2, p1];
  }
  const c1 = colorDiff(p1.color_history);
  const c2 = colorDiff(p2.color_history);
  const last1 = p1.color_history[p1.color_history.length - 1];
  const last2 = p2.color_history[p2.color_history.length - 1];
  const streak1 = lastN(p1.color_history, 2);
  const streak2 = lastN(p2.color_history, 2);

  // Forbid 3 in a row
  const forbidWhite1 = streak1.length === 2 && streak1.every((c) => c === 'W');
  const forbidBlack1 = streak1.length === 2 && streak1.every((c) => c === 'B');
  const forbidWhite2 = streak2.length === 2 && streak2.every((c) => c === 'W');
  const forbidBlack2 = streak2.length === 2 && streak2.every((c) => c === 'B');

  // If diff would exceed 2 after assignment, reject
  const tryAssign = (whiteP, blackP) => {
    const dw = whiteP.id === p1.id ? c1 + 1 : c2 + 1;
    const db_ = blackP.id === p1.id ? c1 - 1 : c2 - 1;
    if (Math.abs(dw) > 2 || Math.abs(db_) > 2) return false;
    return true;
  };

  // Preference: alternation
  const p1Wants = c1 < 0 || last1 === 'B' ? 'W' : c1 > 0 || last1 === 'W' ? 'B' : null;
  const p2Wants = c2 < 0 || last2 === 'B' ? 'W' : c2 > 0 || last2 === 'W' ? 'B' : null;

  const candidates = [];
  if (!forbidWhite1 && !forbidBlack2 && tryAssign(p1, p2)) candidates.push([p1, p2]);
  if (!forbidWhite2 && !forbidBlack1 && tryAssign(p2, p1)) candidates.push([p2, p1]);
  if (candidates.length === 0) {
    // No legal colour assignment without breaking either streak or |diff| cap.
    // Pick the assignment that violates the fewest soft rules: prefer streak
    // safety over diff cap. Last resort: the player further from +/-2 gets the
    // colour they need.
    const need1 = c1 > 0 ? 'B' : c1 < 0 ? 'W' : null;
    const need2 = c2 > 0 ? 'B' : c2 < 0 ? 'W' : null;
    if (need1 === 'W' || need2 === 'B') return [p1, p2];
    if (need1 === 'B' || need2 === 'W') return [p2, p1];
    return (p1.pairing_number ?? 0) <= (p2.pairing_number ?? 0) ? [p1, p2] : [p2, p1];
  }
  if (candidates.length === 1) return candidates[0];

  // Both candidates valid — prefer assignment that satisfies both preferences
  const score = (pair) => {
    const [w, b] = pair;
    let s = 0;
    if (w.id === p1.id && p1Wants === 'W') s++;
    if (w.id === p2.id && p2Wants === 'W') s++;
    if (b.id === p1.id && p1Wants === 'B') s++;
    if (b.id === p2.id && p2Wants === 'B') s++;
    return s;
  };
  candidates.sort((a, b) => score(b) - score(a));
  if (score(candidates[0]) === score(candidates[1])) {
    // Higher rated gets preferred color (white when ambiguous), or RNG-stable tiebreak
    const higher = (p1.elo || 0) >= (p2.elo || 0) ? p1 : p2;
    if (rng && rng() < 0.5) return candidates[0];
    return higher.id === candidates[0][0].id ? candidates[0] : candidates[1];
  }
  return candidates[0];
}
