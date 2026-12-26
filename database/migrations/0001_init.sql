-- =========================================================
-- PULSE DATABASE - 0001 INITIAL SCHEMA (Cloudflare D1 / SQLite)
-- Dates are stored as UTC ISO-8601 text (they sort correctly as text).
-- =========================================================

-- ---------- 1. users ----------
CREATE TABLE users (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    username          TEXT    NOT NULL COLLATE NOCASE UNIQUE,   -- "Ali" and "ali" are the same user
    email             TEXT    NOT NULL UNIQUE,                  -- always stored in lower case
    password_hash     TEXT    NOT NULL,
    email_verified_at TEXT,
    avatar_url        TEXT,                                     -- "preset:<id>"
    role              TEXT    NOT NULL DEFAULT 'user'    CHECK (role   IN ('user', 'admin')),
    status            TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended')),
    created_at        TEXT    NOT NULL,
    updated_at        TEXT    NOT NULL,
    last_activity_at  TEXT
);

CREATE INDEX idx_users_status_created ON users (status, created_at);

-- ---------- 2. sessions ----------
CREATE TABLE sessions (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id          INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash       TEXT    NOT NULL UNIQUE,                   -- only the hash of the token is stored
    created_at       TEXT    NOT NULL,
    expires_at       TEXT    NOT NULL,
    last_activity_at TEXT    NOT NULL,
    revoked_at       TEXT
);

CREATE INDEX idx_sessions_user ON sessions (user_id);

-- ---------- 3. email_verifications ----------
-- Used for both "verify email" and "reset password" codes (see purpose)
CREATE TABLE email_verifications (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT    NOT NULL,
    purpose     TEXT    NOT NULL CHECK (purpose IN ('verify', 'reset')),
    code_hash   TEXT    NOT NULL,                               -- HMAC of the code, never the code itself
    expires_at  TEXT    NOT NULL,
    attempts    INTEGER NOT NULL DEFAULT 0,
    consumed_at TEXT,
    created_at  TEXT    NOT NULL
);

CREATE INDEX idx_email_verifications_lookup ON email_verifications (email, purpose, created_at);

-- ---------- 4. games ----------
CREATE TABLE games (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    slug            TEXT    NOT NULL UNIQUE,
    title           TEXT    NOT NULL,
    description     TEXT    NOT NULL DEFAULT '',
    thumbnail_url   TEXT,
    game_url        TEXT    NOT NULL,                           -- "app:<window id>" for games inside PULSE
    category        TEXT    NOT NULL DEFAULT 'arcade',
    status          TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    ranking_enabled INTEGER NOT NULL DEFAULT 0 CHECK (ranking_enabled IN (0, 1)),
    -- Validation rules of the game as JSON. A new game only needs a new row here,
    -- no schema change (see backend/games/validators.js for the available rule types).
    rules_json      TEXT    NOT NULL DEFAULT '{}',
    created_at      TEXT    NOT NULL,
    updated_at      TEXT    NOT NULL
);

-- ---------- 5. game_sessions ----------
CREATE TABLE game_sessions (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id            INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    game_id            INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    session_token_hash TEXT    NOT NULL UNIQUE,
    started_at         TEXT    NOT NULL,
    ended_at           TEXT,
    status             TEXT    NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'finished', 'expired', 'abandoned')),
    state_json         TEXT    NOT NULL DEFAULT '{}'            -- server-side game state (e.g. the secret number)
);

CREATE INDEX idx_game_sessions_user_game ON game_sessions (user_id, game_id, status);

-- ---------- 6. score_submissions ----------
CREATE TABLE score_submissions (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id           INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    game_id           INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    game_session_id   INTEGER NOT NULL UNIQUE REFERENCES game_sessions (id) ON DELETE CASCADE,  -- one result per session = no replay
    score             INTEGER NOT NULL,
    duration_ms       INTEGER NOT NULL,
    validation_status TEXT    NOT NULL CHECK (validation_status IN ('accepted', 'flagged', 'rejected')),
    reason            TEXT,
    submitted_at      TEXT    NOT NULL
);

CREATE INDEX idx_score_submissions_game_time ON score_submissions (game_id, submitted_at);
CREATE INDEX idx_score_submissions_user ON score_submissions (user_id, game_id);

-- ---------- 7. player_game_stats ----------
CREATE TABLE player_game_stats (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    game_id       INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    best_score    INTEGER NOT NULL,
    best_score_at TEXT    NOT NULL,
    total_plays   INTEGER NOT NULL DEFAULT 0,
    updated_at    TEXT    NOT NULL,
    UNIQUE (user_id, game_id)                                   -- one record per user per game
);

-- Leaderboard order: best score first, then whoever reached it earlier
CREATE INDEX idx_player_game_stats_rank ON player_game_stats (game_id, best_score DESC, best_score_at ASC);

-- ---------- 8. seasons ----------
CREATE TABLE seasons (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    name              TEXT    NOT NULL,
    starts_at         TEXT    NOT NULL,
    ends_at           TEXT,                                     -- NULL = open ended
    status            TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
    stats_dirty       INTEGER NOT NULL DEFAULT 1,               -- 1 = global table must be rebuilt
    stats_computed_at TEXT
);

-- Only one season can be active at a time
CREATE UNIQUE INDEX idx_one_active_season ON seasons (status) WHERE status = 'active';

-- ---------- 9. global_player_stats ----------
CREATE TABLE global_player_stats (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    season_id     INTEGER NOT NULL REFERENCES seasons (id) ON DELETE CASCADE,
    global_points INTEGER NOT NULL DEFAULT 0,
    games_played  INTEGER NOT NULL DEFAULT 0,
    updated_at    TEXT    NOT NULL,
    UNIQUE (user_id, season_id)                                 -- one record per user per season
);

CREATE INDEX idx_global_player_stats_rank ON global_player_stats (season_id, global_points DESC, games_played DESC);

-- ---------- 10. rate_limits (extra table: rate limiting without a paid Cloudflare feature) ----------
CREATE TABLE rate_limits (
    key          TEXT    NOT NULL,
    window_start INTEGER NOT NULL,                              -- unix seconds
    count        INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (key, window_start)
);
