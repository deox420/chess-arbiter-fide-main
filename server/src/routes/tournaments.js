import { makeCrudRouter } from '../utils/crud.js';
import { TournamentSchema } from '../utils/validation.js';
import { db, nowIso } from '../db.js';
import { newId } from '../utils/ids.js';
import { isOwnerOrChief } from '../middleware/auth.js';

const COLUMNS = [
  'name','location','country','chief_arbiter','organizer','federation',
  'start_date','end_date','pairing_system','total_rounds','current_round',
  'status','time_control','rating_type','fide_rated','max_requested_byes',
  'allow_unrated','tiebreaks','master_seed','owner_email'
];

const router = makeCrudRouter({
  table: 'tournaments',
  columns: COLUMNS,
  schema: TournamentSchema,
  transformOut: (r) => ({
    ...r,
    tiebreaks: safeJson(r.tiebreaks, ['buchholz','sonneborn','progressive','wins','mutual']),
    fide_rated: !!r.fide_rated,
    allow_unrated: !!r.allow_unrated,
  }),
  transformIn: (d) => {
    const out = { ...d };
    if (Array.isArray(out.tiebreaks)) out.tiebreaks = JSON.stringify(out.tiebreaks);
    return out;
  },
});

function safeJson(s, fallback) {
  try { return s ? JSON.parse(s) : fallback; } catch { return fallback; }
}

// Hook: when creating tournament, auto-add owner_email row in tournament_users.
router.use((req, _res, next) => {
  if (req.method === 'POST' && req.path === '/') {
    const origJson = _res.json?.bind(_res);
  }
  next();
});

// Replace POST handler to also add owner role + default owner_email
router.stack = router.stack.filter((layer) => !(layer.route?.path === '/' && layer.route?.methods?.post));
router.post('/', (req, res) => {
  const parsed = TournamentSchema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: 'validation', issues: parsed.error.issues });
  const data = parsed.data;
  if (Array.isArray(data.tiebreaks)) data.tiebreaks = JSON.stringify(data.tiebreaks);
  if (!data.owner_email) data.owner_email = req.user.email;
  const id = newId();
  const now = nowIso();
  const cols = ['id', ...COLUMNS, 'created_date', 'updated_date'];
  const vals = cols.map((c) => {
    if (c === 'id') return id;
    if (c === 'created_date' || c === 'updated_date') return now;
    const v = data[c];
    if (v === undefined) return null;
    if (typeof v === 'boolean') return v ? 1 : 0;
    return v;
  });
  db.prepare(`INSERT INTO tournaments (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...vals);
  db.prepare(
    `INSERT INTO tournament_users (id, tournament_id, user_email, role, created_date) VALUES (?,?,?,?,?)`
  ).run(newId(), id, data.owner_email, 'owner', now);
  const row = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(id);
  res.status(201).json({
    ...row,
    tiebreaks: safeJson(row.tiebreaks, []),
    fide_rated: !!row.fide_rated,
    allow_unrated: !!row.allow_unrated,
  });
});

// Override DELETE to require owner/chief
router.stack = router.stack.filter((layer) => !(layer.route?.path === '/:id' && layer.route?.methods?.delete));
router.delete('/:id', (req, res) => {
  if (!isOwnerOrChief(req.params.id, req.user.email))
    return res.status(403).json({ error: 'forbidden' });
  const info = db.prepare(`DELETE FROM tournaments WHERE id = ?`).run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'not_found' });
  res.json({ ok: true });
});

export default router;
