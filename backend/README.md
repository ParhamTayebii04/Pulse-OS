# PULSE backend (Cloudflare Workers + D1)

One Worker serves the website **and** the API. The frontend stays plain HTML/CSS/JS.
Everything below fits the Cloudflare **Free** plan. The one place where the Free plan is tight
(password hashing) is explained in "Password hashing".

```
backend/
  index.js            Worker entry: /api/* -> API, everything else -> static website
  config.js           every tunable number (limits, points, cooldowns)
  router.js           tiny router
  db.js               D1 helpers (prepared statements only)
  cleanup.js          daily cron: removes expired data
  auth/               register, verify email, login, sessions, password reset
  users/              profile, password change, stats, public rank
  games/              game registry, game sessions, game rules (anti-cheat)
  leaderboard/        saving results, per-game ranking, global points, endpoints
  admin/              admin-only endpoints
  security/           validation, rate limiting (in D1), Turnstile
  email/              email provider (Resend / Brevo) + texts
  utils/              http, crypto, edge cache
  tests/              51 tests (node --test)
database/
  migrations/         0001_init.sql, 0002_seed_games_and_season.sql
  schema.sql          all migrations joined (for reading)
wrangler.jsonc        Worker, assets, D1, cron
.assetsignore         keeps backend/ and database/ out of the public website
```

## One-time setup

1. **Install Wrangler** (needs Node 20+): `npm install`
2. **Create the database**
   `npx wrangler d1 create pulse-db`
   Copy the printed `database_id` into `wrangler.jsonc`.
3. **Make `name` in `wrangler.jsonc` equal to your existing Worker's name** (otherwise a new Worker is created).
4. **Create the tables**
   `npm run db:migrate:remote` (and `npm run db:migrate:local` for local testing)
5. **Turnstile** (free): Cloudflare dashboard -> Turnstile -> Add widget for `pulsegrid.ir`.
   You get a *site key* (goes into the frontend) and a *secret key*.
6. **Email provider** (free tier): create an account at Resend or Brevo, add and verify your sending
   domain (SPF/DKIM records in the DNS of that domain), create an API key.
   Set `EMAIL_PROVIDER` (`resend` or `brevo`) and `EMAIL_FROM` in `wrangler.jsonc`.
7. **Secrets** (never in Git):
   ```
   npx wrangler secret put CODE_PEPPER        # any long random text, 32+ characters
   npx wrangler secret put TURNSTILE_SECRET
   npx wrangler secret put EMAIL_API_KEY
   ```
8. **Deploy**: push to GitHub (your existing GitHub -> Cloudflare flow) or `npm run deploy`.
9. **First admin**: register normally, then run
   `npx wrangler d1 execute pulse-db --remote --command "UPDATE users SET role='admin' WHERE username='YourName'"`

### Local development
Copy `.dev.vars.example` to `.dev.vars`, then `npm run db:migrate:local` and `npm run dev`.
The site and the API run on the same address, so no CORS is needed (and none is enabled).

### Smoke test after the first deploy
```
curl https://pulsegrid.ir/api/v1/games                  # list of 3 games
curl https://pulsegrid.ir/api/v1/auth/session           # {"ok":true,"data":{"authenticated":false}}
curl https://pulsegrid.ir/api/v1/games/snake/leaderboard
```
Then register a test account in the browser, and watch `npx wrangler tail` for errors.

## API (all under `/api/v1`)

Responses: `{ "ok": true, "data": ... }` or `{ "ok": false, "error": { "code", "message", "details?" } }`.

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/register` | username, email, password, turnstileToken. Creates a **pending** account, emails a code |
| POST | `/auth/verify-email` | email, code. Activates the account and logs in |
| POST | `/auth/resend-code` | email, turnstileToken. 60 s cooldown, always the same answer |
| POST | `/auth/login` | identifier (username or email), password |
| POST | `/auth/logout` | |
| POST | `/auth/forgot-password` | email, turnstileToken. Always the same answer |
| POST | `/auth/reset-password` | email, code, newPassword. Closes all sessions |
| GET | `/auth/session` | `{ authenticated, user? }` (never a 401) |
| GET / PATCH | `/users/me` | PATCH: `username`, `avatar` (a preset name) |
| POST | `/users/me/password` | currentPassword, newPassword. Closes other sessions |
| GET | `/users/me/stats` | my rank in every game + global |
| GET | `/users/:username/rank` | public |
| GET | `/games`, `/games/:slug` | public, cached |
| POST | `/games/:slug/start` | login required. Returns `sessionId` |
| POST | `/games/:slug/submit-score` | client-reported games (Snake): sessionId, score, durationMs |
| POST | `/games/:slug/action` | server-scored games (Cyber Guess): sessionId, guess |
| GET | `/games/:slug/leaderboard?page&limit` | public, cached 60 s, `me` added if logged in |
| GET | `/leaderboard/global?season&page&limit` | public, cached 60 s |
| POST / PATCH | `/admin/games`, `/admin/games/:slug` | admin: create / edit a game |
| POST | `/admin/seasons` | admin: close the current season, open a new one |
| PATCH | `/admin/users/:username` | admin: `status` (active/suspended), `role` |

Frontend flow for a ranked game: `start` -> play -> `submit-score` (Snake) or `action` x N (Guess).
Send requests with `fetch(url, { method, credentials: "same-origin", headers: {"Content-Type":"application/json"}, body })`.

## Ranking

**Per game:** players are ordered by best valid score (highest first). A tie goes to the player who
reached that score first, then to the lower user id. A lower score never replaces a best score.

**Global (per season):** raw scores are never added together. For every ranked game, a player's rank
in that game gives points:

| Rank | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 ... | 36 | 37+ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Points | 100 | 80 | 65 | 55 | 48 | 42 | 37 | 33 | 30 | 27 | 26 | 25 ... | 1 | 0 |

A player's global points = the sum over all games. Order: points, then games played (more first),
then username A-Z. The numbers are in `CONFIG.ranking` (`config.js`). Only `accepted` results inside
the season's dates count. The table is rebuilt only when something changed and at most every 5 minutes.

## Anti-cheat: what it can and cannot do

- **Cyber Guess** is scored fully on the server (the secret number never leaves it): it cannot be faked.
- **Snake** runs in the browser, so the server cannot replay it. It uses the *server's* clock (start -> submit),
  rejects what is impossible (more food than game ticks, wrong point steps, impossible duration),
  and *flags* what is not humanly plausible (kept for review, not ranked).
  Thresholds are in the game's `rules_json`.
- A session works once, only for its owner, and expires.
- **Limit:** any browser game can be cheated by someone who writes their own bot that plays within the
  limits. Do not promise cheat-proof competitions. Review `score_submissions` where
  `validation_status = 'flagged'` when prizes are involved.
- Tic-Tac-Toe has no ranking on purpose (the bot runs in the browser, results cannot be verified).

## Password hashing (read this)

Argon2id needs far more CPU than the Free plan's 10 ms per request. The Workers runtime also refuses
PBKDF2 above 100,000 iterations. So the Free-plan version uses **PBKDF2-SHA256 with 100,000 iterations**
and a random salt. This is weaker than current OWASP advice (600,000), so:

- The iteration count is stored inside every hash. Raising it later upgrades old hashes at the next login.
- If you see "Exceeded CPU" errors in `npx wrangler tail` on register/login, lower `PBKDF2_ITERATIONS`
  (for example 60000) in `wrangler.jsonc`. Old hashes keep working.
- On **Workers Paid ($5/month)** the CPU limit is much higher; `utils/crypto.js` is the only file to change for Argon2id.

## Security summary

Passwords: salted PBKDF2, never logged. Session and email-code values: only hashes are stored
(codes use HMAC with the `CODE_PEPPER` secret). Cookie: `__Host-pulse_sid`, `HttpOnly; Secure; SameSite=Lax`,
never in localStorage. CSRF: same-origin `Origin` check on every write. Turnstile is verified on the server
for register / resend / forgot-password. Login: 5 failures per account and 15 per IP in 15 minutes.
Registration, resend, reset and game endpoints have rate limits too (`CONFIG.rateLimits`).
All SQL uses bound values. Errors never show internal details. Login and reset answers do not reveal
which accounts exist (registration does show "username/email taken", protected by Turnstile + limits).

## Free plan budget (order of magnitude)

- Workers: 100,000 API requests/day. Static files (the whole website) are free and not counted.
- D1: 100,000 row writes/day. A registration is about 8 writes, a login about 4, a game result about 5,
  so roughly 10,000+ registrations or 20,000+ game results per day.
- Email: Resend free is ~100/day (3,000/month), Brevo free ~300/day. A registration uses 1-2 emails,
  a password reset 1. **Email is the first limit you will hit.**
- Leaderboards are cached at the edge for 60 s, and the global table is rebuilt at most every 5 minutes.
- Cron cleanup keeps the 5 GB database small. Use `wrangler d1 export` for backups.

When it gets tight: Workers Paid ($5/month) for CPU/requests, a paid email plan.

## Frontend (Account, Leaderboard, games)

New files at the repo root, loaded by `index.html` after `OS.js`:

| File | What it does |
|---|---|
| `Api.js` | the only place that calls `/api/v1`: errors in Persian, toasts, avatars, "who is logged in" |
| `Account.js` | the **Account** app: login, sign up, email code, forgot/reset password, profile, stats, security, admin tab |
| `Leaderboard.js` | the **Leaderboard** app: global (per season) + one tab per ranked game |
| `GameLink.js` | connects Snake and Cyber Guess to the server (ranked mode) |
| `Account.css` | styles of all of the above |

**Before it works in production: paste the Turnstile SITE key** (public key, not the secret) into
`PULSE_PUBLIC_CONFIG.turnstileSiteKey` at the top of `Api.js`. Until then, the sign-up, resend and
forgot-password screens show "Turnstile is not configured".
In the Turnstile widget settings add both `pulsegrid.ir` and `www.pulsegrid.ir` (or redirect www to the apex):
the server checks the hostname (`TURNSTILE_HOSTNAME`).

Rules the frontend follows: no token or password in web storage (the session is an HttpOnly cookie);
every request goes through `PulseApi` with `credentials: "same-origin"`; a human check token is used once
and renewed after every attempt; the frontend never calculates ranks or scores, it only draws the answers.

### Test the whole site on your computer without Cloudflare

```
node backend/tests/dev-server.mjs 8899
```
Open http://localhost:8899 . It runs the real backend code on a fake database and fake email
(read the codes at http://localhost:8899/__test/emails). It is for testing only and is never deployed.
The Turnstile widget needs the internet; for offline testing, replace it in the browser console:
`PULSE_PUBLIC_CONFIG.turnstileSiteKey = "x"` and define a fake `window.turnstile`.

## Not built yet

Avatar upload is skipped on purpose (needs paid storage); players choose from 8 presets.
A Content-Security-Policy header is not added yet because the current site uses inline scripts and styles.
The admin tab can edit games by `slug`; listing switched-off games would need a small `GET /admin/games`
endpoint in the backend (not added without approval).
