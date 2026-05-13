import { useRef, useState } from 'react';
import { UserPlus, Upload, UserX, UserCheck } from 'lucide-react';
import { Player } from '@/api/entities';
import { Card } from '@/components/Card.jsx';
import { Button } from '@/components/Button.jsx';
import { Avatar } from '@/components/Avatar.jsx';
import { EmptyState } from '@/components/EmptyState.jsx';

export default function PlayersPanel({ tournament, players, reload }) {
  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');
  const [elo, setElo] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const add = async (e) => {
    e.preventDefault();
    if (!name.trim() || !surname.trim()) {
      setError("Please enter the player's first name and surname.");
      return;
    }
    setBusy(true); setError(null);
    try {
      await Player.create({ tournament_id: tournament.id, name: name.trim(), surname: surname.trim(), elo: Number(elo || 0) });
      setName(''); setSurname(''); setElo('');
      reload();
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  const importCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true); setError(null);
    try {
      const fd = new FormData(); fd.append('file', file);
      const apiUrl = (import.meta.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
      const userEmail = (typeof localStorage !== 'undefined' && localStorage.getItem('ca.userEmail')) || '';
      const res = await fetch(`${apiUrl}/api/players/bulk-csv?tournament_id=${tournament.id}`, {
        method: 'POST', headers: userEmail ? { 'X-User-Email': userEmail } : {}, body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      const errCount = data.errors?.length || 0;
      setError(errCount ? `Imported ${data.created.length}; ${errCount} rows had errors.` : null);
      reload();
    } catch (err) { setError('CSV import: ' + err.message); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const toggleWithdraw = async (p) => {
    try { await Player.update(p.id, { is_withdrawn: !p.is_withdrawn }); reload(); }
    catch (e) { setError(e.message); }
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex items-start justify-between flex-wrap gap-3 mb-4">
          <div>
            <h2 className="text-lg">Add a player</h2>
            <p className="text-sm text-muted">Add players one at a time, or import a CSV.</p>
          </div>
          <div>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={importCsv} aria-label="Import CSV file" />
            <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Upload size={14} /> Import CSV
            </Button>
          </div>
        </div>
        <form onSubmit={add} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_120px_auto] gap-3 items-end">
          <Field label="First name">
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-surface border border-border rounded px-3 py-2 text-sm" />
          </Field>
          <Field label="Surname">
            <input value={surname} onChange={(e) => setSurname(e.target.value)} className="w-full bg-surface border border-border rounded px-3 py-2 text-sm" />
          </Field>
          <Field label="Elo">
            <input value={elo} onChange={(e) => setElo(e.target.value)} className="w-full bg-surface border border-border rounded px-3 py-2 text-sm" inputMode="numeric" />
          </Field>
          <Button type="submit" variant="primary" disabled={busy}><UserPlus size={14} /> Add</Button>
        </form>
        {error && <p className="text-sm text-danger mt-3" role="alert">{error}</p>}
      </Card>

      <Card className="p-0">
        {players.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No players registered"
              body="Add players individually with the form above, or import a roster as CSV (columns: name, surname, fide_id, federation, title, elo, sex, birth_year)."
            />
          </div>
        ) : (
          <>
            <div className="hidden sm:block overflow-x-auto">
              <table className="table-clean">
                <thead>
                  <tr>
                    <th scope="col" className="w-12 text-right">#</th>
                    <th scope="col">Player</th>
                    <th scope="col" className="hidden md:table-cell">Federation</th>
                    <th scope="col" className="text-right">Elo</th>
                    <th scope="col" className="text-right">Score</th>
                    <th scope="col" className="text-right pr-6">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p) => (
                    <tr key={p.id} className={p.is_withdrawn ? 'opacity-60' : ''}>
                      <td className="text-right text-muted text-sm">{p.pairing_number}</td>
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar name={p.name} surname={p.surname} size={32} withdrawn={p.is_withdrawn} />
                          <div className={p.is_withdrawn ? 'line-through' : ''}>
                            <div className="text-text">{p.title ? p.title + ' ' : ''}{p.surname}, {p.name}</div>
                            <div className="text-xs text-muted">{p.club || ''}</div>
                          </div>
                        </div>
                      </td>
                      <td className="hidden md:table-cell text-sm text-muted">{p.federation || '—'}</td>
                      <td className="text-right tabular-nums">{p.elo || '—'}</td>
                      <td className="text-right tabular-nums">{Number(p.score).toFixed(1)}</td>
                      <td className="text-right pr-6">
                        <button
                          type="button"
                          onClick={() => toggleWithdraw(p)}
                          className="text-xs inline-flex items-center gap-1 text-muted hover:text-text"
                          aria-label={p.is_withdrawn ? 'Reinstate player' : 'Withdraw player'}
                        >
                          {p.is_withdrawn ? <><UserCheck size={12} /> Reinstate</> : <><UserX size={12} /> Withdraw</>}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="sm:hidden divide-y divide-border">
              {players.map((p) => (
                <li key={p.id} className={'p-4 flex items-center gap-3 ' + (p.is_withdrawn ? 'opacity-60' : '')}>
                  <span className="text-xs text-muted w-6 text-right tabular-nums">{p.pairing_number}</span>
                  <Avatar name={p.name} surname={p.surname} size={32} withdrawn={p.is_withdrawn} />
                  <div className="flex-1 min-w-0">
                    <div className={p.is_withdrawn ? 'line-through truncate' : 'truncate'}>{p.surname}, {p.name}</div>
                    <div className="text-xs text-muted">Elo {p.elo || '—'} · Score {Number(p.score).toFixed(1)}</div>
                  </div>
                  <button onClick={() => toggleWithdraw(p)} className="text-xs text-muted">
                    {p.is_withdrawn ? 'Reinstate' : 'Withdraw'}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block text-xs uppercase tracking-wide text-muted">
      <span className="block mb-1">{label}</span>
      {children}
    </label>
  );
}
