/* =========================================================
   PASSWORD RESET
   1. POST /auth/forgot-password -> emails a code (always answers the same)
   2. POST /auth/reset-password  -> code + new password, every session is closed
========================================================= */

import { CONFIG } from "../config.js";
import { dbFirst, dbRun, nowIso } from "../db.js";
import { hit, makeKey } from "../security/rate-limit.js";
import { requireTurnstile } from "../security/turnstile.js";
import { validateCode, validateEmail, validatePassword } from "../security/validation.js";
import { ApiError, jsonResponse, readJsonBody } from "../utils/http.js";
import { hashPassword } from "../utils/crypto.js";
import { getPasswordIterations } from "./register.js";
import { revokeAllSessions } from "./sessions.js";
import { consumeCode, getResendWaitSeconds, issueAndSendCode } from "./verification.js";

async function enforceLimit(env, key, rule) {
    const result = await hit(env, key, rule);
    if (!result.allowed) {
        throw new ApiError(429, "rate_limited", "Too many requests. Please wait and try again.", {
            retryAfterSeconds: result.retryAfterSeconds
        });
    }
}

export async function forgotPassword(ctx) {
    const { env, ip } = ctx;
    const body = await readJsonBody(ctx.request);

    const email = validateEmail(body.email);

    await enforceLimit(env, `forgot:ip:${ip}`, CONFIG.rateLimits.forgotPerIp);
    await enforceLimit(env, await makeKey("forgot:email", email), CONFIG.rateLimits.forgotPerEmail);
    await requireTurnstile(env, body.turnstileToken, ip);

    // Same answer whether the email exists or not
    const answer = { status: "sent_if_registered", resendAfterSeconds: CONFIG.verification.resendCooldownSeconds };

    const user = await dbFirst(env, "SELECT username, status FROM users WHERE email = ?", [email]);
    if (!user || user.status !== "active") return jsonResponse(answer);

    if ((await getResendWaitSeconds(env, email, "reset")) > 0) return jsonResponse(answer);

    await issueAndSendCode(env, { email, purpose: "reset", username: user.username });
    return jsonResponse(answer);
}

export async function resetPassword(ctx) {
    const { env, ip } = ctx;
    const body = await readJsonBody(ctx.request);

    const email = validateEmail(body.email);
    const code = validateCode(body.code);

    await enforceLimit(env, `reset:ip:${ip}`, CONFIG.rateLimits.resetPerIp);

    const user = await dbFirst(env, "SELECT id, username, status FROM users WHERE email = ?", [email]);
    if (!user || user.status !== "active") {
        throw new ApiError(400, "invalid_code", "The code is wrong or expired.");
    }

    const newPassword = validatePassword(body.newPassword, { username: user.username, email });

    await consumeCode(env, { email, purpose: "reset", code });

    await dbRun(env, "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", [
        await hashPassword(newPassword, getPasswordIterations(env)),
        nowIso(),
        user.id
    ]);

    // Anyone who was logged in with the old password is logged out
    await revokeAllSessions(env, user.id);

    return jsonResponse({ passwordChanged: true });
}
