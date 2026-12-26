/* =========================================================
   RANKING
   A) Per-game leaderboard : best valid score, ties go to whoever got it first
   B) Global leaderboard   : POINTS for the rank in each game (never raw scores)

   Deterministic order, in every query:
     per game : best_score DESC, best_score_at ASC, user id ASC
     global   : points DESC, games played DESC, username A-Z
========================================================= */

import { CONFIG } from "../config.js";
import { dbAll, dbBatch, dbFirst, dbRun, nowIso, stmt } from "../db.js";

/* =========================================================
   POINTS
   Rank 1..10 come from CONFIG.ranking.pointsTable (100, 80, 65 ...),
   then the points fall by tailStep per rank down to minPoints,
   and are 0 after that.
========================================================= */

export function pointsForRank(rank, ranking = CONFIG.ranking) {
    if (!Number.isInteger(rank) || rank < 1) return 0;

    const table = ranking.pointsTable;
    if (rank <= table.length) return table[rank - 1];

    const points = table[table.length - 1] - (rank - table.length) * ranking.tailStep;
    return points >= ranking.minPoints ? points : 0;
}

/* =========================================================
   SEASONS
========================================================= */

export function getActiveSeason(env) {
    return dbFirst(env, "SELECT * FROM seasons WHERE status = 'active' LIMIT 1");
}

export function getSeasonById(env, id) {
    return dbFirst(env, "SELECT * FROM seasons WHERE id = ?", [id]);
}

/* =========================================================
   A) PER-GAME LEADERBOARD
========================================================= */

export async function getGameLeaderboard(env, gameId, { limit, offset }) {
    const items = await dbAll(
        env,
        `SELECT ROW_NUMBER() OVER (ORDER BY p.best_score DESC, p.best_score_at ASC, p.user_id ASC) AS position,
                u.username, u.avatar_url, p.best_score, p.best_score_at
         FROM player_game_stats p
         JOIN users u ON u.id = p.user_id
         WHERE p.game_id = ? AND u.status = 'active'
         ORDER BY position
         LIMIT ? OFFSET ?`,
        [gameId, limit, offset]
    );

    const total = await dbFirst(
        env,
        `SELECT COUNT(*) AS count FROM player_game_stats p
         JOIN users u ON u.id = p.user_id
         WHERE p.game_id = ? AND u.status = 'active'`,
        [gameId]
    );

    return {
        items: items.map(row => ({
            rank: row.position,
            username: row.username,
            avatar: row.avatar_url,
            bestScore: row.best_score,
            achievedAt: row.best_score_at
        })),
        total: total.count
    };
}

/* One player's place in one game (null if the player has no score) */
export async function getUserGameRank(env, gameId, userId) {
    const row = await dbFirst(
        env,
        `SELECT p.best_score, p.best_score_at, p.total_plays,
                (SELECT COUNT(*) FROM player_game_stats q
                 JOIN users uq ON uq.id = q.user_id
                 WHERE q.game_id = p.game_id AND uq.status = 'active'
                   AND (q.best_score > p.best_score
                        OR (q.best_score = p.best_score AND (q.best_score_at < p.best_score_at
                            OR (q.best_score_at = p.best_score_at AND q.user_id < p.user_id))))
                ) + 1 AS position
         FROM player_game_stats p
         WHERE p.game_id = ? AND p.user_id = ?`,
        [gameId, userId]
    );

    return row
        ? { rank: row.position, bestScore: row.best_score, achievedAt: row.best_score_at, totalPlays: row.total_plays }
        : null;
}

/* =========================================================
   B) GLOBAL LEADERBOARD (points per season)
========================================================= */

function getRecomputeInterval(env) {
    const custom = parseInt(env.RECOMPUTE_INTERVAL_SECONDS || "", 10);
    return Number.isInteger(custom) && custom >= 0 ? custom : CONFIG.ranking.recomputeMinIntervalSeconds;
}

/*
   Rebuilds the points of one season from the accepted scores inside its dates.
   Only rows whose numbers changed are written (saves D1 writes).
*/
export async function recomputeSeasonStats(env, season) {
    const start = season.starts_at;
    const end = season.ends_at || "9999-12-31T23:59:59.999Z";

    // Each player's best score per game inside the season, with a rank inside that game
    const ranked = await dbAll(
        env,
        `WITH season_best AS (
             SELECT s.user_id, s.game_id, MAX(s.score) AS best_score
             FROM score_submissions s
             JOIN games g ON g.id = s.game_id
             WHERE s.validation_status = 'accepted' AND s.score > 0 AND g.ranking_enabled = 1
               AND s.submitted_at >= ? AND s.submitted_at < ?
             GROUP BY s.user_id, s.game_id
         ),
         best_with_time AS (
             SELECT b.user_id, b.game_id, b.best_score, MIN(s.submitted_at) AS best_at
             FROM season_best b
             JOIN score_submissions s
               ON s.user_id = b.user_id AND s.game_id = b.game_id AND s.score = b.best_score
              AND s.validation_status = 'accepted' AND s.submitted_at >= ? AND s.submitted_at < ?
             GROUP BY b.user_id, b.game_id, b.best_score
         )
         SELECT w.user_id,
                ROW_NUMBER() OVER (PARTITION BY w.game_id ORDER BY w.best_score DESC, w.best_at ASC, w.user_id ASC) AS position
         FROM best_with_time w
         JOIN users u ON u.id = w.user_id AND u.status = 'active'`,
        [start, end, start, end]
    );

    const plays = await dbAll(
        env,
        `SELECT s.user_id, COUNT(*) AS plays
         FROM score_submissions s
         JOIN users u ON u.id = s.user_id AND u.status = 'active'
         WHERE s.validation_status = 'accepted' AND s.submitted_at >= ? AND s.submitted_at < ?
         GROUP BY s.user_id`,
        [start, end]
    );

    // Points per player = sum of the points of his rank in every game
    const wanted = new Map();
    plays.forEach(row => wanted.set(row.user_id, { points: 0, games: row.plays }));
    ranked.forEach(row => {
        const entry = wanted.get(row.user_id) || { points: 0, games: 0 };
        entry.points += pointsForRank(row.position);
        wanted.set(row.user_id, entry);
    });

    const existing = await dbAll(
        env,
        "SELECT user_id, global_points, games_played FROM global_player_stats WHERE season_id = ?",
        [season.id]
    );
    const existingByUser = new Map(existing.map(row => [row.user_id, row]));

    const now = nowIso();
    const statements = [];

    wanted.forEach((entry, userId) => {
        const old = existingByUser.get(userId);
        if (old && old.global_points === entry.points && old.games_played === entry.games) return;

        statements.push(stmt(
            env,
            `INSERT INTO global_player_stats (user_id, season_id, global_points, games_played, updated_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT (user_id, season_id) DO UPDATE SET
                 global_points = excluded.global_points,
                 games_played = excluded.games_played,
                 updated_at = excluded.updated_at`,
            [userId, season.id, entry.points, entry.games, now]
        ));
    });

    existingByUser.forEach((_, userId) => {
        if (!wanted.has(userId)) {
            statements.push(stmt(env, "DELETE FROM global_player_stats WHERE user_id = ? AND season_id = ?", [userId, season.id]));
        }
    });

    for (let i = 0; i < statements.length; i += 50) {
        await dbBatch(env, statements.slice(i, i + 50));
    }
}

/*
   Rebuilds the global table only when something changed (stats_dirty)
   and not more often than the minimum interval. Only ONE request wins the
   claim below, so many visitors never start many rebuilds.
*/
export async function ensureGlobalStatsFresh(env, season) {
    if (!season || season.status !== "active") return;

    const oldestAllowed = new Date(Date.now() - getRecomputeInterval(env) * 1000).toISOString();

    const claim = await dbRun(
        env,
        `UPDATE seasons SET stats_dirty = 0, stats_computed_at = ?
         WHERE id = ? AND stats_dirty = 1 AND (stats_computed_at IS NULL OR stats_computed_at <= ?)`,
        [nowIso(), season.id, oldestAllowed]
    );
    if (claim.changes !== 1) return;

    try {
        await recomputeSeasonStats(env, season);
    } catch (err) {
        // Mark it dirty again so the next visitor tries once more
        await dbRun(env, "UPDATE seasons SET stats_dirty = 1 WHERE id = ?", [season.id]);
        throw err;
    }
}

export async function getGlobalLeaderboard(env, seasonId, { limit, offset }) {
    const items = await dbAll(
        env,
        `SELECT ROW_NUMBER() OVER (ORDER BY g.global_points DESC, g.games_played DESC, u.username ASC) AS position,
                u.username, u.avatar_url, g.global_points, g.games_played
         FROM global_player_stats g
         JOIN users u ON u.id = g.user_id
         WHERE g.season_id = ? AND u.status = 'active'
         ORDER BY position
         LIMIT ? OFFSET ?`,
        [seasonId, limit, offset]
    );

    const total = await dbFirst(
        env,
        `SELECT COUNT(*) AS count FROM global_player_stats g
         JOIN users u ON u.id = g.user_id
         WHERE g.season_id = ? AND u.status = 'active'`,
        [seasonId]
    );

    return {
        items: items.map(row => ({
            rank: row.position,
            username: row.username,
            avatar: row.avatar_url,
            points: row.global_points,
            gamesPlayed: row.games_played
        })),
        total: total.count
    };
}

export async function getUserGlobalRank(env, seasonId, userId) {
    const row = await dbFirst(
        env,
        `SELECT g.global_points, g.games_played,
                (SELECT COUNT(*) FROM global_player_stats q
                 JOIN users uq ON uq.id = q.user_id
                 WHERE q.season_id = g.season_id AND uq.status = 'active'
                   AND (q.global_points > g.global_points
                        OR (q.global_points = g.global_points AND (q.games_played > g.games_played
                            OR (q.games_played = g.games_played AND uq.username < u.username))))
                ) + 1 AS position
         FROM global_player_stats g
         JOIN users u ON u.id = g.user_id
         WHERE g.season_id = ? AND g.user_id = ?`,
        [seasonId, userId]
    );

    return row ? { rank: row.position, points: row.global_points, gamesPlayed: row.games_played } : null;
}
