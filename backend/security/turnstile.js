/* =========================================================
   CLOUDFLARE TURNSTILE (server-side check)
   The browser widget gives a token; only this server-side check proves it.
========================================================= */

import { ApiError } from "../utils/http.js";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/* Returns true only when Cloudflare confirms the token. Fails closed. */
export async function verifyTurnstile(env, token, ip) {
    if (!env.TURNSTILE_SECRET) {
        throw new ApiError(500, "server_misconfigured", "The server is not configured correctly.");
    }

    if (typeof token !== "string" || token.length === 0 || token.length > 2048) return false;

    const form = new FormData();
    form.append("secret", env.TURNSTILE_SECRET);
    form.append("response", token);
    if (ip && ip !== "unknown") form.append("remoteip", ip);

    try {
        const response = await fetch(SITEVERIFY_URL, { method: "POST", body: form });
        const result = await response.json();

        if (result.success !== true) return false;

        // Optional extra protection: the token must have been created on our own site
        if (env.TURNSTILE_HOSTNAME && result.hostname !== env.TURNSTILE_HOSTNAME) return false;
        return true;
    } catch (err) {
        return false;
    }
}

/* Throws a 400 if the check fails (used by registration, resend and forgot-password) */
export async function requireTurnstile(env, token, ip) {
    const passed = await verifyTurnstile(env, token, ip);
    if (!passed) {
        throw new ApiError(400, "captcha_failed", "Human verification failed. Please try again.");
    }
}
