/* =========================================================
   LEADERBOARD ENDPOINTS (public, cached at the edge)
   The player's own line ("me") is added after the cache, so it is always fresh.
========================================================= */

import { CONFIG } from "../config.js";
import { authenticate } from "../auth/sessions.js";
import { loadGameBySlug } from "../games/games.js";
import { parsePagination } from "../security/validation.js";
import { ApiError, jsonResponse } from "../utils/http.js";
import { dbAll } from "../db.js";
import { periodStarts } from "../coins/coins.js";
import { cachedJson } from "../utils/cache.js";
import {
    ensureGlobalStatsFresh,
    getActiveSeason,
    getGameLeaderboard,
    getGlobalLeaderboard,
    getSeasonById,
    getUserGameRank,
    getUserGlobalRank
} from "./ranking.js";

function buildPagination({ page, limit }, total) {
    return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

/* GET /games/:slug/leaderboard?page=1&limit=25 */
export async function gameLeaderboard(ctx) {
    const game = await loadGameBySlug(ctx.env, ctx.params.slug);

    if (game.status !== "active" || !game.ranking_enabled) {
        throw new ApiError(404, "leaderboard_not_found", "This game has no leaderboard.");
    }

    const paging = parsePagination(ctx.searchParams);

    const board = await cachedJson(
        ctx,
        `lb:${game.slug}:${paging.page}:${paging.limit}`,
        CONFIG.cache.publicLeaderboardSeconds,
        () => getGameLeaderboard(ctx.env, game.id, paging)
    );

    const auth = await authenticate(ctx);
    const me = auth ? await getUserGameRank(ctx.env, game.id, auth.user.id) : null;

    return jsonResponse({
        game: { slug: game.slug, title: game.title },
        items: board.items,
        pagination: buildPagination(paging, board.total),
        me
    });
}

/* GET /games/:slug/leaderboard/:period  (week | month), top 25 */
export async function periodLeaderboard(ctx) {
    const game = await loadGameBySlug(ctx.env, ctx.params.slug);
    const { period } = ctx.params;
    if (game.status !== "active" || !game.ranking_enabled || !["week", "month"].includes(period)) {
        throw new ApiError(404, "leaderboard_not_found", "This leaderboard does not exist.");
    }
    const since = periodStarts()[period];
    const items = await dbAll(ctx.env,
        `SELECT u.username, MAX(s.score) AS score
         FROM score_submissions s JOIN users u ON u.id = s.user_id
         WHERE s.game_id = ? AND s.validation_status = 'accepted' AND s.score > 0
               AND s.submitted_at >= ? AND u.status = 'active'
         GROUP BY u.id ORDER BY score DESC, MIN(s.submitted_at) LIMIT 25`, [game.id, since]);
    return jsonResponse({ period, since, items });
}

/* GET /leaderboard/global?season=<id>&page=1&limit=25 */
export async function globalLeaderboard(ctx) {
    const paging = parsePagination(ctx.searchParams);

    const seasonParam = ctx.searchParams.get("season");
    let season;

    if (seasonParam !== null) {
        if (!/^[0-9]{1,9}$/.test(seasonParam)) throw new ApiError(400, "validation_failed", "Invalid season.", { field: "season" });
        season = await getSeasonById(ctx.env, Number(seasonParam));
    } else {
        season = await getActiveSeason(ctx.env);
    }
    if (!season) throw new ApiError(404, "season_not_found", "Season not found.");

    // Rebuilds the table when something changed (limited to every few minutes)
    await ensureGlobalStatsFresh(ctx.env, season);

    const board = await cachedJson(
        ctx,
        `lb:global:${season.id}:${paging.page}:${paging.limit}`,
        CONFIG.cache.publicLeaderboardSeconds,
        () => getGlobalLeaderboard(ctx.env, season.id, paging)
    );

    const auth = await authenticate(ctx);
    const me = auth ? await getUserGlobalRank(ctx.env, season.id, auth.user.id) : null;

    return jsonResponse({
        season: { id: season.id, name: season.name, status: season.status, startsAt: season.starts_at, endsAt: season.ends_at },
        items: board.items,
        pagination: buildPagination(paging, board.total),
        me
    });
}
