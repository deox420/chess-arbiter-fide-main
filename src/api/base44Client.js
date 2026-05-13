/**
 * Minimal REST client replacing the @base44/sdk runtime.
 * All entity calls (.list/.get/.filter/.create/.update/.delete/.bulkCreate)
 * and named functions go through `client.request()` against this base URL.
 */
const API_URL = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');

let currentUserEmail = null;

export function setCurrentUserEmail(email) {
  currentUserEmail = email || null;
  if (typeof localStorage !== 'undefined') {
    if (email) localStorage.setItem('ca.userEmail', email);
    else localStorage.removeItem('ca.userEmail');
  }
}
export function getCurrentUserEmail() {
  if (currentUserEmail) return currentUserEmail;
  if (typeof localStorage !== 'undefined') return localStorage.getItem('ca.userEmail');
  return null;
}

function authHeaders() {
  const h = { 'Content-Type': 'application/json' };
  const e = getCurrentUserEmail();
  if (e) h['X-User-Email'] = e;
  return h;
}

function buildQuery(params = {}) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) v.forEach((vi) => u.append(k, vi));
    else u.append(k, String(v));
  }
  const s = u.toString();
  return s ? '?' + s : '';
}

async function request(path, { method = 'GET', body, headers = {}, raw = false } = {}) {
  const res = await fetch(API_URL + path, {
    method,
    headers: { ...authHeaders(), ...headers },
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
  if (raw) return res;
  if (!res.ok) {
    let err = { error: 'request_failed', status: res.status };
    try { err = await res.json(); } catch {}
    const e = new Error(err.error || res.statusText);
    e.status = res.status; e.body = err;
    throw e;
  }
  if (res.status === 204) return null;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return res.text();
}

function entity(resource) {
  return {
    list: ({ sort, limit, offset } = {}) =>
      request(`/api/${resource}` + buildQuery({ _sort: sort, _limit: limit, _offset: offset })),
    get: (id) => request(`/api/${resource}/${id}`),
    filter: (query = {}, sort, limit) =>
      request(`/api/${resource}` + buildQuery({ ...query, _sort: sort, _limit: limit })),
    create: (data) => request(`/api/${resource}`, { method: 'POST', body: data }),
    update: (id, data) => request(`/api/${resource}/${id}`, { method: 'PATCH', body: data }),
    delete: (id) => request(`/api/${resource}/${id}`, { method: 'DELETE' }),
    bulkCreate: (rows) => request(`/api/${resource}/bulk`, { method: 'POST', body: { rows } }),
  };
}

async function callFunction(name, payload, options = {}) {
  if (options.download) {
    const res = await request(`/api/functions/${name}`, { method: 'POST', body: payload, raw: true });
    if (!res.ok) {
      let err = res.statusText;
      try { err = (await res.json()).error || err; } catch {}
      throw new Error(err);
    }
    const blob = await res.blob();
    const cd = res.headers.get('Content-Disposition') || '';
    const m = /filename="?([^"]+)"?/i.exec(cd);
    return { blob, filename: m ? m[1] : `${name}.bin` };
  }
  return request(`/api/functions/${name}`, { method: 'POST', body: payload });
}

export const base44 = {
  apiUrl: API_URL,
  request,
  entities: {
    Tournament: entity('tournaments'),
    Player: entity('players'),
    Match: entity('matches'),
    ArbiterLog: entity('arbiter_logs'),
    FairPlayIncident: entity('fair_play_incidents'),
    FairPlayAcceptance: entity('fair_play_acceptances'),
    TournamentUser: entity('tournament_users'),
  },
  auth: {
    User: {
      me: () => request('/api/auth/me'),
      login: (email) => { setCurrentUserEmail(email); return request('/api/auth/me'); },
      logout: () => { setCurrentUserEmail(null); return Promise.resolve(); },
    },
  },
  functions: {
    call: callFunction,
  },
};

export default base44;
