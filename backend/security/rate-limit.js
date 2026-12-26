/* =========================================================
   RATE LIMITING (stored in D1, so no paid Cloudflare feature is needed)
   Fixed time windows: "at most N hits per key in a window of S seconds".
========================================================= */

import { dbFirst, dbRun } from "../db.js";
import { sha256Hex } from "../utils/crypto.js";

function currentWindowStart(windowSeconds) {
    const nowSeconds = Math.floor(Date.now() / 1000);
    return nowSeconds - (nowSeconds % windowSeconds);
}

/* Emails and usernames are hashed, so they are not stored in readable form */
export async function makeKey(scope, identifier) {
    return `${scope}:${(await sha256Hex(String(identifier).toLowerCase())).slice(0, 32)}`;
}

/* Counts one hit. Returns { allowed, retryAfterSeconds }. */
export async function hit(env, key, { limit, windowSeconds }) {
    const windowStart = currentWindowStart(windowSeconds);

    const row = await dbFirst(
        env,
        `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
         ON CONFLICT (key, window_start) DO UPDATE SET count = count + 1
         RETURNING count`,
        [key, windowStart]
    );

    return {
        allowed: row.count <= limit,
        retryAfterSeconds: windowStart + windowSeconds - Math.floor(Date.now() / 1000)
    };
}

/* Only looks, does not count (used before a login attempt) */
export async function isBlocked(env, key, { limit, windowSeconds }) {
    const windowStart = currentWindowStart(windowSeconds);
    const row = await dbFirst(env, "SELECT count FROM rate_limits WHERE key = ? AND window_start = ?", [key, windowStart]);

    return {
        blocked: Boolean(row) && row.count >= limit,
        retryAfterSeconds: windowStart + windowSeconds - Math.floor(Date.now() / 1000)
    };
}

export async function resetKey(env, key) {
    await dbRun(env, "DELETE FROM rate_limits WHERE key = ?", [key]);
}
