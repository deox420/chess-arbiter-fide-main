import { makeCrudRouter } from '../utils/crud.js';
import { TournamentUserSchema } from '../utils/validation.js';

export default makeCrudRouter({
  table: 'tournament_users',
  columns: ['tournament_id', 'user_email', 'role'],
  schema: TournamentUserSchema.extend({
    // no extra fields, but ensure created_date update path
  }),
});
