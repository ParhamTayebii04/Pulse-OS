INSERT INTO games (slug, title, description, game_url, category, status, ranking_enabled, rules_json, created_at, updated_at)
SELECT column1, column2, column2, column3, 'arcade', 'active', 1, column4, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM (VALUES
 ('neon-dash','Neon Dash 3D','app:game-neon','{"type":"rate","maxScore":200000,"maxPerSecond":75,"maxSessionSeconds":1800}'),
 ('pulse-tap','Pulse Tap','app:game-tap','{"type":"rate","maxScore":600,"maxPerSecond":20,"maxSessionSeconds":600}'),
 ('core-surge','Core Surge','app:game-surge','{"type":"rate","maxScore":2000,"maxPerSecond":60,"maxSessionSeconds":600}'));
