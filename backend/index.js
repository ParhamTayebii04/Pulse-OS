/* =========================================================
   PULSE BACKEND - WORKER ENTRY
   One Worker serves two things:
   - /api/v1/*  -> the REST API (this folder)
   - everything else -> the static website (HTML, CSS, JS) via the ASSETS binding
========================================================= */

import { CONFIG } from "./config.js";
import { runCleanup } from "./cleanup.js";
import { matchRoute, route } from "./router.js";
import { ApiError, errorResponse, getClientIp } from "./utils/http.js";

import { getSession, login, logout } from "./auth/login.js";
import { forgotPassword, resetPassword } from "./auth/password-reset.js";
import { register, resendCode, verifyEmail } from "./auth/register.js";
import { changePassword, getMe, getMyStats, getUserRank, updateMe } from "./users/users.js";
import { getGame, listGames } from "./games/games.js";
import { gameAction, startGame, submitScore } from "./games/game-sessions.js";
import { getLauncher, getWallet } from "./coins/coins.js";
import { gameLeaderboard, globalLeaderboard, periodLeaderboard } from "./leaderboard/leaderboard-api.js";
import { listUsers, saveGame, startNewSeason, updateUserByAdmin } from "./admin/admin.js";

/* =========================================================
   ROUTES
========================================================= */

// Authentication
route("POST", "/auth/register", register);
route("POST", "/auth/verify-email", verifyEmail);
route("POST", "/auth/resend-code", resendCode);
route("POST", "/auth/login", login);
route("POST", "/auth/logout", logout);
route("POST", "/auth/forgot-password", forgotPassword);
route("POST", "/auth/reset-password", resetPassword);
route("GET", "/auth/session", getSession);

// Users
route("GET", "/users/me", getMe);
route("PATCH", "/users/me", updateMe);
route("POST", "/users/me/password", changePassword);
route("GET", "/users/me/stats", getMyStats);
route("GET", "/users/:username/rank", getUserRank);

// Games
route("GET", "/games", listGames);
route("GET", "/games/:slug", getGame);
route("POST", "/games/:slug/start", startGame);
route("POST", "/games/:slug/action", gameAction);
route("POST", "/games/:slug/submit-score", submitScore);

// Leaderboards
route("GET", "/games/:slug/leaderboard", gameLeaderboard);
route("GET", "/leaderboard/global", globalLeaderboard);

// Wallet and period leaderboards
route("GET", "/wallet", getWallet);
route("GET", "/launcher", getLauncher);
route("GET", "/games/:slug/leaderboard/:period", periodLeaderboard);

// Admin
route("GET", "/admin/users", listUsers);
route("POST", "/admin/games", saveGame);
route("PATCH", "/admin/games/:slug", saveGame);
route("POST", "/admin/seasons", startNewSeason);
route("PATCH", "/admin/users/:username", updateUserByAdmin);

/* =========================================================
   CSRF PROTECTION
   Cookies are SameSite=Lax, and every request that changes data must also
   come from our own site (the browser sets the Origin header itself).
========================================================= */

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function assertSameOrigin(request, url) {
    if (SAFE_METHODS.has(request.method)) return;

    const origin = request.headers.get("Origin");
    const fetchSite = request.headers.get("Sec-Fetch-Site");

    if (origin && origin !== url.origin) {
        throw new ApiError(403, "forbidden_origin", "Cross-site requests are not allowed.");
    }

    if (!origin && fetchSite && !["same-origin", "none"].includes(fetchSite)) {
        throw new ApiError(403, "forbidden_origin", "Cross-site requests are not allowed.");
    }
}

/* =========================================================
   API HANDLER
========================================================= */

async function handleApi(request, env, exec) {
    const url = new URL(request.url);

    try {
        if (!url.pathname.startsWith(`${CONFIG.apiPrefix}/`)) {
            throw new ApiError(404, "not_found", "Unknown API version.");
        }

        const path = url.pathname.slice(CONFIG.apiPrefix.length).replace(/\/+$/, "") || "/";

        assertSameOrigin(request, url);

        const method = request.method === "HEAD" ? "GET" : request.method;
        const matched = matchRoute(method, path);

        if (!matched) throw new ApiError(404, "not_found", "Endpoint not found.");
        if (matched.allowedMethods) {
            throw new ApiError(405, "method_not_allowed", "Method not allowed.");
        }

        const ctx = {
            env,
            exec,
            request,
            url,
            ip: getClientIp(request),
            params: matched.params,
            searchParams: url.searchParams,
            auth: undefined
        };

        return await matched.handler(ctx);
    } catch (error) {
        if (error instanceof ApiError) return errorResponse(error);

        // Unexpected problem: details go to the log, never to the user
        console.error("API error:", error && error.stack ? error.stack : error);
        return errorResponse(new ApiError(500, "internal_error", "Something went wrong. Please try again."));
    }
}

/* =========================================================
   WORKER
========================================================= */

export default {
    async fetch(request, env, exec) {
        const url = new URL(request.url);

        if (url.pathname.startsWith("/api/")) return handleApi(request, env, exec);

        // The website itself
        if (env.ASSETS) return env.ASSETS.fetch(request);
        return new Response("Not found", { status: 404 });
    },

    // Cron Trigger (see wrangler.jsonc)
    async scheduled(event, env, exec) {
        exec.waitUntil(runCleanup(env));
    }
};
