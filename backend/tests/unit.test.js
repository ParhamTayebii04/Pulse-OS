import test from "node:test";
import assert from "node:assert/strict";

import { hashPassword, passwordNeedsRehash, randomDigits, randomInt, timingSafeEqualStrings, verifyPassword } from "../utils/crypto.js";
import { validateEmail, validatePassword, validateUsername } from "../security/validation.js";
import { pointsForRank } from "../leaderboard/ranking.js";
import { getValidator } from "../games/validators.js";

test("password hash: correct password verifies, wrong one does not", async () => {
    const stored = await hashPassword("Correct-Horse-9", 1000);

    assert.ok(stored.startsWith("pbkdf2-sha256$1000$"));
    assert.equal(await verifyPassword("Correct-Horse-9", stored), true);
    assert.equal(await verifyPassword("Correct-Horse-8", stored), false);
    assert.ok(!stored.includes("Correct-Horse-9"), "the password must not appear in the hash");
});

test("password hash: same password gives a different hash (random salt)", async () => {
    assert.notEqual(await hashPassword("Same-Pass-123", 1000), await hashPassword("Same-Pass-123", 1000));
});

test("password hash: broken or dangerous hash strings never verify", async () => {
    assert.equal(await verifyPassword("x", "plaintext"), false);
    assert.equal(await verifyPassword("x", "pbkdf2-sha256$99999999999$AAAA$BBBB"), false);
    assert.equal(await verifyPassword("x", "md5$1$AAAA$BBBB"), false);
});

test("password hash: old iteration counts are detected for upgrade", async () => {
    const stored = await hashPassword("Whatever-123", 1000);
    assert.equal(passwordNeedsRehash(stored, 1000), false);
    assert.equal(passwordNeedsRehash(stored, 100000), true);
});

test("random codes: only digits, right length, not all the same", () => {
    const codes = new Set(Array.from({ length: 50 }, () => randomDigits(6)));
    codes.forEach(code => assert.match(code, /^[0-9]{6}$/));
    assert.ok(codes.size > 40);
});

test("randomInt stays inside the range and reaches both ends", () => {
    const seen = new Set();
    for (let i = 0; i < 2000; i++) {
        const value = randomInt(1, 5);
        assert.ok(value >= 1 && value <= 5);
        seen.add(value);
    }
    assert.equal(seen.size, 5);
});

test("timingSafeEqualStrings", () => {
    assert.equal(timingSafeEqualStrings("abc", "abc"), true);
    assert.equal(timingSafeEqualStrings("abc", "abd"), false);
    assert.equal(timingSafeEqualStrings("abc", "abcd"), false);
});

test("validation: username, email, password", () => {
    assert.equal(validateUsername("  Neo_01 "), "Neo_01");
    assert.throws(() => validateUsername("ab"), { code: "validation_failed" });
    assert.throws(() => validateUsername("bad name"), { code: "validation_failed" });
    assert.throws(() => validateUsername("علی_رضا"), { code: "validation_failed" });

    assert.equal(validateEmail(" Neo@Example.COM "), "neo@example.com");
    assert.throws(() => validateEmail("not-an-email"), { code: "validation_failed" });
    assert.throws(() => validateEmail("x@mailinator.com"), { code: "validation_failed" });

    assert.throws(() => validatePassword("short1"), { code: "validation_failed" });
    assert.throws(() => validatePassword("onlyletterslong"), { code: "validation_failed" });
    assert.throws(() => validatePassword("password123"), { code: "validation_failed" });
    assert.throws(() => validatePassword("neo12345678", { username: "neo1234" }), { code: "validation_failed" });
    assert.equal(validatePassword("Good-Pass-123"), "Good-Pass-123");
});

test("points: 100/80/65 first, then falling, then zero", () => {
    assert.equal(pointsForRank(1), 100);
    assert.equal(pointsForRank(2), 80);
    assert.equal(pointsForRank(3), 65);
    assert.equal(pointsForRank(10), 27);
    assert.equal(pointsForRank(11), 26);
    assert.equal(pointsForRank(36), 1);
    assert.equal(pointsForRank(37), 0);
    assert.equal(pointsForRank(0), 0);
});

test("snake rules: what is impossible is rejected, what is suspicious is flagged", () => {
    const rules = { type: "snake", tickMs: 110, pointsPerFood: 10, maxScore: 8990, minDurationMs: 1500, flagFoodPerTick: 0.34 };
    const validator = getValidator(rules);
    const check = (score, ms, client = ms) =>
        validator.validateSubmission(rules, { score, clientDurationMs: client, serverDurationMs: ms }).status;

    assert.equal(check(100, 60000), "accepted");          // 10 foods in a minute
    assert.equal(check(0, 500), "accepted");              // dying at once is fine
    assert.equal(check(100, 1000), "rejected");           // scored in under the minimum time
    assert.equal(check(15, 60000), "rejected");           // not a multiple of 10
    assert.equal(check(99999, 60000), "rejected");        // above the maximum
    assert.equal(check(10000 - 1010, 5000), "rejected");  // more foods than ticks
    assert.equal(check(1000, 60000, 120000), "rejected"); // client claims a longer game than the server saw
    assert.equal(check(3000, 60000), "flagged");          // 300 foods in 60 s (1 food per 2 ticks): possible on paper, not human
});
