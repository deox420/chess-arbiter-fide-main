import { useState } from 'react';
import { Download, FileText, FileCode } from 'lucide-react';
import {
  generateRoundPdf, generateFullReportPdf, generateTrf16,
  generatePgn, generateRoundPgn, generateFairPlayReport,
} from '@/api/functions';
import { Card } from '@/components/Card.jsx';
import { Button } from '@/components/Button.jsx';
import { Tip } from '@/components/Tip.jsx';

export default function ExportsPanel({ tournament, round, setRound, matches, players }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const run = (label, fn) => async () => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg(label + ' ✓'); }
    catch (e) { setMsg('Error: ' + e.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg">Exports</h2>
            <p className="text-sm text-muted mt-1">Print or share rounds, tournament summaries, and FIDE submissions.</p>
          </div>
          <label className="text-xs uppercase tracking-wide text-muted">Round
            <input
              type="number" min="1"
              value={round} onChange={(e) => setRound(Math.max(1, Number(e.target.value)))}
              className="ml-2 w-16 bg-surface border border-border rounded px-2 py-1 text-center tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ExportTile
            title="Round report (HTML)"
            body="Printable pairings & results for one round."
            icon={<FileText size={16} />}
            onClick={run('Round HTML downloaded', () => generateRoundPdf({ tournament_id: tournament.id, round }))}
            busy={busy}
          />
          <ExportTile
            title="Full report (HTML)"
            body="Standings, tiebreaks, every round."
            icon={<FileText size={16} />}
            onClick={run('Full report downloaded', () => generateFullReportPdf({ tournament_id: tournament.id }))}
            busy={busy}
          />
          <ExportTile
            title={<span className="inline-flex items-center gap-1.5">TRF16 <Tip label="TRF16">FIDE's official tournament report format. Required when submitting a tournament for FIDE rating.</Tip></span>}
            body="FIDE submission file."
            icon={<FileCode size={16} />}
            onClick={run('TRF downloaded', () => generateTrf16({ tournament_id: tournament.id }))}
            busy={busy}
          />
          <ExportTile
            title="PGN (all games)"
            body="Standard chess game format. Open in any chess program."
            icon={<FileCode size={16} />}
            onClick={run('PGN downloaded', () => generatePgn({ tournament_id: tournament.id }))}
            busy={busy}
          />
          <ExportTile
            title="PGN (single round)"
            body="Only this round's games."
            icon={<FileCode size={16} />}
            onClick={run('Round PGN downloaded', () => generateRoundPgn({ tournament_id: tournament.id, round }))}
            busy={busy}
          />
          <ExportTile
            title="Fair Play report"
            body="PDF summary of incidents."
            icon={<FileText size={16} />}
            onClick={run('Fair play report downloaded', () => generateFairPlayReport({ tournament_id: tournament.id, format: 'pdf' }))}
            busy={busy}
          />
        </div>
        {msg && <p className="text-sm text-muted mt-4" role="status">{msg}</p>}
      </Card>
    </div>
  );
}

function ExportTile({ title, body, icon, onClick, busy }) {
  return (
    <div className="rounded-lg border border-border p-4 bg-surface flex flex-col">
      <div className="flex items-center gap-2 text-text">{icon}<span className="font-medium">{title}</span></div>
      <p className="text-sm text-muted mt-1 flex-1">{body}</p>
      <Button onClick={onClick} disabled={busy} className="mt-3 self-start" variant="secondary"><Download size={14} /> Download</Button>
    </div>
  );
}
