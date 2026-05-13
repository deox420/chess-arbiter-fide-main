import { makeCrudRouter } from '../utils/crud.js';
import { FairPlayIncidentSchema, FairPlayAcceptanceSchema } from '../utils/validation.js';

export const incidentsRouter = makeCrudRouter({
  table: 'fair_play_incidents',
  columns: ['tournament_id','round','player_id','opponent_id','severity','type','status','description','resolution','reported_by'],
  schema: FairPlayIncidentSchema,
});

export const acceptancesRouter = makeCrudRouter({
  table: 'fair_play_acceptances',
  columns: ['tournament_id','player_id','accepted_at','version'],
  schema: FairPlayAcceptanceSchema,
});
