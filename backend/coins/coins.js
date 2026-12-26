/* PULSE COINS: only the server can create them */
import { dbAll, dbFirst, dbRun, nowIso } from "../db.js";
import { requireUser } from "../auth/sessions.js";
import { jsonResponse } from "../utils/http.js";

export const COINS = Object.freeze({
    dailyCap: 20,
    weeklyCap: 120,
    personalBest: 2,      // once per game per day
    globalRecord: 10,     // once per game per day
    milestones: { snake: [[100, 1], [250, 1], [500, 2]] }   // once per account
});

const TEHRAN_MS = 3.5 * 3600_000;

/* Tehran calendar: day and week (Saturday) boundaries, as UTC ISO text */
export function periodStarts(now = Date.now()) {
    const local = new Date(now + TEHRAN_MS);
    const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - TEHRAN_MS;
    const monthDay = Number(new Intl.DateTimeFormat("en-US-u-ca-persian", { day: "numeric", timeZone: "Asia/Tehran" }).format(now).match(/\d+/)[0]);
    const iso = daysBack => new Date(midnight - daysBack * 86400_000).toISOString();
    return { day: iso(0), week: iso((local.getUTCDay() + 1) % 7), month: iso(monthDay - 1) };
}

/* One atomic statement: caps + duplicate protection, safe with many tabs. Returns coins really paid. */
export async function award(env, userId, amount, reason, refKey) {
    const { day, week } = periodStarts();
    const left = `MIN(?2,
        ${COINS.dailyCap}  - (SELECT COALESCE(SUM(amount),0) FROM coin_transactions WHERE user_id = ?1 AND amount > 0 AND created_at >= ?6),
        ${COINS.weeklyCap} - (SELECT COALESCE(SUM(amount),0) FROM coin_transactions WHERE user_id = ?1 AND amount > 0 AND created_at >= ?7))`;
    const done = await dbRun(env,
        `INSERT OR IGNORE INTO coin_transactions (user_id, amount, reason, ref_key, created_at)
         SELECT ?1, ${left}, ?3, ?4, ?5 WHERE ${left} > 0`,
        [userId, amount, reason, refKey, nowIso(), day, week]);
    if (!done.changes) return 0;
    const row = await dbFirst(env, "SELECT amount FROM coin_transactions WHERE user_id = ? AND ref_key = ?", [userId, refKey]);
    return row.amount;
}

export async function rewardScore(env, { userId, slug, score, previousBest, previousTop }) {
    // Scores of these games can be forged in the browser: records only, no coins yet
    if (["neon-dash", "pulse-tap", "core-surge"].includes(slug)) return [];
    const today = periodStarts().day;
    const paid = [];
    const pay = async (amount, reason, key) => {
        const got = await award(env, userId, amount, reason, key);
        if (got) paid.push({ amount: got, reason });
    };
    // Biggest reward first, so the cap does not eat it
    if (previousTop !== null && score > previousTop) await pay(COINS.globalRecord, "global_record", `top:${slug}:${today}`);
    if (previousBest !== null && score > previousBest) await pay(COINS.personalBest, "personal_best", `pb:${slug}:${today}`);
    for (const [target, amount] of COINS.milestones[slug] || []) {
        if (score >= target) await pay(amount, "milestone", `ms:${slug}:${target}`);
    }
    return paid;
}

/* GET /launcher : wallet totals + play time and today's coins per game */
export async function getLauncher(ctx) {
    const { user } = await requireUser(ctx);
    const { day, week } = periodStarts();
    const sum = await dbFirst(ctx.env,
        `SELECT COALESCE(SUM(amount),0) AS balance,
                COALESCE(SUM(CASE WHEN amount > 0 AND created_at >= ? THEN amount END),0) AS today,
                COALESCE(SUM(CASE WHEN amount > 0 AND created_at >= ? THEN amount END),0) AS week
         FROM coin_transactions WHERE user_id = ?`, [day, week, user.id]);
    const rows = await dbAll(ctx.env,
        `SELECT g.slug,
                (SELECT COALESCE(SUM(p.duration_ms),0) / 1000 FROM score_submissions p
                  WHERE p.game_id = g.id AND p.user_id = ?1 AND p.validation_status = 'accepted') AS seconds,
                (SELECT COALESCE(SUM(c.amount),0) FROM coin_transactions c
                  WHERE c.user_id = ?1 AND c.created_at >= ?2 AND instr(c.ref_key, ':' || g.slug || ':') > 0) AS coinsToday
         FROM games g`, [user.id, day]);
    const games = Object.fromEntries(rows.map(r => [r.slug, r]));
    return jsonResponse({ ...sum, dailyCap: COINS.dailyCap, weeklyCap: COINS.weeklyCap, games });
}

/* GET /wallet */
export async function getWallet(ctx) {
    const { user } = await requireUser(ctx);
    const { day, week } = periodStarts();
    const sum = await dbFirst(ctx.env,
        `SELECT COALESCE(SUM(amount),0) AS balance,
                COALESCE(SUM(CASE WHEN amount > 0 AND created_at >= ? THEN amount END),0) AS today,
                COALESCE(SUM(CASE WHEN amount > 0 AND created_at >= ? THEN amount END),0) AS week
         FROM coin_transactions WHERE user_id = ?`, [day, week, user.id]);
    const recent = await dbAll(ctx.env,
        "SELECT amount, reason, created_at FROM coin_transactions WHERE user_id = ? ORDER BY id DESC LIMIT 20", [user.id]);
    return jsonResponse({ ...sum, dailyCap: COINS.dailyCap, weeklyCap: COINS.weeklyCap, recent });
}
