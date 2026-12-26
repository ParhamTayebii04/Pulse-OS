/* =========================================================
   SCHEDULED CLEANUP (Cron Trigger, free)
   Keeps the database small, so the free 5 GB / write limits last.
========================================================= */

import { CONFIG } from "./config.js";
import { dbRun } from "./db.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function runCleanup(env) {
    const now = Date.now();
    const iso = ms => new Date(ms).toISOString();

    // Sessions that expired a week ago, or were logged out a week ago
    await dbRun(env, "DELETE FROM sessions WHERE expires_at < ? OR (revoked_at IS NOT NULL AND revoked_at < ?)", [iso(now - 7 * DAY_MS), iso(now - 7 * DAY_MS)]);

    // Old email codes
    await dbRun(env, "DELETE FROM email_verifications WHERE created_at < ?", [iso(now - 2 * DAY_MS)]);

    // Accounts that never confirmed their email
    await dbRun(env, "DELETE FROM users WHERE status = 'pending' AND created_at < ?", [iso(now - CONFIG.pendingAccountTtlHours * 3600 * 1000)]);

    // Old rate limit counters (unix seconds)
    await dbRun(env, "DELETE FROM rate_limits WHERE window_start < ?", [Math.floor((now - 2 * DAY_MS) / 1000)]);

    // Games that were started but never finished
    await dbRun(env, "UPDATE game_sessions SET status = 'expired', ended_at = ? WHERE status = 'started' AND started_at < ?", [iso(now), iso(now - DAY_MS)]);
}
