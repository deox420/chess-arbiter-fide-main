import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Download, RefreshCw, UserPlus, FileText } from 'lucide-react';
import { Tournament, Player, Match } from '@/api/entities';
import {
  generateSwissPairings, generateRoundRobinPairings, confirmRound,
  generateRoundPdf, generateFullReportPdf, generateTrf16, generatePgn, generateRoundPgn,
  calculateAdvancedTiebreaks,
} from '@/api/functions';

import { Card } from '@/components/Card.jsx';
import { Button } from '@/components/Button.jsx';
import { Badge } from '@/components/Badge.jsx';
import { Tabs } from '@/components/Tabs.jsx';
import { EmptyState } from '@/components/EmptyState.jsx';
import PlayersPanel from '@/components/panels/PlayersPanel.jsx';
import PairingsPanel from '@/components/panels/PairingsPanel.jsx';
import StandingsPanel from '@/components/panels/StandingsPanel.jsx';
import FairPlayPanel from '@/components/panels/FairPlayPanel.jsx';
import ExportsPanel from '@/components/panels/ExportsPanel.jsx';

const statusTone = { draft: 'neutral', active: 'success', paused: 'warning', finished: 'info' };

export default function TournamentDetail() {
  const { id } = useParams();
  const [t, setT] = useState(null);
  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [tab, setTab] = useState('players');
  const [round, setRound] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    const [tt, ps, ms] = await Promise.all([
      Tournament.get(id),
      Player.filter({ tournament_id: id }, 'pairing_number'),
      Match.filter({ tournament_id: id }, 'round,board'),
    ]);
    setT(tt);
    setPlayers(ps);
    setMatches(ms);
    setRound((r) => (r > 0 ? r : Math.max(1, (tt.current_round || 0) + 1)));
  };

  useEffect(() => {
    load();
    const i = setInterval(load, 10000);
    return () => clearInterval(i);
  }, [id]);

  const run = (label, fn) => async () => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg(label + ' ✓'); await load(); }
    catch (e) { setMsg('Error: ' + e.message); }
    finally { setBusy(false); }
  };

  const roundMatches = useMemo(() => matches.filter((m) => m.round === Number(round)), [matches, round]);
  const counts = useMemo(() => ({
    players: players.length,
    pairings: roundMatches.length,
    standings: players.length,
    fairplay: undefined,
    exports: undefined,
  }), [players, roundMatches]);

  if (!t) return <div className="text-sm text-muted">Loading…</div>;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl">{t.name}</h1>
              <Badge tone={statusTone[t.status] || 'neutral'}>{t.status}</Badge>
            </div>
            <p className="text-sm text-muted mt-1">
              {t.pairing_system === 'round_robin' ? 'Round Robin' : 'Swiss (Dutch)'} ·
              {' '}Round {t.current_round}/{t.total_rounds}
              {t.location ? ` · ${t.location}` : ''}
              {t.country ? `, ${t.country}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={run('Recalculated tiebreaks', () => calculateAdvancedTiebreaks({ tournament_id: id }))} disabled={busy}>
              <RefreshCw size={14} /> Recalc tiebreaks
            </Button>
          </div>
        </div>
      </Card>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'players',   label: 'Players',   count: counts.players },
          { value: 'pairings',  label: 'Pairings',  count: counts.pairings },
          { value: 'standings', label: 'Standings' },
          { value: 'fairplay',  label: 'Fair Play' },
          { value: 'exports',   label: 'Exports' },
        ]}
      />

      {msg && (
        <div className="text-xs text-muted" role="status">{msg}</div>
      )}

      {tab === 'players' && (
        <PlayersPanel tournament={t} players={players} reload={load} />
      )}
      {tab === 'pairings' && (
        <PairingsPanel
          tournament={t}
          players={players}
          matches={matches}
          round={round}
          setRound={setRound}
          reload={load}
          busy={busy}
          setBusy={setBusy}
          setMsg={setMsg}
        />
      )}
      {tab === 'standings' && (
        <StandingsPanel tournament={t} players={players} />
      )}
      {tab === 'fairplay' && (
        <FairPlayPanel tournament={t} players={players} />
      )}
      {tab === 'exports' && (
        <ExportsPanel tournament={t} round={round} setRound={setRound} matches={matches} players={players} />
      )}
    </motion.div>
  );
}
