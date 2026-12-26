/* =========================================================
   EDGE CACHE FOR PUBLIC DATA (leaderboards, game list)
   Uses the free Cache API of Cloudflare. It saves D1 reads: thousands of
   visitors in one minute cost the same as one.
   Outside Cloudflare (tests) there is no cache and the data is simply built.
========================================================= */

export async function cachedJson(ctx, key, ttlSeconds, producer) {
    if (typeof caches === "undefined" || !caches.default) return producer();

    const cacheKey = new Request(`https://pulse-cache.internal/${key}`);

    const hitResponse = await caches.default.match(cacheKey);
    if (hitResponse) return hitResponse.json();

    const data = await producer();

    const response = new Response(JSON.stringify(data), {
        headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${ttlSeconds}` }
    });

    const saving = caches.default.put(cacheKey, response);
    if (ctx.exec?.waitUntil) ctx.exec.waitUntil(saving);
    else await saving;

    return data;
}
