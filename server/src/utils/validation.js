import { z } from 'zod';

export const TournamentSchema = z.object({
  name: z.string().min(1),
  location: z.string().optional().default(''),
  country: z.string().optional().default(''),
  chief_arbiter: z.string().optional().default(''),
  organizer: z.string().optional().default(''),
  federation: z.string().optional().default(''),
  start_date: z.string().optional().default(''),
  end_date: z.string().optional().default(''),
  pairing_system: z.enum(['dutch_swiss', 'round_robin']).default('dutch_swiss'),
  total_rounds: z.coerce.number().int().min(1).max(30).default(9),
  current_round: z.coerce.number().int().min(0).default(0),
  status: z.enum(['draft', 'active', 'paused', 'finished']).default('draft'),
  time_control: z.string().optional().default(''),
  rating_type: z.enum(['standard', 'rapid', 'blitz']).default('standard'),
  fide_rated: z.coerce.number().int().min(0).max(1).default(0),
  max_requested_byes: z.coerce.number().int().min(0).default(1),
  allow_unrated: z.coerce.number().int().min(0).max(1).default(1),
  tiebreaks: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((v) => (Array.isArray(v) ? JSON.stringify(v) : v ?? '["buchholz","sonneborn","progressive","wins","mutual"]')),
  master_seed: z.string().optional().nullable(),
  owner_email: z.string().email().optional().nullable(),
});

export const PlayerSchema = z.object({
  tournament_id: z.string().min(1),
  pairing_number: z.coerce.number().int().optional().nullable(),
  name: z.string().min(1),
  surname: z.string().min(1),
  fide_id: z
    .string()
    .optional()
    .nullable()
    .refine((v) => !v || /^\d{4,10}$/.test(v), 'fide_id must be 4-10 digits'),
  federation: z
    .string()
    .optional()
    .nullable()
    .refine((v) => !v || /^[A-Za-z]{3}$/.test(v), 'federation must be 3 letters'),
  title: z.string().optional().nullable(),
  elo: z.coerce.number().int().min(0).max(3500).optional().default(0),
  national_rating: z.coerce.number().int().min(0).max(3500).optional().default(0),
  sex: z.enum(['M', 'F', '']).optional().default(''),
  birth_year: z.coerce.number().int().min(1900).max(2100).optional().nullable(),
  club: z.string().optional().default(''),
  email: z.string().optional().default(''),
});

export const MatchSchema = z.object({
  tournament_id: z.string().min(1),
  round: z.coerce.number().int().min(1),
  board: z.coerce.number().int().optional().nullable(),
  white_id: z.string().optional().nullable(),
  black_id: z.string().optional().nullable(),
  white_score: z.coerce.number().optional().nullable(),
  black_score: z.coerce.number().optional().nullable(),
  result: z.string().optional().default('*'),
  is_confirmed: z.coerce.number().int().min(0).max(1).default(0),
  is_forfeit: z.coerce.number().int().min(0).max(1).default(0),
  is_bye: z.coerce.number().int().min(0).max(1).default(0),
  pgn_moves: z.string().optional().nullable(),
});

export const ArbiterLogSchema = z.object({
  tournament_id: z.string().optional().nullable(),
  user_email: z.string().optional().nullable(),
  action_type: z.string().min(1),
  description: z.string().optional().default(''),
  old_value: z.any().optional(),
  new_value: z.any().optional(),
});

export const FairPlayIncidentSchema = z.object({
  tournament_id: z.string(),
  round: z.coerce.number().int().optional().nullable(),
  player_id: z.string().optional().nullable(),
  opponent_id: z.string().optional().nullable(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  type: z.string().default('other'),
  status: z.enum(['open', 'investigating', 'resolved', 'dismissed']).default('open'),
  description: z.string().optional().default(''),
  resolution: z.string().optional().default(''),
  reported_by: z.string().optional().default(''),
});

export const FairPlayAcceptanceSchema = z.object({
  tournament_id: z.string(),
  player_id: z.string(),
  accepted_at: z.string().optional().nullable(),
  version: z.string().optional().default('1.0'),
});

export const TournamentUserSchema = z.object({
  tournament_id: z.string(),
  user_email: z.string().email(),
  role: z.enum(['owner', 'chief_arbiter', 'deputy_arbiter', 'organizer', 'observer']),
});
