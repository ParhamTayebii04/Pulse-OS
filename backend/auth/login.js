/* =========================================================
   LOGIN / LOGOUT / SESSION INFO
========================================================= */

import { CONFIG } from "../config.js";
import { dbFirst, dbRun, nowIso } from "../db.js";
import { hit, isBlocked, makeKey, resetKey } from "../security/rate-limit.js";
import { ApiError, jsonResponse, readJsonBody } from "../utils/http.js";
import { hashPassword, passwordNeedsRehash, verifyPassword } from "../utils/crypto.js";
import { getPasswordIterations } from "./register.js";
import {
    authenticate,
    buildClearedSessionCookie,
    buildSessionCookie,
    createSession,
    revokeSession,
    serializeUser
} from "./sessions.js";

/*
   A real hash that belongs to nobody. Checking a password against it takes
   the same time as a real check, so response time does not reveal whether
   a username exists.
*/
let dummyHashPromise = null;
function getDummyHash(env) {
    if (!dummyHashPromise) dummyHashPromise = hashPassword("not-a-real-password-0", getPasswordIterations(env));
    return dummyHashPromise;
}

const INVALID_LOGIN = () => new ApiError(401, "invalid_credentials", "Username/email or password is wrong.");

export async function login(ctx) {
    const { env, ip, url } = ctx;
    const body = await readJsonBody(ctx.request);

    if (typeof body.identifier !== "string" || typeof body.password !== "string"
        || body.identifier.length > 254 || body.password.length > CONFIG.password.maxLength) {
        throw INVALID_LOGIN();
    }

    const identifier = body.identifier.trim().toLowerCase();

    // Too many recent failures from this IP or for this account? Stop before doing any work.
    const ipKey = `login:ip:${ip}`;
    const idKey = await makeKey("login:id", identifier);

    for (const [key, rule] of [[ipKey, CONFIG.rateLimits.loginFailPerIp], [idKey, CONFIG.rateLimits.loginFailPerIdentifier]]) {
        const state = await isBlocked(env, key, rule);
        if (state.blocked) {
            throw new ApiError(429, "rate_limited", "Too many failed attempts. Please wait and try again.", {
                retryAfterSeconds: state.retryAfterSeconds
            });
        }
    }

    const user = await dbFirst(
        env,
        "SELECT * FROM users WHERE email = ? OR username = ? LIMIT 1",
        [identifier, body.identifier.trim()]
    );

    const passwordOk = await verifyPassword(body.password, user ? user.password_hash : await getDummyHash(env));

    if (!user || !passwordOk) {
        await hit(env, ipKey, CONFIG.rateLimits.loginFailPerIp);
        await hit(env, idKey, CONFIG.rateLimits.loginFailPerIdentifier);
        throw INVALID_LOGIN();
    }

    // The password is right. Only now it is safe to tell the real state of the account.
    if (user.status === "pending") {
        throw new ApiError(403, "email_not_verified", "Please verify your email first.", { email: user.email });
    }
    if (user.status === "suspended") {
        throw new ApiError(403, "account_suspended", "This account is suspended.");
    }

    await resetKey(env, idKey);

    // Quietly upgrade old hashes (for example after raising the iteration count)
    const wantedIterations = getPasswordIterations(env);
    if (passwordNeedsRehash(user.password_hash, wantedIterations)) {
        await dbRun(env, "UPDATE users SET password_hash = ? WHERE id = ?", [
            await hashPassword(body.password, wantedIterations),
            user.id
        ]);
    }

    const now = nowIso();
    await dbRun(env, "UPDATE users SET last_activity_at = ? WHERE id = ?", [now, user.id]);

    const token = await createSession(env, user.id);

    return jsonResponse(
        { user: serializeUser(user) },
        { headers: { "Set-Cookie": buildSessionCookie(url, token) } }
    );
}

export async function logout(ctx) {
    const auth = await authenticate(ctx);
    if (auth) await revokeSession(ctx.env, auth.sessionId);

    return jsonResponse(
        { loggedOut: true },
        { headers: { "Set-Cookie": buildClearedSessionCookie(ctx.url) } }
    );
}

/* Never a 401: the frontend just asks "am I logged in?" */
export async function getSession(ctx) {
    const auth = await authenticate(ctx);
    return jsonResponse(auth ? { authenticated: true, user: serializeUser(auth.user) } : { authenticated: false });
}
