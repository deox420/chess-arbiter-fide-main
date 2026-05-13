import { useMemo, useState } from 'react';
import { Shuffle, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { Match } from '@/api/entities';
import { generateSwissPairings, generateRoundRobinPairings, confirmRound } from '@/api/functions';
import { Card } from '@/components/Card.jsx';
import { Button } from '@/components/Button.jsx';
import { Segmented } from '@/components/Segmented.jsx';
import { Badge } from '@/components/Badge.jsx';
import { EmptyState } from '@/components/EmptyState.jsx';

const RESULT_OPTIONS = [
  { value: '*',   label: '·',     title: 'Not played yet' },
  { value: '1-0', label: '1 – 0', title: 'White wins' },
  { value: '½-½', label: '½ – ½', title: 'Draw' },
  { value: '0-1', label: '0 – 1', title: 'Black wins' },
];

export default function PairingsPanel({ tournament, players, matches, round, setRound, reload, busy, setBusy, setMsg }) {
  const pid = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const roundMatches = useMemo(() => matches.filter((m) => m.round === Number(round)).sort((a, b) => a.board - b.board), [matches, round]);
  const allConfirmed = roundMatches.length > 0 && roundMatches.every((m) => m.is_confirmed);
  const anyMissing = roundMatches.some((m) => !m.is_bye && (!m.result || m.result === '*'));

  const setResult = async (m, result) => {
    try { await Match.update(m.id, { result, is_confirmed: 0 }); reload(); }
    catch (e) { setMsg('Error: ' + e.message); }
  };

  const action = (label, fn) => async () => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg(label + ' ✓'); reload(); }
    catch (e) { setMsg('Error: ' + e.message); }
    finally { setBusy(false); }
  };

  const playerName = (id) => {
    const p = pid.get(id);
    if (!p) return '—';
    return `${p.title ? p.title + ' ' : ''}${p.surname}, ${p.name}`;
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-end gap-3">
            <div className="text-xs uppercase tracking-wide text-muted">Round</div>
            <div className="inline-flex items-center gap-2">
              <button onClick={() => setRound(Math.max(1, Number(round) - 1))} aria-label="Previous round" className="w-8 h-8 inline-flex items-center justify-center rounded-md hover:bg-surface-2"><ChevronLeft size={16} /></button>
              <input
                type="number" min="1"
                value={round} onChange={(e) => setRound(Math.max(1, Number(e.target.value)))}
                className="w-16 bg-surface border border-border rounded px-2 py-1.5 text-center text-base tabular-nums"
              />
              <button onClick={() => setRound(Number(round) + 1)} aria-label="Next round" className="w-8 h-8 inline-flex items-center justify-center rounded-md hover:bg-surface-2"><ChevronRight size={16} /></button>
              <span className="text-sm text-muted">of {tournament.total_rounds}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {tournament.pairing_system === 'round_robin' ? (
              <Button variant="secondary" onClick={action('Pairings generated', () => generateRoundRobinPairings({ tournament_id: tournament.id }))} disabled={busy}>
                <Shuffle size={14} /> Generate all rounds
              </Button>
            ) : (
              <Button variant="secondary" onClick={action('Pairings generated', () => generateSwissPairings({ tournament_id: tournament.id, round }))} disabled={busy}>
                <Shuffle size={14} /> Generate pairings
              </Button>
            )}
            <Button
              variant="primary"
              onClick={action('Round confirmed', () => confirmRound({ tournament_id: tournament.id, round }))}
              disabled={busy || roundMatches.length === 0 || anyMissing || allConfirmed}
              title={anyMissing ? 'Set every result before confirming' : ''}
            >
              <CheckCircle2 size={14} /> {allConfirmed ? 'Confirmed' : 'Confirm round'}
            </Button>
          </div>
        </div>
      </Card>

      {roundMatches.length === 0 ? (
        <Card>
          <EmptyState
            title={`No pairings for round ${round}`}
            body="Generate this round's pairings, or add more players before generating."
          />
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <Card className="p-0 hidden md:block">
            <table className="table-clean">
              <thead>
                <tr>
                  <th scope="col" className="w-16 text-right">Board</th>
                  <th scope="col">White</th>
                  <th scope="col" className="text-center">Result</th>
                  <th scope="col">Black</th>
                  <th scope="col" className="w-28 text-right pr-6">Status</th>
                </tr>
              </thead>
              <tbody>
                {roundMatches.map((m) => (
                  <tr key={m.id}>
                    <td className="text-right tabular-nums text-muted">{m.board}</td>
                    <td>{playerName(m.white_id)}</td>
                    <td className="text-center">
                      {m.is_bye ? (
                        <Badge tone="info">{m.result === 'H' ? '½ BYE' : m.result === 'Z' ? '0 BYE' : 'BYE 1'}</Badge>
                      ) : (
                        <Segmented
                          ariaLabel={`Result for board ${m.board}`}
                          value={m.result || '*'}
                          onChange={(v) => setResult(m, v)}
                          options={RESULT_OPTIONS}
                          size="sm"
                        />
                      )}
                    </td>
                    <td>{m.is_bye ? <em className="text-muted">— BYE —</em> : playerName(m.black_id)}</td>
                    <td className="text-right pr-6">
                      {m.is_confirmed ? <Badge tone="success">Confirmed</Badge> : <Badge tone="neutral">Pending</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {roundMatches.map((m) => (
              <Card key={m.id} className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted">Board {m.board}</span>
                  {m.is_confirmed ? <Badge tone="success">Confirmed</Badge> : <Badge tone="neutral">Pending</Badge>}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm">{playerName(m.white_id)}</div>
                  <span className="text-xs text-muted">vs</span>
                  <div className="text-sm text-right">{m.is_bye ? <em>BYE</em> : playerName(m.black_id)}</div>
                </div>
                <div className="mt-3 flex justify-center">
                  {m.is_bye ? (
                    <Badge tone="info">{m.result === 'H' ? '½ BYE' : 'BYE 1'}</Badge>
                  ) : (
                    <Segmented value={m.result || '*'} onChange={(v) => setResult(m, v)} options={RESULT_OPTIONS} size="sm" ariaLabel="Result" />
                  )}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
