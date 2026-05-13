import express from 'express';
import { db, nowIso } from '../db.js';
import { newId } from './ids.js';

const RESERVED = new Set(['_sort', '_limit', '_offset']);

function buildWhere(query, allowedColumns) {
  const clauses = [];
  const params = [];
  for (const [k, v] of Object.entries(query)) {
    if (RESERVED.has(k)) continue;
    if (!allowedColumns.has(k)) continue;
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) {
      if (v.length === 0) continue;
      clauses.push(`${k} IN (${v.map(() => '?').join(',')})`);
      params.push(...v);
    } else if (typeof v === 'string' && v === '') {
      clauses.push(`${k} = ?`);
      params.push(v);
    } else {
      clauses.push(`${k} = ?`);
      params.push(v);
    }
  }
  return { sql: clauses.length ? ' WHERE ' + clauses.join(' AND ') : '', params };
}

function buildOrder(sortStr, allowed) {
  if (!sortStr) return '';
  const parts = String(sortStr)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const segs = [];
  for (const p of parts) {
    const desc = p.startsWith('-');
    const col = desc ? p.slice(1) : p;
    if (allowed.has(col)) segs.push(`${col} ${desc ? 'DESC' : 'ASC'}`);
  }
  return segs.length ? ' ORDER BY ' + segs.join(', ') : '';
}

function buildLimit(limit, offset) {
  let sql = '';
  if (limit) sql += ` LIMIT ${parseInt(limit, 10) | 0}`;
  if (offset) sql += ` OFFSET ${parseInt(offset, 10) | 0}`;
  return sql;
}

/**
 * Build a generic Express router for a single table.
 *  - table: SQL table name
 *  - columns: ordered array of writable columns (excluding id/timestamps)
 *  - schema: zod schema for validating create/update body
 *  - transformOut: optional row hydration (parse JSON fields, etc.)
 *  - transformIn: optional input map (stringify JSON, etc.)
 *  - skipAuth: list/get without auth
 */
export function makeCrudRouter({ table, columns, schema, transformOut, transformIn }) {
  const router = express.Router();
  const allowed = new Set(['id', ...columns, 'created_date', 'updated_date']);

  const select = (where, order, limit) =>
    db.prepare(`SELECT * FROM ${table}${where}${order}${limit}`);

  router.get('/', (req, res) => {
    const { sql: whereSql, params } = buildWhere(req.query, allowed);
    const order = buildOrder(req.query._sort, allowed);
    const lim = buildLimit(req.query._limit, req.query._offset);
    const rows = select(whereSql, order, lim).all(...params);
    res.json(rows.map((r) => (transformOut ? transformOut(r) : r)));
  });

  router.get('/:id', (req, res) => {
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id);
    if (!row) return res.status(404).json({ error: 'not_found' });
    res.json(transformOut ? transformOut(row) : row);
  });

  router.post('/', (req, res) => {
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ error: 'validation', issues: parsed.error.issues });
    const data = transformIn ? transformIn(parsed.data) : parsed.data;
    const id = data.id || newId();
    const now = nowIso();
    const cols = ['id', ...columns, 'created_date', 'updated_date'];
    const values = cols.map((c) => {
      if (c === 'id') return id;
      if (c === 'created_date' || c === 'updated_date') return now;
      const v = data[c];
      if (v === undefined) return null;
      if (typeof v === 'boolean') return v ? 1 : 0;
      return v;
    });
    db.prepare(
      `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`
    ).run(...values);
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
    res.status(201).json(transformOut ? transformOut(row) : row);
  });

  router.patch('/:id', (req, res) => {
    const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'not_found' });
    const partial = schema.partial().safeParse(req.body || {});
    if (!partial.success) return res.status(400).json({ error: 'validation', issues: partial.error.issues });
    const data = transformIn ? transformIn(partial.data) : partial.data;
    const sets = [];
    const params = [];
    for (const c of columns) {
      if (c in data) {
        const v = data[c];
        sets.push(`${c} = ?`);
        params.push(typeof v === 'boolean' ? (v ? 1 : 0) : v);
      }
    }
    sets.push('updated_date = ?');
    params.push(nowIso());
    params.push(req.params.id);
    db.prepare(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = ?`).run(...params);
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id);
    res.json(transformOut ? transformOut(row) : row);
  });

  router.delete('/:id', (req, res) => {
    const info = db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'not_found' });
    res.json({ ok: true });
  });

  return router;
}

export { buildWhere, buildOrder, buildLimit };
