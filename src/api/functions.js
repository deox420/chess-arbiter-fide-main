import { base44 } from './base44Client.js';

const call = base44.functions.call;

function triggerDownload(blob, filename) {
  if (typeof window === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 0);
}

async function download(name, payload, fallbackFilename) {
  const { blob, filename } = await call(name, payload, { download: true });
  triggerDownload(blob, filename || fallbackFilename);
  return { ok: true, filename: filename || fallbackFilename };
}

export const generateRoundPdf = ({ tournament_id, round }) =>
  download('generateRoundPdf', { tournament_id, round }, `round-${round}.html`);

export const generateFullReportPdf = ({ tournament_id }) =>
  download('generateFullReportPdf', { tournament_id }, 'report.html');

export const generateTrf16 = ({ tournament_id }) =>
  download('generateTrf16', { tournament_id }, 'tournament.trf');

export const generatePgn = ({ tournament_id, includeMoves = false }) =>
  download('generatePgn', { tournament_id, includeMoves }, 'tournament.pgn');

export const generateRoundPgn = ({ tournament_id, round, includeMoves = false }) =>
  download('generateRoundPgn', { tournament_id, round, includeMoves }, `round-${round}.pgn`);

export const generateFairPlayReport = ({ tournament_id, format = 'pdf' }) =>
  download('generateFairPlayReport', { tournament_id, format }, `fair-play.${format}`);

export const calculateAdvancedTiebreaks = ({ tournament_id }) =>
  call('calculateAdvancedTiebreaks', { tournament_id });

export const generateRoundRobinPairings = ({ tournament_id }) =>
  call('generateRoundRobinPairings', { tournament_id });

export const generateSwissPairings = ({ tournament_id, round }) =>
  call('generateSwissPairings', { tournament_id, round });

export const generateAdvancedSwissPairings = ({ tournament_id, round }) =>
  call('generateAdvancedSwissPairings', { tournament_id, round });

export const logArbiterAction = ({ tournament_id, action_type, description, old_value, new_value }) =>
  call('logArbiterAction', { tournament_id, action_type, description, old_value, new_value });

export const confirmRound = ({ tournament_id, round }) =>
  call('confirmRound', { tournament_id, round });
