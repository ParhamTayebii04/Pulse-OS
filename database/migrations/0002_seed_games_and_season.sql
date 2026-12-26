-- =========================================================
-- PULSE DATABASE - 0002 START DATA
-- The games that already exist in PULSE + the first season.
-- Adding a future game = one more INSERT (or POST /admin/games), no schema change.
-- =========================================================

INSERT INTO games (slug, title, description, game_url, category, status, ranking_enabled, rules_json, created_at, updated_at) VALUES
(
    'snake',
    'Retro Snake',
    'Classic snake. Eat food, grow longer, do not crash.',
    'app:game-snake',
    'arcade',
    'active',
    1,
    '{"type":"snake","tickMs":110,"pointsPerFood":10,"maxScore":8990,"minDurationMs":1500,"flagFoodPerTick":0.34,"maxSessionSeconds":1800}',
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
),
(
    'cyber-guess',
    'Cyber Guess',
    'Crack the secret code (1-50) in 5 attempts. The secret lives on the server.',
    'app:game-guess',
    'puzzle',
    'active',
    1,
    '{"type":"guess","min":1,"max":50,"maxAttempts":5,"attemptPoints":100,"timeBonusSeconds":60,"maxSessionSeconds":600}',
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
),
(
    'tic-tac-toe',
    'Tic-Tac-Toe',
    'Play against the bot. (No ranking: the bot runs in your browser, so results cannot be verified.)',
    'app:game-tictactoe',
    'strategy',
    'active',
    0,
    '{"type":"none"}',
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
);

INSERT INTO seasons (name, starts_at, ends_at, status, stats_dirty)
VALUES ('Season 1', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL, 'active', 1);
