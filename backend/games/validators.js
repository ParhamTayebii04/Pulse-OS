/* =========================================================
   GAME RULES (validators)
   Each game row has rules_json with a "type". The type picks the code below.
   A NEW GAME that fits an existing type needs only a new row in `games`.
   A new kind of game adds one more entry here.

   Two kinds exist:
   - client-reported (snake): the browser says "I scored X". The server cannot
     replay the game, so it checks what is IMPOSSIBLE and what is SUSPICIOUS.
   - server-authoritative (guess): the secret and the scoring live on the
     server, so the result cannot be faked.

   Honest limit: any game that runs in the browser can be cheated by someone
   skilled enough. These checks stop casual cheating, not a determined bot.
========================================================= */

import { ApiError } from "../utils/http.js";
import { randomInt } from "../utils/crypto.js";

/* =========================================================
   SNAKE (client-reported score)
   Every food gives `pointsPerFood`, and the snake moves one cell per tick.
   So in `ticks` ticks there can never be more than `ticks` foods.
========================================================= */

const snakeValidator = {
    serverAuthoritative: false,

    initialState() {
        return {};
    },

    publicRules(rules) {
        return { type: "snake", maxScore: rules.maxScore };
    },

    validateSubmission(rules, { score, clientDurationMs, serverDurationMs }) {
        const rejected = reason => ({ status: "rejected", score, durationMs: serverDurationMs, reason });

        if (!Number.isInteger(score) || score < 0 || score > rules.maxScore) return rejected("score_out_of_range");
        if (score % rules.pointsPerFood !== 0) return rejected("score_not_multiple_of_food_points");

        // The clock that counts is the SERVER clock (start -> submit), not the one the client reports
        if (score > 0 && serverDurationMs < rules.minDurationMs) return rejected("played_too_short");

        // The client cannot have played longer than the server saw (a small network delay is allowed)
        if (Number.isInteger(clientDurationMs) && clientDurationMs > serverDurationMs + 5000) {
            return rejected("duration_mismatch");
        }

        const foods = score / rules.pointsPerFood;
        const ticks = Math.floor(serverDurationMs / rules.tickMs);

        if (foods > ticks) return rejected("impossible_score_for_time");

        // Possible on paper, but far faster than a real player: kept for review, not ranked
        if (foods > ticks * rules.flagFoodPerTick) {
            return { status: "flagged", score, durationMs: serverDurationMs, reason: "abnormal_score_rate" };
        }

        return { status: "accepted", score, durationMs: serverDurationMs, reason: null };
    }
};

/* =========================================================
   GUESS (server-authoritative)
   The secret number never leaves the server.
   score = (attempts left + 1) * attemptPoints + speed bonus (1 point per second left of the bonus time)
========================================================= */

const guessValidator = {
    serverAuthoritative: true,

    initialState(rules) {
        return { secret: randomInt(rules.min, rules.max), attempts: 0 };
    },

    publicRules(rules) {
        return { type: "guess", min: rules.min, max: rules.max, maxAttempts: rules.maxAttempts };
    },

    /* One guess. Returns the new state and what to tell the player. */
    handleAction(rules, state, action, { serverDurationMs }) {
        const guess = action.guess;

        if (!Number.isInteger(guess) || guess < rules.min || guess > rules.max) {
            throw new ApiError(400, "validation_failed", `The guess must be a whole number from ${rules.min} to ${rules.max}.`, { field: "guess" });
        }

        const attempts = state.attempts + 1;
        const attemptsLeft = rules.maxAttempts - attempts;
        const nextState = { ...state, attempts };

        if (guess === state.secret) {
            const bonus = Math.max(0, rules.timeBonusSeconds - Math.floor(serverDurationMs / 1000));
            const score = (attemptsLeft + 1) * rules.attemptPoints + bonus;

            return { state: nextState, finished: true, result: "correct", attemptsLeft, score, durationMs: serverDurationMs };
        }

        if (attemptsLeft <= 0) {
            return {
                state: nextState, finished: true, result: "failed", attemptsLeft: 0,
                score: 0, durationMs: serverDurationMs, secret: state.secret
            };
        }

        return {
            state: nextState, finished: false, attemptsLeft,
            result: guess < state.secret ? "higher" : "lower"
        };
    }
};

// Client-reported: rejects only what is impossible for the time played
const rateValidator = {
    serverAuthoritative: false,
    initialState: () => ({}),
    publicRules: rules => ({ type: "rate", maxScore: rules.maxScore }),
    validateSubmission(rules, { score, serverDurationMs }) {
        const ok = Number.isInteger(score) && score >= 0 && score <= rules.maxScore
            && score <= (serverDurationMs / 1000 + 2) * rules.maxPerSecond;
        return { status: ok ? "accepted" : "rejected", score, durationMs: serverDurationMs, reason: ok ? null : "impossible_score" };
    }
};

const VALIDATORS = {
    rate: rateValidator,
    snake: snakeValidator,
    guess: guessValidator
};

export function getValidator(rules) {
    return VALIDATORS[rules?.type] || null;
}

export function isKnownRuleType(type) {
    return type === "none" || Object.prototype.hasOwnProperty.call(VALIDATORS, type);
}
