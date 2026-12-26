/* =========================================================
   LOCAL TEST SERVER (never deployed: backend/ is in .assetsignore)
   Runs the REAL Worker code on a fake D1 (SQLite) and serves the website,
   so the frontend can be tested in a browser without Cloudflare.

     node backend/tests/dev-server.mjs [port]

   Test-only helpers:
     GET  /__test/emails        every email "sent" so far
     POST /__test/sql           { sql, params } -> rows (read / change data)
========================================================= */

import http from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

import worker from "../index.js";
import { createTestApp } from "./helpers.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const port = Number(process.argv[2] || 8899);

const app = createTestApp({
    ASSETS: undefined // the static files are served below
});

const TYPES = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json"
};

async function readBody(req) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    return Buffer.concat(chunks);
}

http.createServer(async (req, res) => {
    try {
        const url = new URL(req.url, `http://localhost:${port}`);

        // ----- test helpers -----
        if (url.pathname === "/__test/emails") {
            res.setHeader("Content-Type", "application/json");
            return res.end(JSON.stringify(app.emails));
        }
        if (url.pathname === "/__test/sql" && req.method === "POST") {
            const { sql, params = [] } = JSON.parse((await readBody(req)).toString());
            const statement = app.db.prepare(sql);
            const result = /^\s*select/i.test(sql) ? statement.all(...params).map(row => ({ ...row })) : [{ changes: Number(statement.run(...params).changes) }];
            res.setHeader("Content-Type", "application/json");
            return res.end(JSON.stringify(result));
        }

        // ----- the API -----
        if (url.pathname.startsWith("/api/")) {
            const body = ["GET", "HEAD"].includes(req.method) ? undefined : await readBody(req);
            const headers = new Headers();
            Object.entries(req.headers).forEach(([key, value]) => headers.set(key, String(value)));
            headers.set("CF-Connecting-IP", "127.0.0.1");

            const response = await worker.fetch(new Request(url, { method: req.method, headers, body }), app.env, { waitUntil() {} });

            res.statusCode = response.status;
            response.headers.forEach((value, key) => res.setHeader(key, value));
            return res.end(Buffer.from(await response.arrayBuffer()));
        }

        // ----- the website -----
        let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
        if (path === "/" || path === "\\") path = "/index.html";
        const file = join(root, path);

        if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
            res.statusCode = 404;
            return res.end("Not found");
        }
        res.setHeader("Content-Type", TYPES[extname(file)] || "application/octet-stream");
        res.end(readFileSync(file));
    } catch (error) {
        console.error(error);
        res.statusCode = 500;
        res.end("test server error");
    }
}).listen(port, () => console.log(`PULSE test server on http://localhost:${port}`));
