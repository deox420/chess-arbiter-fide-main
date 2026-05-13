import { db } from '../db.js';

export function authMiddleware(req, _res, next) {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@chessarbiter.local';
  const adminName = process.env.ADMIN_NAME || 'Local Admin';
  const headerEmail = req.header('X-User-Email');
  const email = headerEmail && String(headerEmail).trim() ? headerEmail.trim() : adminEmail;
  req.user = {
    email,
    name: email === adminEmail ? adminName : email.split('@')[0],
    is_admin: email === adminEmail,
  };
  next();
}

export function getRoles(tournamentId, email) {
  if (!tournamentId || !email) return [];
  const rows = db
    .prepare(`SELECT role FROM tournament_users WHERE tournament_id = ? AND user_email = ?`)
    .all(tournamentId, email);
  return rows.map((r) => r.role);
}

export function isOwnerOrChief(tournamentId, email) {
  const t = db.prepare(`SELECT owner_email FROM tournaments WHERE id = ?`).get(tournamentId);
  if (!t) return false;
  if (t.owner_email && t.owner_email === email) return true;
  const roles = getRoles(tournamentId, email);
  return roles.includes('owner') || roles.includes('chief_arbiter');
}

export function requireRole(getTournamentId, roles) {
  return (req, res, next) => {
    const tid = typeof getTournamentId === 'function' ? getTournamentId(req) : getTournamentId;
    if (!tid) return res.status(400).json({ error: 'missing_tournament_id' });
    const t = db.prepare(`SELECT owner_email FROM tournaments WHERE id = ?`).get(tid);
    if (!t) return res.status(404).json({ error: 'tournament_not_found' });
    if (req.user?.is_admin) return next();
    if (t.owner_email && t.owner_email === req.user.email) return next();
    const userRoles = getRoles(tid, req.user.email);
    if (roles.some((r) => userRoles.includes(r))) return next();
    return res.status(403).json({ error: 'forbidden', required: roles });
  };
}
