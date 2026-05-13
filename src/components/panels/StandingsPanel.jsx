import { useMemo } from 'react';
import { Medal } from 'lucide-react';
import { Card } from '@/components/Card.jsx';
import { EmptyState } from '@/components/EmptyState.jsx';
import { Tip } from '@/components/Tip.jsx';
import { Avatar } from '@/components/Avatar.jsx';

const MEDAL = ['gold-soft', 'silver-soft', 'bronze-soft'];

export default function StandingsPanel({ tournament, players }) {
  const sorted = useMemo(() => {
    return [...players].sort((a, b) =>
      b.score - a.score ||
      (b.tie_break_buchholz || 0) - (a.tie_break_buchholz || 0) ||
      (b.tie_break_sonneborn || 0) - (a.tie_break_sonneborn || 0) ||
      (b.tie_break_progressive || 0) - (a.tie_break_progressive || 0) ||
      (b.elo || 0) - (a.elo || 0)
    );
  }, [players]);

  if (sorted.length === 0) {
    return (
      <Card><EmptyState title="No standings yet" body="Standings appear here once you have players and confirmed rounds." /></Card>
    );
  }

  return (
    <Card className="p-0 overflow-x-auto">
      <table className="table-clean min-w-[640px]">
        <thead>
          <tr>
            <th scope="col" className="w-12 text-right">#</th>
            <th scope="col">Player</th>
            <th scope="col" className="hidden md:table-cell">Fed</th>
            <th scope="col" className="text-right tabular-nums">Elo</th>
            <th scope="col" className="text-right tabular-nums">Pts</th>
            <th scope="col" className="text-right tabular-nums text-muted">
              <span className="inline-flex items-center gap-1">Bh <Tip label="Buchholz">Buchholz: sum of your opponents' scores. Higher means you faced tougher opposition.</Tip></span>
            </th>
            <th scope="col" className="text-right tabular-nums text-muted">
              <span className="inline-flex items-center gap-1">SB <Tip label="Sonneborn-Berger">Sonneborn–Berger: opponents' scores weighted by your result against them. Wins against strong players count most.</Tip></span>
            </th>
            <th scope="col" className="text-right tabular-nums text-muted hidden lg:table-cell">Prog</th>
            <th scope="col" className="text-right tabular-nums text-muted hidden lg:table-cell pr-6">Wins</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p, i) => {
            const medal = i < 3 ? MEDAL[i] : null;
            return (
              <tr key={p.id} className={p.is_withdrawn ? 'opacity-60' : ''}>
                <td className="text-right text-sm">
                  <span className={medal ? `inline-flex items-center justify-center w-6 h-6 rounded-full bg-${medal}/20 text-${medal} font-medium` : 'text-muted tabular-nums'}>
                    {i + 1}
                  </span>
                </td>
                <td>
                  <div className="flex items-center gap-3">
                    <Avatar name={p.name} surname={p.surname} size={28} withdrawn={p.is_withdrawn} />
                    <span className={p.is_withdrawn ? 'line-through' : ''}>{p.title ? p.title + ' ' : ''}{p.surname}, {p.name}</span>
                  </div>
                </td>
                <td className="hidden md:table-cell text-sm text-muted">{p.federation || '—'}</td>
                <td className="text-right tabular-nums">{p.elo || '—'}</td>
                <td className="text-right tabular-nums font-medium">{Number(p.score).toFixed(1)}</td>
                <td className="text-right tabular-nums text-muted">{Number(p.tie_break_buchholz || 0).toFixed(2)}</td>
                <td className="text-right tabular-nums text-muted">{Number(p.tie_break_sonneborn || 0).toFixed(2)}</td>
                <td className="text-right tabular-nums text-muted hidden lg:table-cell">{Number(p.tie_break_progressive || 0).toFixed(2)}</td>
                <td className="text-right tabular-nums text-muted hidden lg:table-cell pr-6">{p.tie_break_wins || 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
