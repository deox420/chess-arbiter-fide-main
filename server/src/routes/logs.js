import express from 'express';
import { db, nowIso } from '../db.js';
import { newId } from '../utils/ids.js';
import { buildWhere, buildOrder, buildLimit } from '../utils/crud.js';
import { ArbiterLogSchema } from '../utils/validation.js';

const router = express.Router();
const ALLOWED = new Set(['id','tournament_id','user_email','action_type','description','old_value','new_value','created_date']);

router.get('/', (req, res) => {
  const { sql, params } = buildWhere(req.query, ALLOWED);
  const order = buildOrder(req.query._sort || '-created_date', ALLOWED);
  const lim = buildLimit(req.query._limit, req.query._offset);
  const rows = db.prepare(`SELECT * FROM arbiter_logs${sql}${order}${lim}`).all(...params);
  res.json(rows.map(parseRow));
});

router.get('/:id', (req, res) => {
  const row = db.prepare(`SELECT * FROM arbiter_logs WHERE id = ?`).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  res.json(parseRow(row));
});

router.post('/', (req, res) => {
  const parsed = ArbiterLogSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: 'validation', issues: parsed.error.issues });
  const id = newId();
  const now = nowIso();
  const d = parsed.data;
  db.prepare(
    `INSERT INTO arbiter_logs (id, tournament_id, user_email, action_type, description, old_value, new_value, created_date)
     VALUES (?,?,?,?,?,?,?,?)`
  ).run(
    id,
    d.tournament_id || null,
    d.user_email || req.user?.email || null,
    d.action_type,
    d.description || '',
    d.old_value !== undefined ? JSON.stringify(d.old_value) : null,
    d.new_value !== undefined ? JSON.stringify(d.new_value) : null,
    now
  );
  const row = db.prepare(`SELECT * FROM arbiter_logs WHERE id = ?`).get(id);
  res.status(201).json(parseRow(row));
});

router.delete('/:id', (req, res) => {
  const info = db.prepare(`DELETE FROM arbiter_logs WHERE id = ?`).run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true });
});

function parseRow(r) {
  return {
    ...r,
    old_value: tryJson(r.old_value),
    new_value: tryJson(r.new_value),
  };
}
function tryJson(s) { if (s == null) return null; try { return JSON.parse(s); } catch { return s; } }

export default router;
