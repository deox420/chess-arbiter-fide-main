import PDFDocument from 'pdfkit';
import { db } from '../../db.js';
import { toCsv } from '../../utils/csv.js';

export function fairPlayReportData(tournamentId) {
  const t = db.prepare(`SELECT * FROM tournaments WHERE id = ?`).get(tournamentId);
  if (!t) throw new Error('tournament_not_found');
  const incidents = db
    .prepare(`SELECT * FROM fair_play_incidents WHERE tournament_id = ? ORDER BY created_date DESC`)
    .all(tournamentId);
  const players = new Map(db.prepare(`SELECT * FROM players WHERE tournament_id = ?`).all(tournamentId).map((p) => [p.id, p]));
  const rows = incidents.map((i) => ({
    created_date: i.created_date,
    round: i.round ?? '',
    player: nameOf(players.get(i.player_id)),
    opponent: nameOf(players.get(i.opponent_id)),
    severity: i.severity,
    type: i.type,
    status: i.status,
    description: i.description,
    resolution: i.resolution || '',
    reported_by: i.reported_by || '',
  }));
  return { t, rows };
}
function nameOf(p) { return p ? `${p.surname || ''}, ${p.name || ''}`.trim() : ''; }

export function fairPlayCsv(tournamentId) {
  const { rows } = fairPlayReportData(tournamentId);
  return toCsv(rows, ['created_date','round','player','opponent','severity','type','status','description','resolution','reported_by']);
}

export function fairPlayPdf(tournamentId, writeStream) {
  const { t, rows } = fairPlayReportData(tournamentId);
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  doc.pipe(writeStream);

  doc.fontSize(18).text('Fair Play Report', { align: 'left' });
  doc.moveDown(0.3);
  doc.fontSize(12).fillColor('#555').text(t.name || '');
  doc.text(`${t.location || ''}${t.country ? ', ' + t.country : ''}`);
  doc.text(`Chief Arbiter: ${t.chief_arbiter || '—'}`);
  doc.fillColor('#000');
  doc.moveDown(1);

  if (rows.length === 0) {
    doc.fontSize(11).text('No fair play incidents recorded.');
  } else {
    rows.forEach((r, i) => {
      doc.fontSize(11).font('Helvetica-Bold').text(`#${i + 1}  [${r.severity.toUpperCase()}] ${r.type}`);
      doc.font('Helvetica').fontSize(10);
      doc.text(`Round: ${r.round}    Date: ${r.created_date}`);
      doc.text(`Player: ${r.player || '—'}    Opponent: ${r.opponent || '—'}`);
      doc.text(`Status: ${r.status}    Reported by: ${r.reported_by || '—'}`);
      if (r.description) doc.text(`Description: ${r.description}`);
      if (r.resolution) doc.text(`Resolution: ${r.resolution}`);
      doc.moveDown(0.5);
    });
  }

  doc.end();
}
