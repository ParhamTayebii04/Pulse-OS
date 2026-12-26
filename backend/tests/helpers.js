/* =========================================================
   TEST HELPERS
   - A fake D1 database built on Node's real SQLite (same SQL engine as D1)
   - The real Worker code runs unchanged
   - Turnstile and the email provider are replaced by fakes (no network)
========================================================= */

import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import worker from "../index.js";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "../../database/migrations");

/* ---------- fake D1 ---------- */

class FakeStatement {
    constructor(db, sql, params = []) {
        this.db = db;
        this.sql = sql;
        this.params = params;
    }

    bind(...params) {
        return new FakeStatement(this.db, this.sql, params);
    }

    async first() {
        const row = this.db.prepare(this.sql).get(...this.params);
        return row ? { ...row } : null;
    }

    async all() {
        const rows = this.db.prepare(this.sql).all(...this.params);
        return { results: rows.map(row => ({ ...row })), success: true, meta: {} };
    }

    async run() {
        const info = this.db.prepare(this.sql).run(...this.params);
        return { success: true, meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) } };
    }
}

function createFakeD1() {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON");

    return {
        raw: db,
        prepare: sql => new FakeStatement(db, sql),

        // Like D1: all statements together, or none
        async batch(statements) {
            db.exec("BEGIN");
            try {
                const results = [];
                for (const statement of statements) results.push(await statement.run());
                db.exec("COMMIT");
                return results;
            } catch (error) {
                db.exec("ROLLBACK");
                throw error;
            }
        }
    };
}

/* ---------- the whole app ---------- */

export const GOOD_TURNSTILE_TOKEN = "good-token";
export const STRONG_PASSWORD = "Sup3r-Secret-Pass";

let ipCounter = 0;

export function createTestApp(envOverrides = {}) {
    const DB = createFakeD1();

    readdirSync(migrationsDir)
        .filter(name => name.endsWith(".sql"))
        .sort()
        .forEach(name => DB.raw.exec(readFileSync(join(migrationsDir, name), "utf8")));

    const env = {
        DB,
        CODE_PEPPER: "test-pepper-test-pepper-1234",
        TURNSTILE_SECRET: "test-turnstile-secret",
        EMAIL_PROVIDER: "resend",
        EMAIL_API_KEY: "test-key",
        EMAIL_FROM: "PULSE <no-reply@pulsegrid.ir>",
        PBKDF2_ITERATIONS: "1000",          // fast in tests
        RECOMPUTE_INTERVAL_SECONDS: "0",
        ASSETS: { fetch: async () => new Response("static-file") },
        ...envOverrides
    };

    const emails = [];
    const state = { emailsFail: false };

    // Fake network: Turnstile and the email provider
    globalThis.fetch = async (input, init = {}) => {
        const url = String(input?.url || input);

        if (url.includes("challenges.cloudflare.com")) {
            const token = init.body.get("response");
            return new Response(JSON.stringify({ success: token === GOOD_TURNSTILE_TOKEN }));
        }

        if (url.includes("api.resend.com") || url.includes("api.brevo.com")) {
            if (state.emailsFail) return new Response("{}", { status: 500 });
            const payload = JSON.parse(init.body);
            emails.push({
                url,
                headers: init.headers,
                to: Array.isArray(payload.to) ? (payload.to[0].email || payload.to[0]) : payload.to,
                subject: payload.subject,
                text: payload.text || payload.textContent
            });
            return new Response("{}", { status: 200 });
        }

        throw new Error(`Unexpected network call in tests: ${url}`);
    };

    /* One API call. `cookie` is the "name=value" text of a session cookie. */
    async function call(method, path, { body, cookie, ip, origin = "https://pulse.test", headers = {} } = {}) {
        const request = new Request(`https://pulse.test/api/v1${path}`, {
            method,
            headers: {
                "CF-Connecting-IP": ip || `10.0.0.${++ipCounter % 250}`,
                ...(origin ? { Origin: origin } : {}),
                ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
                ...(cookie ? { Cookie: cookie } : {}),
                ...headers
            },
            body: body !== undefined ? JSON.stringify(body) : undefined
        });

        const response = await worker.fetch(request, env, { waitUntil() {} });
        const setCookie = response.headers.get("Set-Cookie");

        return {
            status: response.status,
            json: await response.json(),
            headers: response.headers,
            setCookie,
            cookie: setCookie ? setCookie.split(";")[0] : null
        };
    }

    const lastCode = () => /\b(\d{6})\b/.exec(emails[emails.length - 1].text)[1];

    /* Registers, verifies the email and returns the logged-in session cookie */
    async function createUser(username, { email = `${username.toLowerCase()}@example.com`, password = STRONG_PASSWORD } = {}) {
        const registered = await call("POST", "/auth/register", {
            body: { username, email, password, turnstileToken: GOOD_TURNSTILE_TOKEN }
        });
        if (registered.status !== 201) throw new Error(`register failed: ${JSON.stringify(registered.json)}`);

        const verified = await call("POST", "/auth/verify-email", { body: { email, code: lastCode() } });
        if (verified.status !== 200) throw new Error(`verify failed: ${JSON.stringify(verified.json)}`);

        const userId = DB.raw.prepare("SELECT id FROM users WHERE username = ?").get(username).id;
        return { username, email, password, cookie: verified.cookie, userId };
    }

    function makeAdmin(username) {
        DB.raw.prepare("UPDATE users SET role = 'admin' WHERE username = ?").run(username);
    }

    return { env, DB, db: DB.raw, call, emails, state, lastCode, createUser, makeAdmin };
}
