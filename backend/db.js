/* =========================================================
   DATABASE HELPERS (Cloudflare D1)
   Every query uses prepared statements with bound values.
   User input is NEVER put into the SQL text.
========================================================= */

export const nowIso = () => new Date().toISOString();

export function addSeconds(isoDate, seconds) {
    return new Date(new Date(isoDate).getTime() + seconds * 1000).toISOString();
}

/* D1 cannot bind `undefined`, so it becomes NULL */
function cleanParams(params) {
    return params.map(value => (value === undefined ? null : value));
}

/* A prepared statement with its values (also used for batches) */
export function stmt(env, sql, params = []) {
    return env.DB.prepare(sql).bind(...cleanParams(params));
}

/* First row or null */
export async function dbFirst(env, sql, params = []) {
    return (await stmt(env, sql, params).first()) || null;
}

/* Every row */
export async function dbAll(env, sql, params = []) {
    const result = await stmt(env, sql, params).all();
    return result.results || [];
}

/* Runs a write. Returns { changes } = how many rows were changed. */
export async function dbRun(env, sql, params = []) {
    const result = await stmt(env, sql, params).run();
    return { changes: result.meta?.changes ?? 0, lastRowId: result.meta?.last_row_id ?? null };
}

/* Several writes that succeed or fail together (a transaction) */
export async function dbBatch(env, statements) {
    return env.DB.batch(statements);
}
