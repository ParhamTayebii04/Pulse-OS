/* =========================================================
   GAME REGISTRY (read side)
   Games are rows in the `games` table, so a future game does not
   need a new table.
========================================================= */

import { CONFIG } from "../config.js";
import { dbAll, dbFirst } from "../db.js";
import { validateSlug } from "../security/validation.js";
import { ApiError, jsonResponse } from "../utils/http.js";
import { cachedJson } from "../utils/cache.js";
import { getValidator } from "./validators.js";

export function parseRules(row) {
    try {
        return JSON.parse(row.rules_json || "{}");
    } catch (err) {
        return {};
    }
}

/* What the frontend may know about a game (never the validation rules) */
export function serializeGame(row) {
    const validator = getValidator(parseRules(row));

    return {
        slug: row.slug,
        title: row.title,
        description: row.description,
        thumbnailUrl: row.thumbnail_url,
        gameUrl: row.game_url,
        category: row.category,
        status: row.status,
        rankingEnabled: Boolean(row.ranking_enabled),
        rules: validator ? validator.publicRules(parseRules(row)) : null
    };
}

export async function loadGameBySlug(env, slug) {
    const game = await dbFirst(env, "SELECT * FROM games WHERE slug = ?", [validateSlug(slug)]);
    if (!game) throw new ApiError(404, "game_not_found", "Game not found.");
    return game;
}

/* A game that can be played in ranked mode */
export async function loadRankedGame(env, slug) {
    const game = await loadGameBySlug(env, slug);

    if (game.status !== "active") throw new ApiError(404, "game_not_found", "Game not found.");
    if (!game.ranking_enabled) throw new ApiError(400, "ranking_disabled", "This game has no ranking.");

    const rules = parseRules(game);
    const validator = getValidator(rules);
    if (!validator) throw new ApiError(500, "server_misconfigured", "The server is not configured correctly.");

    return { game, rules, validator };
}

export async function listGames(ctx) {
    const games = await cachedJson(ctx, "games:list", CONFIG.cache.gameListSeconds, async () => {
        const rows = await dbAll(ctx.env, "SELECT * FROM games WHERE status = 'active' ORDER BY id");
        return rows.map(serializeGame);
    });

    return jsonResponse({ games }, { headers: { "Cache-Control": `public, max-age=${CONFIG.cache.gameListSeconds}` } });
}

export async function getGame(ctx) {
    const game = await loadGameBySlug(ctx.env, ctx.params.slug);
    if (game.status !== "active") throw new ApiError(404, "game_not_found", "Game not found.");

    return jsonResponse({ game: serializeGame(game) });
}
