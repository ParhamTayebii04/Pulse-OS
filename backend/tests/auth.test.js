import test from "node:test";
import assert from "node:assert/strict";

import { createTestApp, GOOD_TURNSTILE_TOKEN, STRONG_PASSWORD } from "./helpers.js";

const registerBody = (overrides = {}) => ({
    username: "Neo",
    email: "neo@example.com",
    password: STRONG_PASSWORD,
    turnstileToken: GOOD_TURNSTILE_TOKEN,
    ...overrides
});

test("register: bad input is refused with a clear field", async () => {
    const app = createTestApp();

    const weak = await app.call("POST", "/auth/register", { body: registerBody({ password: "short" }) });
    assert.equal(weak.status, 400);
    assert.equal(weak.json.error.details.field, "password");

    const badName = await app.call("POST", "/auth/register", { body: registerBody({ username: "a b" }) });
    assert.equal(badName.json.error.details.field, "username");

    const disposable = await app.call("POST", "/auth/register", { body: registerBody({ email: "x@mailinator.com" }) });
    assert.equal(disposable.json.error.details.field, "email");

    assert.equal(app.emails.length, 0, "no email may be sent for invalid input");
});

test("register: a failed human check (Turnstile) creates nothing", async () => {
    const app = createTestApp();

    const result = await app.call("POST", "/auth/register", { body: registerBody({ turnstileToken: "bad-token" }) });

    assert.equal(result.status, 400);
    assert.equal(result.json.error.code, "captcha_failed");
    assert.equal(app.db.prepare("SELECT COUNT(*) AS c FROM users").get().c, 0);
});

test("register -> verify: the account only works after the email code", async () => {
    const app = createTestApp();

    const registered = await app.call("POST", "/auth/register", { body: registerBody() });
    assert.equal(registered.status, 201);
    assert.equal(registered.json.data.status, "pending_verification");
    assert.equal(app.emails.length, 1);
    assert.equal(app.emails[0].to, "neo@example.com");

    // The account exists but is inactive, and only hashes are stored
    const user = app.db.prepare("SELECT * FROM users WHERE username = 'Neo'").get();
    assert.equal(user.status, "pending");
    assert.equal(user.email_verified_at, null);
    assert.ok(!user.password_hash.includes(STRONG_PASSWORD));

    const code = app.lastCode();
    const stored = app.db.prepare("SELECT code_hash FROM email_verifications").get();
    assert.notEqual(stored.code_hash, code);
    assert.equal(stored.code_hash.length, 64, "an HMAC-SHA256 hex string, not the code");

    // Right password, but not verified yet
    const early = await app.call("POST", "/auth/login", { body: { identifier: "Neo", password: STRONG_PASSWORD } });
    assert.equal(early.status, 403);
    assert.equal(early.json.error.code, "email_not_verified");

    // Wrong code
    const wrong = await app.call("POST", "/auth/verify-email", { body: { email: "neo@example.com", code: code === "000000" ? "111111" : "000000" } });
    assert.equal(wrong.status, 400);

    // Right code: account active + logged in with a safe cookie
    const verified = await app.call("POST", "/auth/verify-email", { body: { email: "neo@example.com", code } });
    assert.equal(verified.status, 200);
    assert.equal(verified.json.data.user.username, "Neo");
    assert.equal(verified.json.data.user.emailVerified, true);

    for (const flag of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/", "__Host-pulse_sid="]) {
        assert.ok(verified.setCookie.includes(flag), `cookie must contain ${flag}`);
    }

    // The database keeps only the hash of the session token
    const token = verified.cookie.split("=")[1];
    const session = app.db.prepare("SELECT token_hash FROM sessions").get();
    assert.notEqual(session.token_hash, token);

    const info = await app.call("GET", "/auth/session", { cookie: verified.cookie });
    assert.equal(info.json.data.authenticated, true);

    // The same code cannot be used a second time (replay protection)
    const replay = await app.call("POST", "/auth/verify-email", { body: { email: "neo@example.com", code } });
    assert.equal(replay.status, 400);
});

test("verify: 5 wrong codes lock the code, even the right one is refused afterwards", async () => {
    const app = createTestApp();
    await app.call("POST", "/auth/register", { body: registerBody() });
    const code = app.lastCode();
    const wrongCode = code === "123456" ? "654321" : "123456";

    for (let i = 0; i < 5; i++) {
        const attempt = await app.call("POST", "/auth/verify-email", { body: { email: "neo@example.com", code: wrongCode } });
        assert.equal(attempt.status, 400);
    }

    const locked = await app.call("POST", "/auth/verify-email", { body: { email: "neo@example.com", code } });
    assert.equal(locked.status, 429);
    assert.equal(locked.json.error.code, "too_many_attempts");
});

test("register: username and email must be unique (case-insensitive)", async () => {
    const app = createTestApp();
    await app.createUser("Neo");

    const sameName = await app.call("POST", "/auth/register", { body: registerBody({ username: "NEO", email: "other@example.com" }) });
    assert.equal(sameName.status, 409);
    assert.equal(sameName.json.error.code, "username_taken");

    const sameEmail = await app.call("POST", "/auth/register", { body: registerBody({ username: "Trinity", email: "NEO@example.com" }) });
    assert.equal(sameEmail.status, 409);
    assert.equal(sameEmail.json.error.code, "email_taken");
});

test("register: registering again before verifying replaces the pending account and sends a new code", async () => {
    const app = createTestApp();
    await app.call("POST", "/auth/register", { body: registerBody() });
    const firstCode = app.lastCode();

    const again = await app.call("POST", "/auth/register", { body: registerBody({ username: "Neo2" }) });
    assert.equal(again.status, 201);
    assert.equal(app.db.prepare("SELECT COUNT(*) AS c FROM users").get().c, 1);

    // The first code is dead, only the newest works
    const old = await app.call("POST", "/auth/verify-email", { body: { email: "neo@example.com", code: firstCode } });
    if (firstCode !== app.lastCode()) assert.equal(old.status, 400);

    const fresh = await app.call("POST", "/auth/verify-email", { body: { email: "neo@example.com", code: app.lastCode() } });
    assert.equal(fresh.status, 200);
    assert.equal(fresh.json.data.user.username, "Neo2");
});

test("register: rate limit per IP (9th try in an hour)", async () => {
    const app = createTestApp();
    let last;

    for (let i = 0; i < 9; i++) {
        last = await app.call("POST", "/auth/register", {
            ip: "7.7.7.7",
            body: registerBody({ username: `User${i}`, email: `user${i}@example.com` })
        });
    }
    assert.equal(last.status, 429);
    assert.equal(last.json.error.code, "rate_limited");
});

test("register: if the email provider fails the user gets a clear error", async () => {
    const app = createTestApp();
    app.state.emailsFail = true;

    const result = await app.call("POST", "/auth/register", { body: registerBody() });
    assert.equal(result.status, 502);
    assert.equal(result.json.error.code, "email_send_failed");
});

test("resend: always the same answer, and respects the 60 second cooldown", async () => {
    const app = createTestApp();
    await app.call("POST", "/auth/register", { body: registerBody() });

    const unknown = await app.call("POST", "/auth/resend-code", { body: { email: "nobody@example.com", turnstileToken: GOOD_TURNSTILE_TOKEN } });
    assert.equal(unknown.status, 200);
    assert.equal(app.emails.length, 1, "unknown email: nothing is sent");

    const tooSoon = await app.call("POST", "/auth/resend-code", { body: { email: "neo@example.com", turnstileToken: GOOD_TURNSTILE_TOKEN } });
    assert.equal(tooSoon.status, 200);
    assert.equal(app.emails.length, 1, "cooldown: nothing is sent");

    // After the cooldown a new code is sent
    app.db.prepare("UPDATE email_verifications SET created_at = ?").run(new Date(Date.now() - 120000).toISOString());
    const later = await app.call("POST", "/auth/resend-code", { body: { email: "neo@example.com", turnstileToken: GOOD_TURNSTILE_TOKEN } });
    assert.equal(later.status, 200);
    assert.equal(app.emails.length, 2);
});

test("login: wrong password and unknown user give the same answer", async () => {
    const app = createTestApp();
    await app.createUser("Neo");

    const wrongPassword = await app.call("POST", "/auth/login", { body: { identifier: "Neo", password: "Wrong-Pass-123" } });
    const unknownUser = await app.call("POST", "/auth/login", { body: { identifier: "Ghost", password: "Wrong-Pass-123" } });

    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownUser.status, 401);
    assert.deepEqual(wrongPassword.json, unknownUser.json);
});

test("login: works with username or email, and 5 failures lock the account for a while", async () => {
    const app = createTestApp();
    await app.createUser("Neo");

    const byEmail = await app.call("POST", "/auth/login", { body: { identifier: "NEO@example.com", password: STRONG_PASSWORD } });
    assert.equal(byEmail.status, 200);

    for (let i = 0; i < 5; i++) {
        await app.call("POST", "/auth/login", { body: { identifier: "Neo", password: "Wrong-Pass-123" } });
    }

    // Even the correct password is refused now
    const locked = await app.call("POST", "/auth/login", { body: { identifier: "Neo", password: STRONG_PASSWORD } });
    assert.equal(locked.status, 429);
    assert.ok(locked.json.error.details.retryAfterSeconds > 0);
});

test("logout: the session stops working", async () => {
    const app = createTestApp();
    const user = await app.createUser("Neo");

    assert.equal((await app.call("GET", "/users/me", { cookie: user.cookie })).status, 200);

    const out = await app.call("POST", "/auth/logout", { cookie: user.cookie });
    assert.equal(out.status, 200);
    assert.ok(out.setCookie.includes("Max-Age=0"));

    assert.equal((await app.call("GET", "/users/me", { cookie: user.cookie })).status, 401);
});

test("a suspended account cannot log in and its sessions die", async () => {
    const app = createTestApp();
    const user = await app.createUser("Neo");
    app.db.prepare("UPDATE users SET status = 'suspended' WHERE id = ?").run(user.userId);

    assert.equal((await app.call("GET", "/users/me", { cookie: user.cookie })).status, 401);

    const login = await app.call("POST", "/auth/login", { body: { identifier: "Neo", password: STRONG_PASSWORD } });
    assert.equal(login.status, 403);
    assert.equal(login.json.error.code, "account_suspended");
});

test("password reset: code -> new password, old password and old sessions stop working", async () => {
    const app = createTestApp();
    const user = await app.createUser("Neo");
    const emailsBefore = app.emails.length;

    // Unknown email: same answer, nothing sent
    const unknown = await app.call("POST", "/auth/forgot-password", { body: { email: "nobody@example.com", turnstileToken: GOOD_TURNSTILE_TOKEN } });
    assert.equal(unknown.status, 200);
    assert.equal(app.emails.length, emailsBefore);

    const forgot = await app.call("POST", "/auth/forgot-password", { body: { email: "neo@example.com", turnstileToken: GOOD_TURNSTILE_TOKEN } });
    assert.equal(forgot.status, 200);
    assert.equal(app.emails.length, emailsBefore + 1);

    const newPassword = "Brand-New-Pass-77";
    const badCode = await app.call("POST", "/auth/reset-password", { body: { email: "neo@example.com", code: "000000", newPassword } });
    assert.equal(badCode.status, 400);

    const reset = await app.call("POST", "/auth/reset-password", { body: { email: "neo@example.com", code: app.lastCode(), newPassword } });
    assert.equal(reset.status, 200);

    assert.equal((await app.call("GET", "/users/me", { cookie: user.cookie })).status, 401, "old session is closed");
    assert.equal((await app.call("POST", "/auth/login", { body: { identifier: "Neo", password: STRONG_PASSWORD } })).status, 401);
    assert.equal((await app.call("POST", "/auth/login", { body: { identifier: "Neo", password: newPassword } })).status, 200);

    // A reset code works only once
    const replay = await app.call("POST", "/auth/reset-password", { body: { email: "neo@example.com", code: app.lastCode(), newPassword: "Another-Pass-88" } });
    assert.equal(replay.status, 400);
});

test("change password: needs the current password and keeps only this session", async () => {
    const app = createTestApp();
    const user = await app.createUser("Neo");
    const other = await app.call("POST", "/auth/login", { body: { identifier: "Neo", password: STRONG_PASSWORD } });

    const wrong = await app.call("POST", "/users/me/password", { cookie: user.cookie, body: { currentPassword: "nope-nope-1", newPassword: "Brand-New-Pass-77" } });
    assert.equal(wrong.status, 401);

    const changed = await app.call("POST", "/users/me/password", { cookie: user.cookie, body: { currentPassword: STRONG_PASSWORD, newPassword: "Brand-New-Pass-77" } });
    assert.equal(changed.status, 200);

    assert.equal((await app.call("GET", "/users/me", { cookie: user.cookie })).status, 200, "this device stays logged in");
    assert.equal((await app.call("GET", "/users/me", { cookie: other.cookie })).status, 401, "other devices are logged out");
});

test("profile: avatar must be a known preset, username must stay unique", async () => {
    const app = createTestApp();
    const neo = await app.createUser("Neo");
    await app.createUser("Trinity");

    assert.equal((await app.call("PATCH", "/users/me", { cookie: neo.cookie, body: { avatar: "evil.png" } })).status, 400);

    const ok = await app.call("PATCH", "/users/me", { cookie: neo.cookie, body: { avatar: "wolf" } });
    assert.equal(ok.json.data.user.avatar, "preset:wolf");

    const taken = await app.call("PATCH", "/users/me", { cookie: neo.cookie, body: { username: "trinity" } });
    assert.equal(taken.status, 409);

    const renamed = await app.call("PATCH", "/users/me", { cookie: neo.cookie, body: { username: "TheOne" } });
    assert.equal(renamed.json.data.user.username, "TheOne");
});

test("security: cross-site requests, wrong content types and big bodies are refused", async () => {
    const app = createTestApp();

    const foreign = await app.call("POST", "/auth/login", { origin: "https://evil.example", body: { identifier: "a", password: "b" } });
    assert.equal(foreign.status, 403);
    assert.equal(foreign.json.error.code, "forbidden_origin");

    const fetchSite = await app.call("POST", "/auth/login", { origin: null, headers: { "Sec-Fetch-Site": "cross-site" }, body: { identifier: "a", password: "b" } });
    assert.equal(fetchSite.status, 403);

    const wrongType = await app.call("POST", "/auth/login", { headers: { "Content-Type": "text/plain" }, body: { identifier: "a", password: "b" } });
    assert.equal(wrongType.status, 415);

    const huge = await app.call("POST", "/auth/login", { body: { identifier: "a", password: "x".repeat(40000) } });
    assert.equal(huge.status, 413);
});

test("security: protected endpoints need a login, admin endpoints need the admin role", async () => {
    const app = createTestApp();
    const user = await app.createUser("Neo");

    assert.equal((await app.call("GET", "/users/me")).status, 401);
    assert.equal((await app.call("GET", "/users/me/stats")).status, 401);
    assert.equal((await app.call("POST", "/games/snake/start")).status, 401);

    // A normal user cannot use admin endpoints, whatever the request says
    const forbidden = await app.call("POST", "/admin/seasons", { cookie: user.cookie, body: { name: "Hack", role: "admin" } });
    assert.equal(forbidden.status, 403);
    assert.equal((await app.call("PATCH", "/users/me", { cookie: user.cookie, body: { role: "admin", avatar: "wolf" } })).json.data.user.role, "user");

    app.makeAdmin("Neo");
    const allowed = await app.call("POST", "/admin/seasons", { cookie: user.cookie, body: { name: "Season 2" } });
    assert.equal(allowed.status, 201);
});

test("responses: unknown paths, wrong methods, safe headers, static files", async () => {
    const app = createTestApp();

    assert.equal((await app.call("GET", "/nope")).status, 404);
    assert.equal((await app.call("GET", "/auth/login")).status, 405);

    const session = await app.call("GET", "/auth/session");
    assert.equal(session.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(session.headers.get("Cache-Control"), "no-store");

    // Everything outside /api goes to the static website
    const worker = (await import("../index.js")).default;
    const page = await worker.fetch(new Request("https://pulse.test/index.html"), app.env, { waitUntil() {} });
    assert.equal(await page.text(), "static-file");
});

test("errors: an unexpected crash does not leak details", async () => {
    const app = createTestApp();
    app.env.DB = { prepare() { throw new Error("secret database detail"); } };

    const result = await app.call("GET", "/auth/session", { cookie: "__Host-pulse_sid=abc" });
    assert.equal(result.status, 500);
    assert.equal(result.json.error.code, "internal_error");
    assert.ok(!JSON.stringify(result.json).includes("secret database detail"));
});
