PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT,
  country TEXT,
  chief_arbiter TEXT,
  organizer TEXT,
  federation TEXT,
  start_date TEXT,
  end_date TEXT,
  pairing_system TEXT NOT NULL DEFAULT 'dutch_swiss',
  total_rounds INTEGER NOT NULL DEFAULT 9,
  current_round INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  time_control TEXT,
  rating_type TEXT DEFAULT 'standard',
  fide_rated INTEGER NOT NULL DEFAULT 0,
  max_requested_byes INTEGER NOT NULL DEFAULT 1,
  allow_unrated INTEGER NOT NULL DEFAULT 1,
  tiebreaks TEXT DEFAULT '["buchholz","sonneborn","progressive","wins","mutual"]',
  master_seed TEXT,
  owner_email TEXT,
  requested_bye_score REAL NOT NULL DEFAULT 0.5,
  absent_bye_score REAL NOT NULL DEFAULT 0,
  created_date TEXT NOT NULL,
  updated_date TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  pairing_number INTEGER,
  name TEXT NOT NULL,
  surname TEXT NOT NULL,
  fide_id TEXT,
  federation TEXT,
  title TEXT,
  elo INTEGER DEFAULT 0,
  national_rating INTEGER DEFAULT 0,
  sex TEXT,
  birth_year INTEGER,
  club TEXT,
  email TEXT,
  score REAL NOT NULL DEFAULT 0,
  tie_break_buchholz REAL NOT NULL DEFAULT 0,
  tie_break_sonneborn REAL NOT NULL DEFAULT 0,
  tie_break_progressive REAL NOT NULL DEFAULT 0,
  tie_break_wins INTEGER NOT NULL DEFAULT 0,
  tie_break_mutual REAL NOT NULL DEFAULT 0,
  is_withdrawn INTEGER NOT NULL DEFAULT 0,
  bye_next_round INTEGER NOT NULL DEFAULT 0,
  rounds_with_bye TEXT NOT NULL DEFAULT '[]',
  color_history TEXT NOT NULL DEFAULT '[]',
  opponents_history TEXT NOT NULL DEFAULT '[]',
  results_history TEXT NOT NULL DEFAULT '[]',
  floated_up INTEGER NOT NULL DEFAULT 0,
  floated_down INTEGER NOT NULL DEFAULT 0,
  created_date TEXT NOT NULL,
  updated_date TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_players_tournament ON players(tournament_id);

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  round INTEGER NOT NULL,
  board INTEGER,
  white_id TEXT,
  black_id TEXT,
  white_score REAL,
  black_score REAL,
  result TEXT,
  is_confirmed INTEGER NOT NULL DEFAULT 0,
  is_forfeit INTEGER NOT NULL DEFAULT 0,
  is_bye INTEGER NOT NULL DEFAULT 0,
  pgn_moves TEXT,
  created_date TEXT NOT NULL,
  updated_date TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_matches_tournament_round ON matches(tournament_id, round);

CREATE TABLE IF NOT EXISTS arbiter_logs (
  id TEXT PRIMARY KEY,
  tournament_id TEXT,
  user_email TEXT,
  action_type TEXT,
  description TEXT,
  old_value TEXT,
  new_value TEXT,
  created_date TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_logs_tournament ON arbiter_logs(tournament_id);

CREATE TABLE IF NOT EXISTS fair_play_incidents (
  id TEXT PRIMARY KEY,
  tournament_id TEXT,
  round INTEGER,
  player_id TEXT,
  opponent_id TEXT,
  severity TEXT,
  type TEXT,
  status TEXT DEFAULT 'open',
  description TEXT,
  resolution TEXT,
  reported_by TEXT,
  created_date TEXT NOT NULL,
  updated_date TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fpi_tournament ON fair_play_incidents(tournament_id);

CREATE TABLE IF NOT EXISTS fair_play_acceptances (
  id TEXT PRIMARY KEY,
  tournament_id TEXT,
  player_id TEXT,
  accepted_at TEXT,
  version TEXT,
  created_date TEXT NOT NULL,
  updated_date TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tournament_users (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  role TEXT NOT NULL,
  created_date TEXT NOT NULL,
  updated_date TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_tu_lookup ON tournament_users(tournament_id, user_email);
