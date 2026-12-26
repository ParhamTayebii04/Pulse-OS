/* =========================================================
   EMAIL CODES (email verification + password reset)
   - 6 random digits, valid for 10 minutes
   - only an HMAC of the code is stored (the secret is CODE_PEPPER)
   - 5 wrong tries lock the code
   - a code works exactly once
========================================================= */

import { CONFIG } from "../config.js";
import { addSeconds, dbFirst, dbRun, nowIso } from "../db.js";
import { buildCodeEmail } from "../email/templates.js";
import { sendEmail } from "../email/provider.js";
import { ApiError } from "../utils/http.js";
import { hmacSha256Hex, randomDigits, timingSafeEqualStrings } from "../utils/crypto.js";

function getPepper(env) {
    if (!env.CODE_PEPPER || env.CODE_PEPPER.length < 16) {
        throw new ApiError(500, "server_misconfigured", "The server is not configured correctly.");
    }
    return env.CODE_PEPPER;
}

function hashCode(env, email, purpose, code) {
    return hmacSha256Hex(getPepper(env), `${purpose}|${email}|${code}`);
}

/* How many seconds the user still has to wait before a new code can be sent */
export async function getResendWaitSeconds(env, email, purpose) {
    const last = await dbFirst(
        env,
        `SELECT created_at FROM email_verifications
         WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1`,
        [email, purpose]
    );
    if (!last) return 0;

    const passed = (Date.now() - new Date(last.created_at).getTime()) / 1000;
    return Math.max(0, Math.ceil(CONFIG.verification.resendCooldownSeconds - passed));
}

/* Creates a new code, cancels the older ones and emails it */
export async function issueAndSendCode(env, { email, purpose, username }) {
    const { codeLength, ttlSeconds } = CONFIG.verification;

    const code = randomDigits(codeLength);
    const createdAt = nowIso();

    // Only the newest code stays valid
    await dbRun(
        env,
        "UPDATE email_verifications SET consumed_at = ? WHERE email = ? AND purpose = ? AND consumed_at IS NULL",
        [createdAt, email, purpose]
    );

    await dbRun(
        env,
        `INSERT INTO email_verifications (email, purpose, code_hash, expires_at, attempts, created_at)
         VALUES (?, ?, ?, ?, 0, ?)`,
        [email, purpose, await hashCode(env, email, purpose, code), addSeconds(createdAt, ttlSeconds), createdAt]
    );

    const message = buildCodeEmail({ purpose, code, ttlMinutes: Math.round(ttlSeconds / 60), username });
    await sendEmail(env, { to: email, ...message });

    return { expiresInSeconds: ttlSeconds, resendAfterSeconds: CONFIG.verification.resendCooldownSeconds };
}

/*
   Checks a code typed by the user.
   Returns true once (and burns the code). Throws a generic error otherwise.
*/
export async function consumeCode(env, { email, purpose, code }) {
    const invalid = () => new ApiError(400, "invalid_code", "The code is wrong or expired.");

    const row = await dbFirst(
        env,
        `SELECT id, code_hash FROM email_verifications
         WHERE email = ? AND purpose = ? AND consumed_at IS NULL AND expires_at > ?
         ORDER BY id DESC LIMIT 1`,
        [email, purpose, nowIso()]
    );
    if (!row) throw invalid();

    // Count this try first. If the limit is already used up, nothing is returned.
    const attempt = await dbFirst(
        env,
        `UPDATE email_verifications SET attempts = attempts + 1
         WHERE id = ? AND consumed_at IS NULL AND attempts < ?
         RETURNING attempts`,
        [row.id, CONFIG.verification.maxAttempts]
    );
    if (!attempt) {
        throw new ApiError(429, "too_many_attempts", "Too many wrong codes. Please request a new code.");
    }

    const matches = timingSafeEqualStrings(await hashCode(env, email, purpose, code), row.code_hash);
    if (!matches) throw invalid();

    // Burn the code. If another request used it first, changes is 0 (replay protection).
    const burned = await dbRun(
        env,
        "UPDATE email_verifications SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL",
        [nowIso(), row.id]
    );
    if (burned.changes !== 1) throw invalid();

    return true;
}
