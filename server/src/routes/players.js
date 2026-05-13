import express from 'express';
import multer from 'multer';
import { makeCrudRouter } from '../utils/crud.js';
import { PlayerSchema } from '../utils/validation.js';
import { db, nowIso } from '../db.js';
import { newId } from '../utils/ids.js';
import { parseCsvBuffer } from '../utils/csv.js';

const COLUMNS = [
  'tournament_id','pairing_number','name','surname','fide_id','federation','title',
  'elo','national_rating','sex','birth_year','club','email',
  'score','tie_break_buchholz','tie_break_sonneborn','tie_break_progressive',
  'tie_break_wins','tie_break_mutual',
  'is_withdrawn','bye_next_round','rounds_with_bye','color_history',
  'opponents_history','results_history','floated_up','floated_down'
];

function transformOut(r) {
  return {
    ...r,
    rounds_with_bye: safe(r.rounds_with_bye, []),
    color_history: safe(r.color_history, []),
    opponents_history: safe(r.opponents_history, []),
    results_history: safe(r.results_history, []),
    is_withdrawn: !!r.is_withdrawn,
    bye_next_round: !!r.bye_next_round,
  };
}
function safe(s, f) { try { return s ? JSON.parse(s) : f; } catch { return f; } }

function transformIn(d) {
  const out = { ...d };
  for (const k of ['rounds_with_bye','color_history','opponents_history','results_history']) {
    if (Array.isArray(out[k])) out[k] = JSON.stringify(out[k]);
  }
  return out;
}

const router = makeCrudRouter({
  table: 'players',
  columns: COLUMNS,
  schema: PlayerSchema,
  transformOut,
  transformIn,
});

// Bulk create endpoint — auto-assign pairing numbers if missing, by Elo desc.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.post('/bulk', express.json({ limit: '5mb' }), async (req, res) => {
  let rows = req.body?.rows;
  if (!Array.isArray(rows)) return res.status(400).json({ error: 'rows_array_required' });
  return processBulk(rows, req, res);
});

router.post('/bulk-csv', upload.single('file'), async (req, res) => {
  const tournamentId = req.body?.tournament_id || req.query?.tournament_id;
  if (!req.file) return res.status(400).json({ error: 'file_required' });
  if (!tournamentId) return res.status(400).json({ error: 'tournament_id_required' });
  try {
    const parsed = await parseCsvBuffer(req.file.buffer);
    const rows = parsed.map((r) => ({ ...r, tournament_id: tournamentId }));
    return processBulk(rows, req, res);
  } catch (e) {
    return res.status(400).json({ error: 'csv_parse_error', message: e.message });
  }
});

function processBulk(rows, req, res) {
  const errors = [];
  const valid = [];
  rows.forEach((raw, idx) => {
    const r = { ...raw };
    if (r.elo === '' || r.elo == null) r.elo = 0;
    if (r.national_rating === '' || r.national_rating == null) r.national_rating = 0;
    if (r.birth_year === '') r.birth_year = null;
    const parsed = PlayerSchema.safeParse(r);
    if (!parsed.success) {
      errors.push({ row: idx + 1, issues: parsed.error.issues.map((i) => ({ col: i.path.join('.'), message: i.message })) });
    } else {
      valid.push(parsed.data);
    }
  });

  // Auto pairing_number: by Elo desc, stable for ties.
  const tid = valid[0]?.tournament_id;
  let nextNumber = 1;
  if (tid) {
    const existingMax = db.prepare(`SELECT COALESCE(MAX(pairing_number),0) AS m FROM players WHERE tournament_id = ?`).get(tid).m;
    nextNumber = existingMax + 1;
  }
  const ordered = [...valid].sort((a, b) => (b.elo || 0) - (a.elo || 0) || a.surname.localeCompare(b.surname));
  const numberMap = new Map();
  ordered.forEach((p, i) => {
    numberMap.set(p, p.pairing_number ?? nextNumber + i);
  });

  const created = [];
  const now = nowIso();
  const tx = db.transaction(() => {
    for (const p of valid) {
      const id = newId();
      const data = transformIn(p);
      const cols = ['id', ...COLUMNS, 'created_date', 'updated_date'];
      const vals = cols.map((c) => {
        if (c === 'id') return id;
        if (c === 'created_date' || c === 'updated_date') return now;
        if (c === 'pairing_number') return numberMap.get(p);
        if (c === 'rounds_with_bye') return data.rounds_with_bye ?? '[]';
        if (c === 'color_history') return data.color_history ?? '[]';
        if (c === 'opponents_history') return data.opponents_history ?? '[]';
        if (c === 'results_history') return data.results_history ?? '[]';
        if (c === 'score' || c.startsWith('tie_break_')) return 0;
        if (c === 'is_withdrawn' || c === 'bye_next_round' || c === 'floated_up' || c === 'floated_down') return 0;
        const v = data[c];
        if (v === undefined) return null;
        if (typeof v === 'boolean') return v ? 1 : 0;
        return v;
      });
      db.prepare(`INSERT INTO players (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...vals);
      created.push(transformOut(db.prepare('SELECT * FROM players WHERE id = ?').get(id)));
    }
  });

  try {
    tx();
  } catch (e) {
    return res.status(500).json({ error: 'db_error', message: e.message, errors });
  }
  res.status(201).json({ created, errors });
}

export default router;
