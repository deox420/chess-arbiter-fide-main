import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Trash2, Trophy, Users2, CalendarDays } from 'lucide-react';
import { Tournament } from '@/api/entities';
import { Card } from '@/components/Card.jsx';
import { Button } from '@/components/Button.jsx';
import { Badge } from '@/components/Badge.jsx';
import { EmptyState } from '@/components/EmptyState.jsx';

const statusTone = { draft: 'neutral', active: 'success', paused: 'warning', finished: 'info' };

export default function TournamentList() {
  const [items, setItems] = useState(null);
  const [name, setName] = useState('');
  const [rounds, setRounds] = useState(7);
  const [system, setSystem] = useState('dutch_swiss');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = () => Tournament.list({ sort: '-created_date' }).then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setError("Please give the tournament a name."); return; }
    setBusy(true); setError(null);
    try {
      await Tournament.create({ name: name.trim(), total_rounds: Number(rounds), pairing_system: system });
      setName('');
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const del = async (id) => {
    if (!confirm('Delete this tournament? This cannot be undone.')) return;
    try { await Tournament.delete(id); load(); } catch (e) { setError(e.message); }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl">Tournaments</h1>
          <p className="text-sm text-muted mt-1">Create and manage events.</p>
        </div>
      </div>

      <Card>
        <h2 className="text-lg mb-3">Create a tournament</h2>
        <form onSubmit={create} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-3 items-end">
          <Field label="Name">
            <input
              className="w-full bg-surface border border-border rounded px-3 py-2 text-sm focus-visible:border-primary"
              placeholder="e.g. Spring Open 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Rounds">
            <input
              type="number" min="1" max="30"
              className="w-20 bg-surface border border-border rounded px-3 py-2 text-sm"
              value={rounds} onChange={(e) => setRounds(e.target.value)}
            />
          </Field>
          <Field label="System">
            <select
              value={system} onChange={(e) => setSystem(e.target.value)}
              className="bg-surface border border-border rounded px-2 py-2 text-sm"
            >
              <option value="dutch_swiss">Swiss (Dutch)</option>
              <option value="round_robin">Round Robin</option>
            </select>
          </Field>
          <Button type="submit" variant="primary" disabled={busy}>
            <Plus size={14} /> Create
          </Button>
        </form>
        {error && <p className="text-sm text-danger mt-3" role="alert">{error}</p>}
      </Card>

      {items == null ? (
        <Card><p className="text-sm text-muted">Loading…</p></Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            title="No tournaments yet"
            body="Use the form above to create your first one. You can add players individually or import a CSV."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((t) => (
            <Link
              key={t.id}
              to={`/tournaments/${t.id}`}
              className="block bg-surface border border-border rounded-xl p-5 hover:border-border-strong transition-colors"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Trophy size={16} className="text-muted" />
                  <h3 className="font-medium leading-tight">{t.name}</h3>
                </div>
                <Badge tone={statusTone[t.status] || 'neutral'}>{t.status}</Badge>
              </div>
              <div className="space-y-1 text-sm text-muted">
                <div className="flex items-center gap-2"><CalendarDays size={13} /> Round {t.current_round}/{t.total_rounds}</div>
                <div className="flex items-center gap-2"><Users2 size={13} /> {t.pairing_system === 'round_robin' ? 'Round Robin' : 'Swiss'}</div>
              </div>
              <div className="flex justify-end mt-3">
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); del(t.id); }}
                  className="text-xs text-danger inline-flex items-center gap-1 hover:underline"
                  aria-label={`Delete ${t.name}`}
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            </Link>
          ))}
        </div>
      )}
    </motion.div>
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
