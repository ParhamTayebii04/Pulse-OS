/* =========================================================
   ADMIN API (every handler checks the role in the DATABASE)
   The first admin is made by hand in the database (see backend/README.md).
========================================================= */

import { dbAll, dbFirst, dbRun, nowIso } from "../db.js";
import { requireAdmin, revokeAllSessions } from "../auth/sessions.js";
import { isKnownRuleType } from "../games/validators.js";
import { recomputeSeasonStats } from "../leaderboard/ranking.js";
import { validateSlug, validateUsername } from "../security/validation.js";
import { ApiError, jsonResponse, readJsonBody } from "../utils/http.js";

function text(value, field, { min = 1, max = 200 } = {}) {
    if (typeof value !== "string" || value.trim().length < min || value.length > max) {
        throw new ApiError(400, "validation_failed", `${field} is invalid.`, { field });
    }
    return value.trim();
}

/* GET /admin/users?page=1  (never returns password hashes) */
export async function listUsers(ctx) {
    await requireAdmin(ctx);
    const page = Math.max(1, parseInt(ctx.searchParams.get("page"), 10) || 1);
    const items = await dbAll(ctx.env,
        `SELECT u.username, u.email, u.role, u.status, u.created_at, u.last_activity_at,
                (SELECT COALESCE(SUM(amount),0) FROM coin_transactions c WHERE c.user_id = u.id) AS coins
         FROM users u ORDER BY u.id DESC LIMIT 50 OFFSET ?`, [(page - 1) * 50]);
    const { total } = await dbFirst(ctx.env, "SELECT COUNT(*) AS total FROM users");
    return jsonResponse({ items, total, page });
}

/* POST /admin/games  (create)  and  PATCH /admin/games/:slug  (update) */
export async function saveGame(ctx) {
    await requireAdmin(ctx);
    const body = await readJsonBody(ctx.request);
    const isUpdate = Boolean(ctx.params.slug);

    const existing = isUpdate ? await dbFirst(ctx.env, "SELECT * FROM games WHERE slug = ?", [validateSlug(ctx.params.slug)]) : null;
    if (isUpdate && !existing) throw new ApiError(404, "game_not_found", "Game not found.");

    const slug = isUpdate ? existing.slug : validateSlug(body.slug);
    const rules = body.rules !== undefined ? body.rules : JSON.parse(existing?.rules_json || '{"type":"none"}');

    if (typeof rules !== "object" || rules === null || !isKnownRuleType(rules.type)) {
        throw new ApiError(400, "validation_failed", "rules.type is unknown.", { field: "rules" });
    }

    const row = {
        title: text(body.title ?? existing?.title, "title", { max: 80 }),
        description: text(body.description ?? existing?.description ?? "-", "description", { max: 500 }),
        thumbnailUrl: body.thumbnailUrl ?? existing?.thumbnail_url ?? null,
        gameUrl: text(body.gameUrl ?? existing?.game_url, "gameUrl", { max: 300 }),
        category: text(body.category ?? existing?.category ?? "arcade", "category", { max: 30 }),
        status: body.status ?? existing?.status ?? "active",
        rankingEnabled: body.rankingEnabled ?? Boolean(existing?.ranking_enabled)
    };

    if (!["active", "inactive"].includes(row.status)) throw new ApiError(400, "validation_failed", "status is invalid.", { field: "status" });
    if (typeof row.rankingEnabled !== "boolean") throw new ApiError(400, "validation_failed", "rankingEnabled must be true or false.", { field: "rankingEnabled" });
    if (row.rankingEnabled && rules.type === "none") throw new ApiError(400, "validation_failed", "A ranked game needs real rules.", { field: "rules" });

    const now = nowIso();
    const params = [row.title, row.description, row.thumbnailUrl, row.gameUrl, row.category, row.status, row.rankingEnabled ? 1 : 0, JSON.stringify(rules), now];

    if (isUpdate) {
        await dbRun(ctx.env,
            `UPDATE games SET title = ?, description = ?, thumbnail_url = ?, game_url = ?, category = ?,
                              status = ?, ranking_enabled = ?, rules_json = ?, updated_at = ? WHERE id = ?`,
            [...params, existing.id]);
    } else {
        if (await dbFirst(ctx.env, "SELECT id FROM games WHERE slug = ?", [slug])) {
            throw new ApiError(409, "slug_taken", "A game with this slug already exists.");
        }
        await dbRun(ctx.env,
            `INSERT INTO games (title, description, thumbnail_url, game_url, category, status, ranking_enabled, rules_json, created_at, updated_at, slug)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [...params, now, slug]);
    }

    return jsonResponse({ saved: slug }, { status: isUpdate ? 200 : 201 });
}

/* POST /admin/seasons  { name }  - closes the active season and opens a new one */
export async function startNewSeason(ctx) {
    await requireAdmin(ctx);
    const body = await readJsonBody(ctx.request);
    const name = text(body.name, "name", { max: 60 });

    const now = nowIso();
    const active = await dbFirst(ctx.env, "SELECT * FROM seasons WHERE status = 'active'");

    if (active) {
        // Final points of the old season are written before it is closed
        await dbRun(ctx.env, "UPDATE seasons SET ends_at = ? WHERE id = ?", [now, active.id]);
        await recomputeSeasonStats(ctx.env, { ...active, ends_at: now });
        await dbRun(ctx.env, "UPDATE seasons SET status = 'closed', stats_dirty = 0, stats_computed_at = ? WHERE id = ?", [now, active.id]);
    }

    await dbRun(ctx.env,
        "INSERT INTO seasons (name, starts_at, ends_at, status, stats_dirty) VALUES (?, ?, NULL, 'active', 1)",
        [name, now]);

    return jsonResponse({ created: name }, { status: 201 });
}

/* PATCH /admin/users/:username  { status?: "active"|"suspended", role?: "user"|"admin" } */
export async function updateUserByAdmin(ctx) {
    const { user: admin } = await requireAdmin(ctx);
    const body = await readJsonBody(ctx.request);

    const target = await dbFirst(ctx.env, "SELECT id, status FROM users WHERE username = ?", [validateUsername(ctx.params.username)]);
    if (!target) throw new ApiError(404, "user_not_found", "Player not found.");
    if (target.id === admin.id) throw new ApiError(400, "validation_failed", "You cannot change your own account here.");

    if (body.status !== undefined) {
        if (!["active", "suspended"].includes(body.status) || target.status === "pending") {
            throw new ApiError(400, "validation_failed", "status is invalid.", { field: "status" });
        }
        await dbRun(ctx.env, "UPDATE users SET status = ?, updated_at = ? WHERE id = ?", [body.status, nowIso(), target.id]);
        if (body.status === "suspended") await revokeAllSessions(ctx.env, target.id);
    }

    if (body.role !== undefined) {
        if (!["user", "admin"].includes(body.role)) throw new ApiError(400, "validation_failed", "role is invalid.", { field: "role" });
        await dbRun(ctx.env, "UPDATE users SET role = ?, updated_at = ? WHERE id = ?", [body.role, nowIso(), target.id]);
    }

    return jsonResponse({ updated: true });
}
