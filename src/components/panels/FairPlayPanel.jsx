import { useEffect, useState } from 'react';
import { ShieldAlert, Plus } from 'lucide-react';
import { FairPlayIncident } from '@/api/entities';
import { Card } from '@/components/Card.jsx';
import { Button } from '@/components/Button.jsx';
import { Badge } from '@/components/Badge.jsx';
import { EmptyState } from '@/components/EmptyState.jsx';

const SEVERITY_TONE = { low: 'neutral', medium: 'warning', high: 'danger', critical: 'danger' };

export default function FairPlayPanel({ tournament, players }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ round: 1, player_id: '', opponent_id: '', severity: 'low', type: 'other', description: '' });

  const load = () => FairPlayIncident.filter({ tournament_id: tournament.id }, '-created_date').then(setItems);
  useEffect(() => { load(); }, [tournament.id]);

  const submit = async (e) => {
    e.preventDefault();
    await FairPlayIncident.create({ ...form, tournament_id: tournament.id, status: 'open' });
    setOpen(false); setForm({ round: 1, player_id: '', opponent_id: '', severity: 'low', type: 'other', description: '' });
    load();
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg flex items-center gap-2"><ShieldAlert size={18} className="text-muted" /> Fair Play</h2>
            <p className="text-sm text-muted mt-1">Log incidents and arbiter decisions. Visible only to the arbiter team.</p>
          </div>
          <Button variant="primary" onClick={() => setOpen((v) => !v)}><Plus size={14} /> {open ? 'Cancel' : 'Log incident'}</Button>
        </div>
        {open && (
          <form onSubmit={submit} className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="text-xs uppercase tracking-wide text-muted">Round
              <input type="number" min="1" value={form.round} onChange={(e) => setForm({ ...form, round: Number(e.target.value) })} className="mt-1 w-full bg-surface border border-border rounded px-3 py-2 text-sm" />
            </label>
            <label className="text-xs uppercase tracking-wide text-muted">Severity
              <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} className="mt-1 w-full bg-surface border border-border rounded px-3 py-2 text-sm">
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
              </select>
            </label>
            <label className="text-xs uppercase tracking-wide text-muted">Player
              <select value={form.player_id} onChange={(e) => setForm({ ...form, player_id: e.target.value })} className="mt-1 w-full bg-surface border border-border rounded px-3 py-2 text-sm">
                <option value="">— Select —</option>
                {players.map((p) => <option key={p.id} value={p.id}>{p.surname}, {p.name}</option>)}
              </select>
            </label>
            <label className="text-xs uppercase tracking-wide text-muted">Opponent (optional)
              <select value={form.opponent_id} onChange={(e) => setForm({ ...form, opponent_id: e.target.value })} className="mt-1 w-full bg-surface border border-border rounded px-3 py-2 text-sm">
                <option value="">—</option>
                {players.map((p) => <option key={p.id} value={p.id}>{p.surname}, {p.name}</option>)}
              </select>
            </label>
            <label className="text-xs uppercase tracking-wide text-muted md:col-span-2">Description
              <textarea rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full bg-surface border border-border rounded px-3 py-2 text-sm" />
            </label>
            <div className="md:col-span-2 flex justify-end gap-2">
              <Button variant="ghost" type="button" onClick={() => setOpen(false)}>Cancel</Button>
              <Button variant="primary" type="submit">Save incident</Button>
            </div>
          </form>
        )}
      </Card>

      {items.length === 0 ? (
        <Card><EmptyState title="No incidents logged" body="When something happens during play — a phone going off, a disputed move, anything — log it here so it's on the record." /></Card>
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-border">
            {items.map((it) => (
              <li key={it.id} className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone={SEVERITY_TONE[it.severity] || 'neutral'}>{it.severity}</Badge>
                      <span className="text-sm font-medium">{it.type}</span>
                      <span className="text-xs text-muted">Round {it.round ?? '—'}</span>
                    </div>
                    <p className="text-sm text-text mt-2 max-w-2xl">{it.description || <em className="text-muted">No description</em>}</p>
                  </div>
                  <div className="text-xs text-muted">{new Date(it.created_date).toLocaleString()}</div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
