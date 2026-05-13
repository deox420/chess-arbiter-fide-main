import { makeCrudRouter } from '../utils/crud.js';
import { MatchSchema } from '../utils/validation.js';

const COLUMNS = [
  'tournament_id','round','board','white_id','black_id',
  'white_score','black_score','result','is_confirmed','is_forfeit','is_bye','pgn_moves'
];

export default makeCrudRouter({
  table: 'matches',
  columns: COLUMNS,
  schema: MatchSchema,
  transformOut: (r) => ({
    ...r,
    is_confirmed: !!r.is_confirmed,
    is_forfeit: !!r.is_forfeit,
    is_bye: !!r.is_bye,
  }),
});
