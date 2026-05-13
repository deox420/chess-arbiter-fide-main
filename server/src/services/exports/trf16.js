import { db } from '../../db.js';

/**
 * FIDE TRF format (TRF16 / TRF 0719) writer.
 * Header lines: 012/022/032/042/052/062/072/082/092/102/112.
 * Player lines: 001 with fixed column widths.
 * Columns (per FIDE spec, 0-based offsets in spec, here padded right):
 *  1-3   '001'
 *  5-8   Starting rank (pairing number) — right aligned, width 4
 *  10    Sex (M/W/blank)
 *  11-13 Title (3)
 *  15-47 Name (33)
 *  49-52 FIDE rating (4)
 *  54-56 FED (3)
 *  58-68 FIDE ID (11)
 *  69-72 Birth year (4)
 *  74-76 Points (4)
 *  78-80 Rank (4)
 *  82+   Round results, blocks of 10 chars each
 */
function pad(s, width, align = 'left') {
  s = s == null ? '' : String(s);
  if (s.length > width) s = s.slice(0, width);
  const fill = ' '.repeat(width - s.length);
  return align === 'right' ? fill + s : s + fill;
}

function fmtRoundResult(p, round, playersById) {
  const ops = safeArr(p.opponents_history);
  const cols = safeArr(p.color_history);
  const res = safeArr(p.results_history);
  const idx = round - 1;
  if (idx < 0 || idx >= ops.length) return pad('', 8) + '  ';
  const oppId = ops[idx];
  if (!oppId) {
    // bye / unplayed
    return pad('0000', 4) + ' ' + ' ' + ' ' + 'U' + ' ';
  }
  const opp = playersById.get(oppId);
  const oppNo = opp ? pad(String(opp.pairing_number || 0), 4, 'right') : '0000';
  const color = cols[idx] === 'W' ? 'w' : cols[idx] === 'B' ? 'b' : '-';
  const r = res[idx];
  const resChar = r === '1' ? '1' : r === '½' ? '=' : r === '0' ? '0' : r === '+' ? '+' : r === '-' ? '-' : ' ';
  return oppNo + ' ' + color + ' ' + resChar + ' ';
}
function safeArr(s) { try { return s ? JSON.parse(s) : []; } catch { return []; } }

export function generateTrf16({ tournamentId }) {
  const t = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(tournamentId);
  if (!t) throw new Error('tournament_not_found');

  // refuse if any unconfirmed match exists in completed rounds
  const unconfirmed = db.prepare(
    `SELECT COUNT(*) AS c FROM matches WHERE tournament_id = ? AND round <= ? AND is_confirmed = 0`
  ).get(tournamentId, t.current_round || 0).c;
  if (unconfirmed > 0) {
    const err = new Error('unconfirmed_rounds');
    err.code = 409;
    throw err;
  }

  const players = db
    .prepare(`SELECT * FROM players WHERE tournament_id = ? ORDER BY pairing_number ASC`)
    .all(tournamentId);
  const playersById = new Map(players.map((p) => [p.id, p]));
  const ranks = [...players]
    .sort((a, b) =>
      b.score - a.score ||
      (b.tie_break_buchholz || 0) - (a.tie_break_buchholz || 0) ||
      (b.tie_break_sonneborn || 0) - (a.tie_break_sonneborn || 0)
    )
    .reduce((map, p, i) => { map.set(p.id, i + 1); return map; }, new Map());

  const lines = [];
  lines.push('012 ' + (t.name || ''));
  lines.push('022 ' + (t.location || ''));
  lines.push('032 ' + (t.federation || ''));
  lines.push('042 ' + (t.start_date || ''));
  lines.push('052 ' + (t.end_date || ''));
  lines.push('062 ' + String(players.length));
  lines.push('072 ' + String(players.filter((p) => p.fide_id).length));
  lines.push('082 ' + String(new Set(players.map((p) => p.federation).filter(Boolean)).size));
  lines.push('092 ' + (t.rating_type === 'standard' ? 'Individual: Swiss-System' : 'Individual'));
  lines.push('102 ' + (t.chief_arbiter || ''));
  lines.push('112 ' + (t.organizer || ''));

  for (const p of players) {
    const fullName = `${p.surname || ''}, ${p.name || ''}`.trim();
    const roundsTxt = [];
    for (let r = 1; r <= (t.total_rounds || 0); r++) {
      roundsTxt.push(fmtRoundResult(p, r, playersById));
    }
    // FIDE TRF column layout (1-based, fixed widths). We assemble the line
    // by padding to the canonical positions so the prefix is always 89
    // characters wide before the round-result blocks start at col 92.
    //   1-3   '001'                          width 3
    //   5-8   starting rank                   width 4   (col 5..8)
    //   10    sex                             width 1   (col 10)
    //   11-13 title                           width 3   (col 11..13)
    //   15-47 name                            width 33  (col 15..47)
    //   49-52 FIDE rating                     width 4   (col 49..52)
    //   54-56 fed                             width 3   (col 54..56)
    //   58-68 FIDE id                         width 11  (col 58..68)
    //   70-79 birth date (YYYY/MM/DD or year) width 10  (col 70..79)
    //   81-84 points                          width 4   (col 81..84)
    //   86-89 rank                            width 4   (col 86..89)
    //   91+   round result blocks of 10 chars each (4+1+1+1+1+1+1)
    let line = '001 ';
    line += pad(p.pairing_number || 0, 4, 'right') + ' ';      // 5-8 + sep
    line += pad(p.sex || '', 1) + pad(p.title || '', 3) + ' '; // 10 + 11-13 + sep
    line += pad(fullName, 33) + ' ';                            // 15-47 + sep
    line += pad(p.elo || 0, 4, 'right') + ' ';                  // 49-52 + sep
    line += pad(p.federation || '', 3) + ' ';                   // 54-56 + sep
    line += pad(p.fide_id || '', 11) + ' ';                     // 58-68 + sep
    line += pad(p.birth_year || '', 10) + ' ';                  // 70-79 + sep
    line += pad((p.score || 0).toFixed(1), 4, 'right') + ' ';   // 81-84 + sep
    line += pad(ranks.get(p.id) || 0, 4, 'right');              // 86-89
    line += '  ' + roundsTxt.join('  ');                        // round blocks
    lines.push(line);
  }

  return lines.join('\n') + '\n';
}
