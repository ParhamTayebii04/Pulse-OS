/* =========================================================
   SESSIONS
   - The browser keeps a random token in an HttpOnly cookie.
   - The database keeps only the SHA-256 hash of that token.
   - The token is never in localStorage and never readable by JavaScript.
========================================================= */

import { CONFIG } from "../config.js";
import { addSeconds, dbFirst, dbRun, nowIso } from "../db.js";
import { ApiError, buildCookie, parseCookies } from "../utils/http.js";
import { randomToken, sha256Hex } from "../utils/crypto.js";

const SESSION_SECONDS = CONFIG.session.ttlDays * 24 * 60 * 60;

/* "__Host-" cookies are the strictest kind but need HTTPS (local http uses a plain name) */
function getCookieName(url) {
    return url.protocol === "https:" ? "__Host-pulse_sid" : "pulse_sid";
}

export async function createSession(env, userId) {
    const token = randomToken(32);
    const createdAt = nowIso();

    await dbRun(
        env,
        `INSERT INTO sessions (user_id, token_hash, created_at, expires_at, last_activity_at)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, await sha256Hex(token), createdAt, addSeconds(createdAt, SESSION_SECONDS), createdAt]
    );

    return token;
}

export function buildSessionCookie(url, token) {
    return buildCookie(getCookieName(url), token, {
        maxAgeSeconds: SESSION_SECONDS,
        secure: url.protocol === "https:"
    });
}

export function buildClearedSessionCookie(url) {
    return buildCookie(getCookieName(url), "", {
        maxAgeSeconds: 0,
        secure: url.protocol === "https:"
    });
}

/*
   Finds the logged-in user from the cookie.
   Returns { user, sessionId } or null. The result is remembered on ctx.
*/
export async function authenticate(ctx) {
    if (ctx.auth !== undefined) return ctx.auth;

    ctx.auth = null;

    const token = parseCookies(ctx.request.headers.get("Cookie"))[getCookieName(ctx.url)];
    if (!token || token.length > 200) return null;

    const now = nowIso();
    const row = await dbFirst(
        ctx.env,
        `SELECT s.id AS session_id, s.last_activity_at AS session_activity,
                u.id, u.username, u.email, u.avatar_url, u.role, u.status,
                u.email_verified_at, u.created_at, u.last_activity_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?
           AND s.revoked_at IS NULL
           AND s.expires_at > ?
           AND u.status = 'active'`,
        [await sha256Hex(token), now]
    );

    if (!row) return null;

    // Remember the activity, but not on every single request (saves D1 writes)
    const idleSeconds = (Date.now() - new Date(row.session_activity).getTime()) / 1000;
    if (idleSeconds > CONFIG.session.touchEverySeconds) {
        await dbRun(ctx.env, "UPDATE sessions SET last_activity_at = ? WHERE id = ?", [now, row.session_id]);
        await dbRun(ctx.env, "UPDATE users SET last_activity_at = ? WHERE id = ?", [now, row.id]);
    }

    ctx.auth = { sessionId: row.session_id, user: row };
    return ctx.auth;
}

export async function requireUser(ctx) {
    const auth = await authenticate(ctx);
    if (!auth) throw new ApiError(401, "unauthorized", "You need to log in first.");
    return auth;
}

/* The role always comes from the database, never from the request */
export async function requireAdmin(ctx) {
    const auth = await requireUser(ctx);
    if (auth.user.role !== "admin") throw new ApiError(403, "forbidden", "You do not have permission to do this.");
    return auth;
}

export async function revokeSession(env, sessionId) {
    await dbRun(env, "UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL", [nowIso(), sessionId]);
}

/* Logs the user out everywhere (optionally keeping one session) */
export async function revokeAllSessions(env, userId, exceptSessionId = null) {
    await dbRun(
        env,
        "UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL AND id != ?",
        [nowIso(), userId, exceptSessionId ?? -1]
    );
}

/* The user object the frontend is allowed to see */
export function serializeUser(row) {
    return {
        username: row.username,
        email: row.email,
        emailVerified: Boolean(row.email_verified_at),
        avatar: row.avatar_url,
        role: row.role,
        status: row.status,
        createdAt: row.created_at,
        lastActivityAt: row.last_activity_at
    };
}
