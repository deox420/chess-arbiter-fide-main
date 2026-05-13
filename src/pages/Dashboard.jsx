import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, ArrowRight } from 'lucide-react';
import { Tournament, User } from '@/api/entities';
import Logo from '@/components/Logo.jsx';
import { Card } from '@/components/Card.jsx';
import { Badge } from '@/components/Badge.jsx';
import { EmptyState } from '@/components/EmptyState.jsx';

const statusTone = { draft: 'neutral', active: 'success', paused: 'warning', finished: 'info' };

export default function Dashboard() {
  const [me, setMe] = useState(null);
  const [items, setItems] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.all([User.me().catch(() => null), Tournament.list({ sort: '-created_date', limit: 6 })])
      .then(([u, ts]) => { if (alive) { setMe(u); setItems(ts); } })
      .catch(() => alive && setItems([]));
    return () => { alive = false; };
  }, []);

  const active = (items || []).filter((t) => t.status === 'active').length;
  const summary = items == null
    ? 'Loading…'
    : items.length === 0
      ? 'Welcome — no tournaments yet.'
      : `${items.length} tournament${items.length === 1 ? '' : 's'}, ${active} in progress.`;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-6">
      <Card className="flex items-center gap-5">
        <div className="hidden sm:block opacity-90">
          <Logo size={56} />
        </div>
        <div className="flex-1">
          <h1 className="text-2xl">Welcome{me?.name ? `, ${me.name}` : ''}</h1>
          <p className="text-sm text-muted mt-1">{summary}</p>
        </div>
        <Link
          to="/tournaments"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded bg-primary text-primary-fg font-semibold hover:bg-primary-hover"
        >
          Tournaments <ArrowRight size={14} />
        </Link>
      </Card>

      <Card>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg">Recent tournaments</h2>
          <Link to="/tournaments" className="text-sm text-primary hover:underline">View all</Link>
        </div>
        {items == null ? (
          <div className="text-sm text-muted py-6">Loading…</div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No tournaments yet"
            body="Create your first one to start pairing players, recording results, and exporting FIDE reports."
            action={<Link to="/tournaments" className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded bg-primary text-primary-fg font-semibold hover:bg-primary-hover">Create a tournament</Link>}
          />
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {items.slice(0, 6).map((t) => (
              <li key={t.id}>
                <Link
                  to={`/tournaments/${t.id}`}
                  className="block bg-surface border border-border rounded-lg p-4 hover:border-border-strong hover:bg-surface-2/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-text font-medium">
                        <Trophy size={14} className="text-muted" />
                        {t.name}
                      </div>
                      <div className="text-xs text-muted mt-1">
                        {t.pairing_system === 'round_robin' ? 'Round Robin' : 'Swiss'} · Round {t.current_round}/{t.total_rounds}
                      </div>
                    </div>
                    <Badge tone={statusTone[t.status] || 'neutral'}>{t.status}</Badge>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </motion.div>
  );
}
