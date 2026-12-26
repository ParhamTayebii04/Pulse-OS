/* =========================================================
   REGISTRATION & EMAIL VERIFICATION
   1. POST /auth/register      -> creates a PENDING account and emails a code
   2. POST /auth/verify-email  -> the code activates the account and logs in
   3. POST /auth/resend-code   -> a new code (60 second cooldown)
========================================================= */

import { CONFIG } from "../config.js";
import { dbFirst, dbRun, nowIso } from "../db.js";
import { hit, makeKey } from "../security/rate-limit.js";
import { requireTurnstile } from "../security/turnstile.js";
import { maskEmail, validateCode, validateEmail, validatePassword, validateUsername } from "../security/validation.js";
import { ApiError, jsonResponse, readJsonBody } from "../utils/http.js";
import { hashPassword } from "../utils/crypto.js";
import { buildSessionCookie, createSession, serializeUser } from "./sessions.js";
import { consumeCode, getResendWaitSeconds, issueAndSendCode } from "./verification.js";

export function getPasswordIterations(env) {
    const wanted = parseInt(env.PBKDF2_ITERATIONS || "", 10);
    const iterations = Number.isInteger(wanted) && wanted > 0 ? wanted : CONFIG.password.iterations;
    return Math.min(iterations, CONFIG.password.runtimeMaxIterations);
}

async function enforceLimit(env, key, rule) {
    const result = await hit(env, key, rule);
    if (!result.allowed) {
        throw new ApiError(429, "rate_limited", "Too many requests. Please wait and try again.", {
            retryAfterSeconds: result.retryAfterSeconds
        });
    }
}

/* Accounts that never verified their email are removed, so usernames are not blocked forever */
async function removeExpiredPendingAccounts(env) {
    const cutoff = new Date(Date.now() - CONFIG.pendingAccountTtlHours * 3600 * 1000).toISOString();
    await dbRun(env, "DELETE FROM users WHERE status = 'pending' AND created_at < ?", [cutoff]);
}

export async function register(ctx) {
    const { env, ip } = ctx;
    const body = await readJsonBody(ctx.request);

    // 1) Validate the input
    const username = validateUsername(body.username);
    const email = validateEmail(body.email);
    const password = validatePassword(body.password, { username, email });

    // 2) Limits and human check (before any expensive work)
    await enforceLimit(env, `register:ip:${ip}`, CONFIG.rateLimits.registerPerIp);
    await enforceLimit(env, await makeKey("register:email", email), CONFIG.rateLimits.registerPerEmail);
    await requireTurnstile(env, body.turnstileToken, ip);

    await removeExpiredPendingAccounts(env);

    // 3) Uniqueness
    const sameEmail = await dbFirst(env, "SELECT id, status FROM users WHERE email = ?", [email]);
    if (sameEmail && sameEmail.status !== "pending") {
        throw new ApiError(409, "email_taken", "This email is already registered.", { field: "email" });
    }

    const sameUsername = await dbFirst(env, "SELECT id FROM users WHERE username = ?", [username]);
    if (sameUsername && (!sameEmail || sameUsername.id !== sameEmail.id)) {
        throw new ApiError(409, "username_taken", "This username is already taken.", { field: "username" });
    }

    // 4) Create the pending account (or refresh the pending one of the same email)
    const passwordHash = await hashPassword(password, getPasswordIterations(env));
    const now = nowIso();

    if (sameEmail) {
        await dbRun(
            env,
            "UPDATE users SET username = ?, password_hash = ?, updated_at = ? WHERE id = ? AND status = 'pending'",
            [username, passwordHash, now, sameEmail.id]
        );
    } else {
        await dbRun(
            env,
            `INSERT INTO users (username, email, password_hash, role, status, created_at, updated_at)
             VALUES (?, ?, ?, 'user', 'pending', ?, ?)`,
            [username, email, passwordHash, now, now]
        );
    }

    // 5) Email the code
    const sent = await issueAndSendCode(env, { email, purpose: "verify", username });

    return jsonResponse(
        { status: "pending_verification", email: maskEmail(email), ...sent },
        { status: 201 }
    );
}

export async function verifyEmail(ctx) {
    const { env, ip, url } = ctx;
    const body = await readJsonBody(ctx.request);

    const email = validateEmail(body.email);
    const code = validateCode(body.code);

    await enforceLimit(env, `verify:ip:${ip}`, CONFIG.rateLimits.verifyPerIp);

    const user = await dbFirst(env, "SELECT id, status FROM users WHERE email = ?", [email]);
    if (!user || user.status !== "pending") {
        // Same answer as a wrong code, so this cannot be used to find registered emails
        throw new ApiError(400, "invalid_code", "The code is wrong or expired.");
    }

    await consumeCode(env, { email, purpose: "verify", code });

    const now = nowIso();
    await dbRun(
        env,
        `UPDATE users SET status = 'active', email_verified_at = ?, updated_at = ?, last_activity_at = ?
         WHERE id = ? AND status = 'pending'`,
        [now, now, now, user.id]
    );

    const token = await createSession(env, user.id);
    const profile = await dbFirst(env, "SELECT * FROM users WHERE id = ?", [user.id]);

    return jsonResponse(
        { user: serializeUser(profile) },
        { headers: { "Set-Cookie": buildSessionCookie(url, token) } }
    );
}

export async function resendCode(ctx) {
    const { env, ip } = ctx;
    const body = await readJsonBody(ctx.request);

    const email = validateEmail(body.email);

    await enforceLimit(env, `resend:ip:${ip}`, CONFIG.rateLimits.resendPerIp);
    await enforceLimit(env, await makeKey("resend:email", email), CONFIG.rateLimits.resendPerEmail);
    await requireTurnstile(env, body.turnstileToken, ip);

    // The answer is always the same, so nobody can learn which emails exist
    const answer = { status: "sent_if_pending", resendAfterSeconds: CONFIG.verification.resendCooldownSeconds };

    const user = await dbFirst(env, "SELECT username, status FROM users WHERE email = ?", [email]);
    if (!user || user.status !== "pending") return jsonResponse(answer);

    if ((await getResendWaitSeconds(env, email, "verify")) > 0) return jsonResponse(answer);

    await issueAndSendCode(env, { email, purpose: "verify", username: user.username });
    return jsonResponse(answer);
}
