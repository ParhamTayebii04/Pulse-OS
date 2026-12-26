import test from "node:test";
import assert from "node:assert/strict";

import { createTestApp } from "./helpers.js";

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/* Fast snake rules for tests: 1 tick = 100 ms, no minimum duration */
function useFastSnakeRules(app) {
    const rules = { type: "snake", tickMs: 100, pointsPerFood: 10, maxScore: 8990, minDurationMs: 0, flagFoodPerTick: 0.34, maxSessionSeconds: 1800 };
    app.db.prepare("UPDATE games SET rules_json = ? WHERE slug = 'snake'").run(JSON.stringify(rules));
}

async function startSnake(app, user) {
    const started = await app.call("POST", "/games/snake/start", { cookie: user.cookie, body: {} });
    assert.equal(started.status, 201);
    return started.json.data.sessionId;
}

test("games: list and details are public, validation rules stay private", async () => {
    const app = createTestApp();

    const list = await app.call("GET", "/games");
    assert.equal(list.status, 200);
    assert.deepEqual(list.json.data.games.map(game => game.slug), ["snake", "cyber-guess", "tic-tac-toe", "neon-dash", "pulse-tap", "core-surge"]);

    const snake = list.json.data.games[0];
    assert.equal(snake.rankingEnabled, true);
    assert.equal(snake.rules.tickMs, undefined, "anti-cheat numbers are not exposed");

    assert.equal((await app.call("GET", "/games/snake")).status, 200);
    assert.equal((await app.call("GET", "/games/does-not-exist")).status, 404);
    assert.equal((await app.call("GET", "/games/BAD SLUG!")).status, 400);
});

test("games: a game without ranking cannot start a ranked session", async () => {
    const app = createTestApp();
    const user = await app.createUser("Neo");

    const result = await app.call("POST", "/games/tic-tac-toe/start", { cookie: user.cookie, body: {} });
    assert.equal(result.status, 400);
    assert.equal(result.json.error.code, "ranking_disabled");
});

test("snake: an honest score is accepted and ranked", async () => {
    const app = createTestApp();
    useFastSnakeRules(app);
    const user = await app.createUser("Neo");

    const sessionId = await startSnake(app, user);
    await sleep(350); // 3 ticks -> at most 3 foods, 1 food is normal

    const result = await app.call("POST", "/games/snake/submit-score", {
        cookie: user.cookie, body: { sessionId, score: 10, durationMs: 340 }
    });

    assert.equal(result.status, 200);
    assert.equal(result.json.data.status, "accepted");
    assert.equal(result.json.data.isPersonalBest, true);
    assert.equal(result.json.data.rank, 1);

    const stats = app.db.prepare("SELECT best_score, total_plays FROM player_game_stats").get();
    assert.deepEqual({ ...stats }, { best_score: 10, total_plays: 1 });
});

test("snake: an impossible score is rejected, stored as a record, never ranked", async () => {
    const app = createTestApp();
    useFastSnakeRules(app);
    const user = await app.createUser("Neo");

    const sessionId = await startSnake(app, user);
    await sleep(250);

    const result = await app.call("POST", "/games/snake/submit-score", {
        cookie: user.cookie, body: { sessionId, score: 5000, durationMs: 250 }
    });

    assert.equal(result.status, 422);
    assert.equal(result.json.error.code, "score_rejected");

    const record = app.db.prepare("SELECT validation_status, reason FROM score_submissions").get();
    assert.equal(record.validation_status, "rejected");
    assert.equal(app.db.prepare("SELECT COUNT(*) AS c FROM player_game_stats").get().c, 0);
});

test("snake: a suspiciously fast score is flagged and does not count", async () => {
    const app = createTestApp();
    useFastSnakeRules(app);
    const user = await app.createUser("Neo");

    const sessionId = await startSnake(app, user);
    await sleep(450); // 4 ticks: 4 foods is possible on paper (rate 1.0) but not human

    const result = await app.call("POST", "/games/snake/submit-score", {
        cookie: user.cookie, body: { sessionId, score: 40, durationMs: 440 }
    });

    assert.equal(result.status, 200);
    assert.equal(result.json.data.status, "flagged");
    assert.equal(result.json.data.accepted, false);
    assert.equal(app.db.prepare("SELECT COUNT(*) AS c FROM player_game_stats").get().c, 0);
});

test("snake: a session works once (replay), only for its owner, and it can expire", async () => {
    const app = createTestApp();
    useFastSnakeRules(app);
    const neo = await app.createUser("Neo");
    const trinity = await app.createUser("Trinity");

    const sessionId = await startSnake(app, neo);
    await sleep(250);

    // Someone else cannot use Neo's session
    const stolen = await app.call("POST", "/games/snake/submit-score", { cookie: trinity.cookie, body: { sessionId, score: 10, durationMs: 200 } });
    assert.equal(stolen.status, 404);

    const first = await app.call("POST", "/games/snake/submit-score", { cookie: neo.cookie, body: { sessionId, score: 10, durationMs: 200 } });
    assert.equal(first.status, 200);

    const replay = await app.call("POST", "/games/snake/submit-score", { cookie: neo.cookie, body: { sessionId, score: 10, durationMs: 200 } });
    assert.equal(replay.status, 409);
    assert.equal(replay.json.error.code, "session_already_used");
    assert.equal(app.db.prepare("SELECT COUNT(*) AS c FROM score_submissions").get().c, 1);

    // An old session is expired
    const oldId = await startSnake(app, neo);
    app.db.prepare("UPDATE game_sessions SET started_at = ? WHERE status = 'started'").run(new Date(Date.now() - 3 * 3600 * 1000).toISOString());
    const expired = await app.call("POST", "/games/snake/submit-score", { cookie: neo.cookie, body: { sessionId: oldId, score: 10, durationMs: 200 } });
    assert.equal(expired.status, 410);
});

test("snake: starting a new game closes the old unfinished one; fake ids are refused", async () => {
    const app = createTestApp();
    useFastSnakeRules(app);
    const user = await app.createUser("Neo");

    const first = await startSnake(app, user);
    await startSnake(app, user);

    const abandoned = await app.call("POST", "/games/snake/submit-score", { cookie: user.cookie, body: { sessionId: first, score: 0, durationMs: 0 } });
    assert.equal(abandoned.status, 409);

    const fake = await app.call("POST", "/games/snake/submit-score", { cookie: user.cookie, body: { sessionId: "x".repeat(32), score: 10, durationMs: 100 } });
    assert.equal(fake.status, 404);

    const missing = await app.call("POST", "/games/snake/submit-score", { cookie: user.cookie, body: { score: 10 } });
    assert.equal(missing.status, 400);
});

test("score: a better score replaces the best, a worse one keeps it", async () => {
    const app = createTestApp();
    useFastSnakeRules(app);
    app.db.prepare("UPDATE games SET rules_json = replace(rules_json, '\"flagFoodPerTick\":0.34', '\"flagFoodPerTick\":1')").run();
    const user = await app.createUser("Neo");

    const play = async score => {
        const sessionId = await startSnake(app, user);
        await sleep(600);
        return app.call("POST", "/games/snake/submit-score", { cookie: user.cookie, body: { sessionId, score, durationMs: 590 } });
    };

    assert.equal((await play(30)).json.data.isPersonalBest, true);
    assert.equal((await play(10)).json.data.isPersonalBest, false);
    assert.equal((await play(50)).json.data.isPersonalBest, true);

    const stats = app.db.prepare("SELECT best_score, total_plays FROM player_game_stats").get();
    assert.deepEqual({ ...stats }, { best_score: 50, total_plays: 3 });
});

/* ---------- Cyber Guess: the secret never leaves the server ---------- */

async function startGuess(app, user) {
    const started = await app.call("POST", "/games/cyber-guess/start", { cookie: user.cookie, body: {} });
    assert.equal(started.status, 201);
    assert.deepEqual(started.json.data.rules, { type: "guess", min: 1, max: 50, maxAttempts: 5 });
    assert.ok(!JSON.stringify(started.json).includes("secret"));
    return started.json.data.sessionId;
}

const readSecret = app => JSON.parse(app.db.prepare("SELECT state_json FROM game_sessions ORDER BY id DESC").get().state_json).secret;

test("guess: winning on the first try is scored by the server", async () => {
    const app = createTestApp();
    const user = await app.createUser("Neo");
    const sessionId = await startGuess(app, user);

    const win = await app.call("POST", "/games/cyber-guess/action", { cookie: user.cookie, body: { sessionId, guess: readSecret(app) } });

    assert.equal(win.status, 200);
    assert.equal(win.json.data.finished, true);
    assert.equal(win.json.data.result, "correct");
    // 5 points-groups of 100 (4 attempts left + 1) plus a speed bonus of up to 60
    assert.ok(win.json.data.score >= 500 && win.json.data.score <= 560, `score was ${win.json.data.score}`);
    assert.equal(win.json.data.rank, 1);
});

test("guess: hints, bad input, and losing after 5 wrong guesses reveals the secret", async () => {
    const app = createTestApp();
    const user = await app.createUser("Neo");
    const sessionId = await startGuess(app, user);
    const secret = readSecret(app);

    const bad = await app.call("POST", "/games/cyber-guess/action", { cookie: user.cookie, body: { sessionId, guess: 99 } });
    assert.equal(bad.status, 400);
    const text = await app.call("POST", "/games/cyber-guess/action", { cookie: user.cookie, body: { sessionId, guess: "abc" } });
    assert.equal(text.status, 400);

    const wrong = secret === 1 ? 2 : 1;
    let last;
    for (let i = 0; i < 5; i++) {
        last = await app.call("POST", "/games/cyber-guess/action", { cookie: user.cookie, body: { sessionId, guess: wrong } });
        if (i < 4) {
            assert.equal(last.json.data.finished, false);
            assert.equal(last.json.data.attemptsLeft, 4 - i);
            assert.equal(last.json.data.result, wrong < secret ? "higher" : "lower");
            assert.equal(last.json.data.secret, undefined, "the secret stays hidden while the game runs");
        }
    }

    assert.equal(last.json.data.finished, true);
    assert.equal(last.json.data.result, "failed");
    assert.equal(last.json.data.secret, secret);
    assert.equal(last.json.data.score, 0);

    // Finished: no more guesses, and a score of 0 never reaches the leaderboard
    assert.equal((await app.call("POST", "/games/cyber-guess/action", { cookie: user.cookie, body: { sessionId, guess: secret } })).status, 409);
    assert.equal(app.db.prepare("SELECT COUNT(*) AS c FROM player_game_stats").get().c, 0);
});

test("guess: the client cannot send its own score; snake cannot use the action endpoint", async () => {
    const app = createTestApp();
    const user = await app.createUser("Neo");
    const sessionId = await startGuess(app, user);

    const forged = await app.call("POST", "/games/cyber-guess/submit-score", { cookie: user.cookie, body: { sessionId, score: 999999 } });
    assert.equal(forged.status, 400);
    assert.equal(forged.json.error.code, "not_supported");

    const wrongGame = await app.call("POST", "/games/snake/action", { cookie: user.cookie, body: { sessionId, guess: 5 } });
    assert.equal(wrongGame.status, 400);
});

/* ---------- admin: a new game needs no schema change ---------- */

test("admin: a new game is only a new row with rules", async () => {
    const app = createTestApp();
    const admin = await app.createUser("Boss");
    app.makeAdmin("Boss");

    const unknownType = await app.call("POST", "/admin/games", {
        cookie: admin.cookie,
        body: { slug: "pong", title: "Pong", gameUrl: "app:game-pong", rankingEnabled: true, rules: { type: "made-up" } }
    });
    assert.equal(unknownType.status, 400);

    const created = await app.call("POST", "/admin/games", {
        cookie: admin.cookie,
        body: {
            slug: "snake-hard", title: "Snake Hard", description: "Faster snake", gameUrl: "app:game-snake-hard", rankingEnabled: true,
            rules: { type: "snake", tickMs: 60, pointsPerFood: 10, maxScore: 8990, minDurationMs: 1500, flagFoodPerTick: 0.34, maxSessionSeconds: 1800 }
        }
    });
    assert.equal(created.status, 201);

    const duplicate = await app.call("POST", "/admin/games", {
        cookie: admin.cookie,
        body: { slug: "snake-hard", title: "Again", gameUrl: "app:x", rules: { type: "none" } }
    });
    assert.equal(duplicate.status, 409);

    // It is playable right away
    const started = await app.call("POST", "/games/snake-hard/start", { cookie: admin.cookie, body: {} });
    assert.equal(started.status, 201);

    // ...and can be switched off
    const off = await app.call("PATCH", "/admin/games/snake-hard", { cookie: admin.cookie, body: { status: "inactive" } });
    assert.equal(off.status, 200);
    assert.equal((await app.call("GET", "/games/snake-hard")).status, 404);
});
