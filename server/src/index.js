import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { authMiddleware } from './middleware/auth.js';
import './db.js';

import tournamentsRouter from './routes/tournaments.js';
import playersRouter from './routes/players.js';
import matchesRouter from './routes/matches.js';
import logsRouter from './routes/logs.js';
import { incidentsRouter, acceptancesRouter } from './routes/fairplay.js';
import tournamentUsersRouter from './routes/tournamentUsers.js';
import functionsRouter from './routes/functions.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: process.env.CORS_ORIGIN || true, credentials: true, exposedHeaders: ['Content-Disposition'] }));
app.use(express.json({ limit: '5mb' }));
app.use(authMiddleware);

app.get('/api/health', (_req, res) => res.json({ ok: true, ts: new Date().toISOString() }));
app.get('/api/auth/me', (req, res) => res.json(req.user));

app.use('/api/tournaments', tournamentsRouter);
app.use('/api/players', playersRouter);
app.use('/api/matches', matchesRouter);
app.use('/api/arbiter_logs', logsRouter);
app.use('/api/fair_play_incidents', incidentsRouter);
app.use('/api/fair_play_acceptances', acceptancesRouter);
app.use('/api/tournament_users', tournamentUsersRouter);
app.use('/api/functions', functionsRouter);

app.use((err, _req, res, _next) => {
  console.error('[error]', err);
  res.status(500).json({ error: 'internal', message: err.message });
});

app.listen(PORT, () => {
  console.log(`ChessArbiter API listening on http://localhost:${PORT}`);
});
