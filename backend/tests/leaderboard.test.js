import test from "node:test";
import assert from "node:assert/strict";

import { createTestApp } from "./helpers.js";

const GAME = { snake: 1, guess: 2 };

/* Writes a result straight into the database (the API paths are tested in games.test.js) */
let sessionCounter = 0;
function insertScore(app, userId, gameId, score, at) {
    const when = new Date(at).toISOString();
    const session = app.db.prepare(
        `INSERT INTO game_sessions (user_id, game_id, session_token_hash, started_at, ended_at, status)
         VALUES (?, ?, ?, ?, ?, 'finished')`
    ).run(userId, gameId, `hash-${++sessionCounter}`, when, when);

    app.db.prepare(
        `INSERT INTO score_submissions (user_id, game_id, game_session_id, score, duration_ms, validation_status, submitted_at)
         VALUES (?, ?, ?, ?, 1000, 'accepted', ?)`
    ).run(userId, gameId, session.lastInsertRowid, score, when);

    app.db.prepare(
        `INSERT INTO player_game_stats (user_id, game_id, best_score, best_score_at, total_plays, updated_at)
         VALUES (?, ?, ?, ?, 1, ?)
         ON CONFLICT (user_id, game_id) DO UPDATE SET
             best_score = MAX(best_score, excluded.best_score), updated_at = excluded.updated_at`
    ).run(userId, gameId, score, when, when);
}

async function threePlayers(app) {
    const alice = await app.createUser("Alice");
    const bob = await app.createUser("Bob");
    const carol = await app.createUser("Carol");
    return { alice, bob, carol };
}

test("game leaderboard: best score first, a tie goes to whoever reached it first", async () => {
    const app = createTestApp();
    const { alice, bob, carol } = await threePlayers(app);

    insertScore(app, alice.userId, GAME.snake, 100, "2030-01-01T10:00:00Z");
    insertScore(app, bob.userId, GAME.snake, 100, "2030-01-01T09:00:00Z"); // same score, earlier
    insertScore(app, carol.userId, GAME.snake, 50, "2030-01-01T08:00:00Z");

    const board = await app.call("GET", "/games/snake/leaderboard");
    assert.equal(board.status, 200);
    assert.deepEqual(board.json.data.items.map(item => [item.rank, item.username, item.bestScore]), [
        [1, "Bob", 100], [2, "Alice", 100], [3, "Carol", 50]
    ]);
    assert.equal(board.json.data.pagination.total, 3);
    assert.equal(board.json.data.me, null, "a visitor has no personal line");

    // A logged-in player also gets his own rank
    const mine = await app.call("GET", "/games/snake/leaderboard", { cookie: alice.cookie });
    assert.equal(mine.json.data.me.rank, 2);
    assert.equal(mine.json.data.me.bestScore, 100);
});

test("game leaderboard: pagination, hidden private data, and suspended players disappear", async () => {
    const app = createTestApp();
    const { alice, bob, carol } = await threePlayers(app);

    insertScore(app, alice.userId, GAME.snake, 300, "2030-01-01T10:00:00Z");
    insertScore(app, bob.userId, GAME.snake, 200, "2030-01-01T10:00:00Z");
    insertScore(app, carol.userId, GAME.snake, 100, "2030-01-01T10:00:00Z");

    const page2 = await app.call("GET", "/games/snake/leaderboard?page=2&limit=2");
    assert.deepEqual(page2.json.data.items.map(item => item.username), ["Carol"]);
    assert.equal(page2.json.data.items[0].rank, 3);
    assert.equal(page2.json.data.pagination.totalPages, 2);

    assert.ok(!JSON.stringify(page2.json).includes("@example.com"), "no emails on public pages");

    // A huge limit is capped; nonsense falls back to defaults
    assert.equal((await app.call("GET", "/games/snake/leaderboard?limit=9999")).json.data.pagination.limit, 100);
    assert.equal((await app.call("GET", "/games/snake/leaderboard?page=abc&limit=-5")).json.data.pagination.page, 1);

    app.db.prepare("UPDATE users SET status = 'suspended' WHERE username = 'Alice'").run();
    const after = await app.call("GET", "/games/snake/leaderboard");
    assert.deepEqual(after.json.data.items.map(item => item.username), ["Bob", "Carol"]);
    assert.equal(after.json.data.items[0].rank, 1);
});

test("game leaderboard: games without ranking have none", async () => {
    const app = createTestApp();
    assert.equal((await app.call("GET", "/games/tic-tac-toe/leaderboard")).status, 404);
    assert.equal((await app.call("GET", "/games/nope/leaderboard")).status, 404);
});

test("global leaderboard: points come from RANKS in each game, not from adding raw scores", async () => {
    const app = createTestApp();
    const { alice, bob, carol } = await threePlayers(app);

    // Snake has huge scores, Guess has small ones. Raw sums would let Snake decide everything.
    insertScore(app, bob.userId, GAME.snake, 5000, "2030-01-01T10:00:00Z");   // 1st = 100
    insertScore(app, alice.userId, GAME.snake, 4000, "2030-01-01T10:00:00Z"); // 2nd = 80
    insertScore(app, carol.userId, GAME.snake, 10, "2030-01-01T10:00:00Z");   // 3rd = 65

    insertScore(app, alice.userId, GAME.guess, 540, "2030-01-01T10:00:00Z");  // 1st = 100
    insertScore(app, carol.userId, GAME.guess, 300, "2030-01-01T10:00:00Z");  // 2nd = 80

    // The season started "now", so move its start back to include the test data
    app.db.prepare("UPDATE seasons SET starts_at = '2000-01-01T00:00:00Z'").run();

    const board = await app.call("GET", "/leaderboard/global");
    assert.equal(board.status, 200);
    assert.equal(board.json.data.season.name, "Season 1");

    // Alice 80+100 = 180, Carol 65+80 = 145, Bob 100
    assert.deepEqual(board.json.data.items.map(item => [item.rank, item.username, item.points, item.gamesPlayed]), [
        [1, "Alice", 180, 2], [2, "Carol", 145, 2], [3, "Bob", 100, 1]
    ]);

    const mine = await app.call("GET", "/leaderboard/global", { cookie: bob.cookie });
    assert.deepEqual({ ...mine.json.data.me }, { rank: 3, points: 100, gamesPlayed: 1 });
});

test("global leaderboard: the table is rebuilt after new scores, and equal points are ordered deterministically", async () => {
    const app = createTestApp();
    const { alice, bob } = await threePlayers(app);
    app.db.prepare("UPDATE seasons SET starts_at = '2000-01-01T00:00:00Z'").run();

    insertScore(app, alice.userId, GAME.snake, 100, "2030-01-01T10:00:00Z");
    insertScore(app, bob.userId, GAME.guess, 100, "2030-01-01T10:00:00Z");

    // Both have exactly 100 points and 1 game: username A-Z decides
    const first = await app.call("GET", "/leaderboard/global");
    assert.deepEqual(first.json.data.items.map(item => item.username), ["Alice", "Bob"]);

    // Bob scores in snake as well: he overtakes Alice after the next rebuild
    insertScore(app, bob.userId, GAME.snake, 200, "2030-01-02T10:00:00Z");
    app.db.prepare("UPDATE seasons SET stats_dirty = 1").run();
    app.db.prepare("UPDATE score_submissions SET validation_status = 'accepted'").run();

    const second = await app.call("GET", "/leaderboard/global");
    assert.equal(second.json.data.items[0].username, "Bob");
    assert.equal(second.json.data.items[0].points, 200);
});

test("global leaderboard: flagged and rejected results never earn points", async () => {
    const app = createTestApp();
    const { alice, bob } = await threePlayers(app);
    app.db.prepare("UPDATE seasons SET starts_at = '2000-01-01T00:00:00Z'").run();

    insertScore(app, alice.userId, GAME.snake, 100, "2030-01-01T10:00:00Z");
    insertScore(app, bob.userId, GAME.snake, 9000, "2030-01-01T10:00:00Z");
    app.db.prepare("UPDATE score_submissions SET validation_status = 'flagged' WHERE score = 9000").run();

    const board = await app.call("GET", "/leaderboard/global");
    assert.deepEqual(board.json.data.items.map(item => [item.username, item.points]), [["Alice", 100]]);
});

test("seasons: a new season closes the old one, keeps its final points and starts empty", async () => {
    const app = createTestApp();
    const { alice } = await threePlayers(app);
    const admin = await app.createUser("Boss");
    app.makeAdmin("Boss");
    app.db.prepare("UPDATE seasons SET starts_at = '2000-01-01T00:00:00Z'").run();

    // A score that happened before the new season starts
    insertScore(app, alice.userId, GAME.snake, 100, "2020-01-01T10:00:00Z");

    const created = await app.call("POST", "/admin/seasons", { cookie: admin.cookie, body: { name: "Season 2" } });
    assert.equal(created.status, 201);

    const seasons = app.db.prepare("SELECT id, name, status FROM seasons ORDER BY id").all().map(row => ({ ...row }));
    assert.deepEqual(seasons, [
        { id: 1, name: "Season 1", status: "closed" },
        { id: 2, name: "Season 2", status: "active" }
    ]);

    const old = await app.call("GET", "/leaderboard/global?season=1");
    assert.equal(old.json.data.items[0].username, "Alice");
    assert.equal(old.json.data.items[0].points, 100);

    const current = await app.call("GET", "/leaderboard/global");
    assert.equal(current.json.data.season.name, "Season 2");
    assert.equal(current.json.data.items.length, 0);

    assert.equal((await app.call("GET", "/leaderboard/global?season=999")).status, 404);
    assert.equal((await app.call("GET", "/leaderboard/global?season=abc")).status, 400);
});

test("player rank: public summary by username, no private data", async () => {
    const app = createTestApp();
    const { alice, bob } = await threePlayers(app);
    app.db.prepare("UPDATE seasons SET starts_at = '2000-01-01T00:00:00Z'").run();

    insertScore(app, alice.userId, GAME.snake, 100, "2030-01-01T10:00:00Z");
    insertScore(app, bob.userId, GAME.snake, 200, "2030-01-01T10:00:00Z");

    await app.call("GET", "/leaderboard/global"); // rebuilds the points

    const rank = await app.call("GET", "/users/alice/rank");
    assert.equal(rank.status, 200);
    assert.equal(rank.json.data.player.username, "Alice");
    assert.equal(rank.json.data.games.find(game => game.game === "snake").rank, 2);
    assert.equal(rank.json.data.global.points, 80);
    assert.ok(!JSON.stringify(rank.json).includes("@example.com"));

    assert.equal((await app.call("GET", "/users/ghost/rank")).status, 404);

    const mine = await app.call("GET", "/users/me/stats", { cookie: alice.cookie });
    assert.equal(mine.json.data.games.find(game => game.game === "snake").bestScore, 100);
});

test("cleanup: old data is removed, fresh data stays", async () => {
    const app = createTestApp();
    const user = await app.createUser("Neo");
    const { runCleanup } = await import("../cleanup.js");

    const old = new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString();
    app.db.prepare("INSERT INTO users (username, email, password_hash, status, created_at, updated_at) VALUES ('Stale', 'stale@example.com', 'x', 'pending', ?, ?)").run(old, old);
    app.db.prepare("INSERT INTO rate_limits (key, window_start, count) VALUES ('old', 1000, 3)").run();
    app.db.prepare("INSERT INTO email_verifications (email, purpose, code_hash, expires_at, created_at) VALUES ('a@b.c', 'verify', 'h', ?, ?)").run(old, old);

    await runCleanup(app.env);

    assert.equal(app.db.prepare("SELECT COUNT(*) AS c FROM users WHERE username = 'Stale'").get().c, 0);
    assert.equal(app.db.prepare("SELECT COUNT(*) AS c FROM rate_limits WHERE key = 'old'").get().c, 0);
    assert.equal(app.db.prepare("SELECT COUNT(*) AS c FROM email_verifications WHERE email = 'a@b.c'").get().c, 0);
    assert.equal((await app.call("GET", "/users/me", { cookie: user.cookie })).status, 200, "active sessions stay");
});
