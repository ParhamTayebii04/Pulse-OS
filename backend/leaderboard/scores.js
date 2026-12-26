/* =========================================================
   SAVING A GAME RESULT
   One game session = one result (a database UNIQUE rule), so a result
   can never be sent twice.
========================================================= */

import { dbBatch, dbFirst, dbRun, nowIso, stmt } from "../db.js";
import { ApiError } from "../utils/http.js";
import { rewardScore } from "../coins/coins.js";
import { getUserGameRank } from "./ranking.js";

/*
   Closes the session and stores the result.
   status: "accepted" (counts) | "flagged" (kept for review) | "rejected" (kept as a record)
*/
export async function finalizeSession(env, { user, game, session, score, durationMs, status, reason }) {
    const now = nowIso();

    // Only the request that closes the session continues (replay protection)
    const closed = await dbRun(
        env,
        "UPDATE game_sessions SET status = 'finished', ended_at = ? WHERE id = ? AND status = 'started'",
        [now, session.id]
    );
    if (closed.changes !== 1) {
        throw new ApiError(409, "session_already_used", "This game session was already finished.");
    }

    const statements = [
        stmt(
            env,
            `INSERT INTO score_submissions
                 (user_id, game_id, game_session_id, score, duration_ms, validation_status, reason, submitted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [user.id, game.id, session.id, score, durationMs, status, reason, now]
        )
    ];

    const previous = await dbFirst(
        env,
        "SELECT best_score FROM player_game_stats WHERE user_id = ? AND game_id = ?",
        [user.id, game.id]
    );
    const isScoring = status === "accepted" && score > 0;

    if (isScoring) {
        // The best score is only ever replaced by a HIGHER one. A tie keeps the older time.
        statements.push(stmt(
            env,
            `INSERT INTO player_game_stats (user_id, game_id, best_score, best_score_at, total_plays, updated_at)
             VALUES (?, ?, ?, ?, 1, ?)
             ON CONFLICT (user_id, game_id) DO UPDATE SET
                 total_plays   = total_plays + 1,
                 best_score    = CASE WHEN excluded.best_score > best_score THEN excluded.best_score ELSE best_score END,
                 best_score_at = CASE WHEN excluded.best_score > best_score THEN excluded.best_score_at ELSE best_score_at END,
                 updated_at    = excluded.updated_at`,
            [user.id, game.id, score, now, now]
        ));
    }

    if (status === "accepted") {
        // The global table must be rebuilt (it happens later, at most every few minutes)
        statements.push(stmt(env, "UPDATE seasons SET stats_dirty = 1 WHERE status = 'active'"));
    }

    // Read BEFORE saving, to know whether this score breaks a record
    const top = await dbFirst(env, "SELECT MAX(best_score) AS top FROM player_game_stats WHERE game_id = ?", [game.id]);

    await dbBatch(env, statements);

    const result = {
        status,
        accepted: status === "accepted",
        score,
        durationMs,
        isPersonalBest: isScoring && (!previous || score > previous.best_score)
    };

    if (isScoring) {
        const rank = await getUserGameRank(env, game.id, user.id);
        result.rank = rank ? rank.rank : null;
        result.bestScore = rank ? rank.bestScore : score;
        try {
            result.coins = await rewardScore(env, {
                userId: user.id, slug: game.slug, score,
                previousBest: previous ? previous.best_score : null,
                previousTop: top ? top.top : null
            });
        } catch (error) {
            console.error("Coin reward failed:", error);   // the score itself is already saved
        }
    }

    return result;
}
