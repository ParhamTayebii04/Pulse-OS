/* =========================================================
   GAME SESSIONS
   start  : the server opens a session and returns a secret, short-lived id
   action : (server-authoritative games) one move, e.g. a guess
   submit : (client-reported games) the final score, checked by the rules
========================================================= */

import { CONFIG } from "../config.js";
import { addSeconds, dbFirst, dbRun, nowIso } from "../db.js";
import { requireUser } from "../auth/sessions.js";
import { finalizeSession } from "../leaderboard/scores.js";
import { hit } from "../security/rate-limit.js";
import { ApiError, jsonResponse, readJsonBody } from "../utils/http.js";
import { randomToken, sha256Hex } from "../utils/crypto.js";
import { loadRankedGame } from "./games.js";

async function enforceLimit(env, key, rule) {
    const result = await hit(env, key, rule);
    if (!result.allowed) {
        throw new ApiError(429, "rate_limited", "Too many requests. Please wait and try again.", {
            retryAfterSeconds: result.retryAfterSeconds
        });
    }
}

/* Finds the open session of THIS user for THIS game. Anything else looks like "not found". */
async function loadOpenSession(env, token, user, game, rules) {
    if (typeof token !== "string" || token.length < 10 || token.length > 100) {
        throw new ApiError(400, "validation_failed", "A valid session id is required.", { field: "sessionId" });
    }

    const session = await dbFirst(
        env,
        `SELECT * FROM game_sessions
         WHERE session_token_hash = ? AND user_id = ? AND game_id = ?`,
        [await sha256Hex(token), user.id, game.id]
    );
    if (!session) throw new ApiError(404, "session_not_found", "Game session not found.");

    if (session.status !== "started") {
        throw new ApiError(409, "session_already_used", "This game session was already finished.");
    }

    const expiresAt = addSeconds(session.started_at, rules.maxSessionSeconds);
    if (nowIso() > expiresAt) {
        await dbRun(env, "UPDATE game_sessions SET status = 'expired', ended_at = ? WHERE id = ? AND status = 'started'", [nowIso(), session.id]);
        throw new ApiError(410, "session_expired", "This game session expired. Please start a new game.");
    }

    return session;
}

function serverDuration(session) {
    return Math.max(0, Date.now() - new Date(session.started_at).getTime());
}

/* POST /games/:slug/start */
export async function startGame(ctx) {
    const { env } = ctx;
    const { user } = await requireUser(ctx);
    const { game, rules, validator } = await loadRankedGame(env, ctx.params.slug);

    await enforceLimit(env, `gamestart:${user.id}`, CONFIG.rateLimits.gameStartPerUser);

    const startedAt = nowIso();

    // An unfinished older session of this game is closed, so only one stays open
    await dbRun(
        env,
        `UPDATE game_sessions SET status = 'abandoned', ended_at = ?
         WHERE user_id = ? AND game_id = ? AND status = 'started'`,
        [startedAt, user.id, game.id]
    );

    const token = randomToken(24);

    await dbRun(
        env,
        `INSERT INTO game_sessions (user_id, game_id, session_token_hash, started_at, status, state_json)
         VALUES (?, ?, ?, ?, 'started', ?)`,
        [user.id, game.id, await sha256Hex(token), startedAt, JSON.stringify(validator.initialState(rules))]
    );

    return jsonResponse({
        sessionId: token,
        startedAt,
        expiresAt: addSeconds(startedAt, rules.maxSessionSeconds),
        rules: validator.publicRules(rules)
    }, { status: 201 });
}

/* POST /games/:slug/action  (server-authoritative games only) */
export async function gameAction(ctx) {
    const { env } = ctx;
    const { user } = await requireUser(ctx);
    const { game, rules, validator } = await loadRankedGame(env, ctx.params.slug);

    if (!validator.serverAuthoritative) {
        throw new ApiError(400, "not_supported", "This game reports its score with submit-score.");
    }

    const body = await readJsonBody(ctx.request);
    const session = await loadOpenSession(env, body.sessionId, user, game, rules);

    const outcome = validator.handleAction(rules, JSON.parse(session.state_json), body, {
        serverDurationMs: serverDuration(session)
    });

    if (!outcome.finished) {
        // Save the new state only if nobody changed it meanwhile (blocks parallel guesses)
        const saved = await dbRun(
            env,
            "UPDATE game_sessions SET state_json = ? WHERE id = ? AND status = 'started' AND state_json = ?",
            [JSON.stringify(outcome.state), session.id, session.state_json]
        );
        if (saved.changes !== 1) {
            throw new ApiError(409, "concurrent_request", "Please send one move at a time.");
        }

        return jsonResponse({ finished: false, result: outcome.result, attemptsLeft: outcome.attemptsLeft });
    }

    const saved = await finalizeSession(env, {
        user, game, session,
        score: outcome.score,
        durationMs: outcome.durationMs,
        status: "accepted",
        reason: null
    });

    return jsonResponse({
        finished: true,
        result: outcome.result,
        attemptsLeft: outcome.attemptsLeft,
        ...(outcome.secret !== undefined ? { secret: outcome.secret } : {}),
        ...saved
    });
}

/* POST /games/:slug/submit-score  (client-reported games) */
export async function submitScore(ctx) {
    const { env } = ctx;
    const { user } = await requireUser(ctx);
    const { game, rules, validator } = await loadRankedGame(env, ctx.params.slug);

    if (validator.serverAuthoritative) {
        throw new ApiError(400, "not_supported", "This game is scored by the server. Use the action endpoint.");
    }

    await enforceLimit(env, `score:${user.id}`, CONFIG.rateLimits.scorePerUser);

    const body = await readJsonBody(ctx.request);
    const session = await loadOpenSession(env, body.sessionId, user, game, rules);

    const verdict = validator.validateSubmission(rules, {
        score: body.score,
        clientDurationMs: body.durationMs,
        serverDurationMs: serverDuration(session)
    });

    // Rejected results are stored too (an audit trail), but never counted
    const saved = await finalizeSession(env, {
        user, game, session,
        score: Number.isInteger(body.score) ? Math.max(0, Math.min(body.score, 2_000_000_000)) : 0,
        durationMs: verdict.durationMs,
        status: verdict.status,
        reason: verdict.reason
    });

    if (verdict.status === "rejected") {
        throw new ApiError(422, "score_rejected", "This score was rejected.", { reason: verdict.reason });
    }

    return jsonResponse(saved);
}
