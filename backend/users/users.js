/* =========================================================
   USERS: profile, password change, personal stats, public rank
========================================================= */

import { CONFIG } from "../config.js";
import { dbAll, dbFirst, dbRun, nowIso } from "../db.js";
import { getPasswordIterations } from "../auth/register.js";
import { requireUser, revokeAllSessions, serializeUser } from "../auth/sessions.js";
import { getActiveSeason, getUserGameRank, getUserGlobalRank } from "../leaderboard/ranking.js";
import { hit } from "../security/rate-limit.js";
import { validateAvatar, validatePassword, validateUsername } from "../security/validation.js";
import { ApiError, jsonResponse, readJsonBody } from "../utils/http.js";
import { hashPassword, verifyPassword } from "../utils/crypto.js";

async function enforceLimit(env, key, rule) {
    const result = await hit(env, key, rule);
    if (!result.allowed) {
        throw new ApiError(429, "rate_limited", "Too many requests. Please wait and try again.", {
            retryAfterSeconds: result.retryAfterSeconds
        });
    }
}

/* GET /users/me */
export async function getMe(ctx) {
    const { user } = await requireUser(ctx);
    return jsonResponse({ user: serializeUser(user), avatarPresets: CONFIG.avatarPresets });
}

/* PATCH /users/me  { username?, avatar? } */
export async function updateMe(ctx) {
    const { user } = await requireUser(ctx);
    const body = await readJsonBody(ctx.request);

    await enforceLimit(ctx.env, `profile:${user.id}`, CONFIG.rateLimits.profileUpdatePerUser);

    const changes = [];
    const values = [];

    if (body.username !== undefined) {
        const username = validateUsername(body.username);
        const taken = await dbFirst(ctx.env, "SELECT id FROM users WHERE username = ? AND id != ?", [username, user.id]);
        if (taken) throw new ApiError(409, "username_taken", "This username is already taken.", { field: "username" });

        changes.push("username = ?");
        values.push(username);
    }

    if (body.avatar !== undefined) {
        changes.push("avatar_url = ?");
        values.push(validateAvatar(body.avatar));
    }

    if (changes.length === 0) {
        throw new ApiError(400, "validation_failed", "Nothing to change.");
    }

    // The column names above are fixed text in this file; only the values come from the user
    await dbRun(ctx.env, `UPDATE users SET ${changes.join(", ")}, updated_at = ? WHERE id = ?`, [...values, nowIso(), user.id]);

    const updated = await dbFirst(ctx.env, "SELECT * FROM users WHERE id = ?", [user.id]);
    return jsonResponse({ user: serializeUser(updated) });
}

/* POST /users/me/password  { currentPassword, newPassword } */
export async function changePassword(ctx) {
    const { user, sessionId } = await requireUser(ctx);
    const body = await readJsonBody(ctx.request);

    await enforceLimit(ctx.env, `pwchange:${user.id}`, CONFIG.rateLimits.passwordChangePerUser);

    const row = await dbFirst(ctx.env, "SELECT password_hash FROM users WHERE id = ?", [user.id]);

    if (typeof body.currentPassword !== "string" || !(await verifyPassword(body.currentPassword, row.password_hash))) {
        throw new ApiError(401, "invalid_credentials", "The current password is wrong.");
    }

    const newPassword = validatePassword(body.newPassword, { username: user.username, email: user.email });

    await dbRun(ctx.env, "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", [
        await hashPassword(newPassword, getPasswordIterations(ctx.env)),
        nowIso(),
        user.id
    ]);

    // Every other device is logged out, this one stays
    await revokeAllSessions(ctx.env, user.id, sessionId);

    return jsonResponse({ passwordChanged: true });
}

/* The ranks of one user in every ranked game + the global rank of the active season */
async function buildRankSummary(env, userId) {
    const games = await dbAll(env, "SELECT id, slug, title FROM games WHERE status = 'active' AND ranking_enabled = 1 ORDER BY id");

    const perGame = [];
    for (const game of games) {
        const rank = await getUserGameRank(env, game.id, userId);
        perGame.push({
            game: game.slug,
            title: game.title,
            rank: rank ? rank.rank : null,
            bestScore: rank ? rank.bestScore : null,
            achievedAt: rank ? rank.achievedAt : null,
            totalPlays: rank ? rank.totalPlays : 0
        });
    }

    const season = await getActiveSeason(env);
    const global = season ? await getUserGlobalRank(env, season.id, userId) : null;

    return {
        global: global ? { ...global, season: { id: season.id, name: season.name } } : null,
        games: perGame
    };
}

/* GET /users/me/stats */
export async function getMyStats(ctx) {
    const { user } = await requireUser(ctx);
    return jsonResponse(await buildRankSummary(ctx.env, user.id));
}

/* GET /users/:username/rank  (public, shows no private data) */
export async function getUserRank(ctx) {
    const username = validateUsername(ctx.params.username);

    const user = await dbFirst(ctx.env, "SELECT id, username, avatar_url FROM users WHERE username = ? AND status = 'active'", [username]);
    if (!user) throw new ApiError(404, "user_not_found", "Player not found.");

    return jsonResponse({
        player: { username: user.username, avatar: user.avatar_url },
        ...(await buildRankSummary(ctx.env, user.id))
    });
}
