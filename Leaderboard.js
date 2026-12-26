/* =========================================================
   PULSE OS - LEADERBOARD APP
   Tabs: Global (points per season) + one tab for every ranked game.
   Every number on screen comes from the server. Nothing is ranked or
   calculated here.
========================================================= */

const PulseLeaderboard = (() => {

    const PAGE_SIZE = 12;
    const CACHE_SECONDS = 30;          // the server also caches for 60 s, so asking more often is pointless

    const state = {
        games: [],                       // ranked games from GET /games
        gamesLoaded: false,
        tab: "global",                   // "global" or a game slug
        page: 1,
        seasonId: null,                  // null = the active season
        activeSeasonId: null,            // learned from the first answer
        lowestSeasonId: 1,
        data: null,                      // the last board that was drawn
        loadedAt: 0,
        lastDrawnKey: null               // which board is on screen now
    };

    const cache = new Map();
    let loadTicket = 0;                  // late answers of old requests are ignored

    const root = () => document.getElementById("leaderboardBody");
    const $ = selector => root()?.querySelector(selector);

    /* =========================================================
       DATA
    ========================================================= */

    async function ensureGames() {
        if (state.gamesLoaded) return;

        try {
            const data = await PulseApi.get("/games");
            state.games = data.games.filter(game => game.rankingEnabled && !["pulse-tap", "core-surge"].includes(game.slug));
            state.gamesLoaded = true;
        } catch (err) {
            state.games = [];
        }
    }

    function cacheKey() {
        return `${state.tab}|${state.page}|${state.seasonId ?? "now"}`;
    }

    async function fetchBoard({ force = false } = {}) {
        const key = cacheKey();
        const hit = cache.get(key);

        if (!force && hit && Date.now() - hit.time < CACHE_SECONDS * 1000) return hit.data;

        const isGlobal = state.tab === "global";
        const data = await PulseApi.get(
            isGlobal ? "/leaderboard/global" : `/games/${encodeURIComponent(state.tab)}/leaderboard`,
            { query: { page: state.page, limit: PAGE_SIZE, season: isGlobal ? state.seasonId : undefined } }
        );

        cache.set(key, { time: Date.now(), data });
        return data;
    }

    /* =========================================================
       DRAWING
    ========================================================= */

    function shell() {
        root().innerHTML = `
            <div class="lb" dir="rtl">
                <div class="lb-head">
                    <div class="lb-title">
                        <span class="lb-trophy" aria-hidden="true">🏆</span>
                        <div>
                            <h2>جدول رتبه‌بندی</h2>
                            <small>برترین بازیکنان PULSE</small>
                        </div>
                    </div>
                    <button type="button" class="acc-btn acc-btn--ghost acc-btn--small" data-lb="refresh" title="به‌روزرسانی">↻ به‌روزرسانی</button>
                </div>

                <div class="lb-tabs" role="tablist" id="lbTabs"></div>
                <div class="lb-season" id="lbSeason"></div>
                <div class="lb-list" id="lbList" aria-live="polite"></div>
                <div class="lb-me" id="lbMe"></div>
                <div class="lb-pager" id="lbPager"></div>

                <div class="lb-player" id="lbPlayer" hidden></div>
            </div>
        `;
    }

    function renderTabs() {
        const tabs = [{ slug: "global", title: "جهانی" }, ...state.games.map(game => ({ slug: game.slug, title: game.title }))];

        $("#lbTabs").innerHTML = tabs.map(tab => `
            <button type="button" role="tab" class="${tab.slug === state.tab ? "is-active" : ""}"
                    data-lb="tab" data-slug="${PulseUtil.escape(tab.slug)}" dir="auto">${PulseUtil.escape(tab.title)}</button>
        `).join("");
    }

    function renderSeason(data) {
        const box = $("#lbSeason");

        if (state.tab !== "global") {
            box.innerHTML = `<span class="lb-season__text">بهترین امتیاز هر بازیکن در تمام دوران</span>`;
            return;
        }

        const season = data?.season;
        if (!season) {
            box.innerHTML = "";
            return;
        }

        if (state.activeSeasonId === null && state.seasonId === null) state.activeSeasonId = season.id;

        const canGoBack = season.id > state.lowestSeasonId;
        const canGoForward = state.activeSeasonId !== null && season.id < state.activeSeasonId;
        const dates = season.endsAt
            ? `${PulseUtil.date(season.startsAt)} تا ${PulseUtil.date(season.endsAt)}`
            : `از ${PulseUtil.date(season.startsAt)}`;

        box.innerHTML = `
            <button type="button" class="lb-season__nav" data-lb="season-prev" ${canGoBack ? "" : "disabled"} aria-label="فصل قبل">›</button>
            <div class="lb-season__info">
                <strong dir="auto">${PulseUtil.escape(season.name)}</strong>
                <span class="lb-chip ${season.status === "active" ? "lb-chip--live" : ""}">${season.status === "active" ? "فعال" : "تمام‌شده"}</span>
                <small>${dates}</small>
            </div>
            <button type="button" class="lb-season__nav" data-lb="season-next" ${canGoForward ? "" : "disabled"} aria-label="فصل بعد">‹</button>
        `;
    }

    function skeletonRows() {
        return Array.from({ length: 6 }, () => `<div class="lb-row lb-row--skeleton"><span></span><span></span><span></span></div>`).join("");
    }

    function rowHtml(item) {
        const isGlobal = state.tab === "global";
        const me = PulseAuth.user?.username;
        const isMe = me && item.username.toLowerCase() === me.toLowerCase();

        const value = isGlobal ? PulseUtil.number(item.points) : PulseUtil.number(item.bestScore);
        const caption = isGlobal ? `${PulseUtil.number(item.gamesPlayed)} بازی` : PulseUtil.date(item.achievedAt);

        return `
            <button type="button" class="lb-row ${item.rank <= 3 ? `lb-row--top lb-row--top${item.rank}` : ""} ${isMe ? "is-me" : ""}"
                    data-lb="player" data-username="${PulseUtil.escape(item.username)}">
                <span class="lb-rank">${PulseUtil.number(item.rank)}</span>
                ${PulseAvatar.html(item.avatar, item.username, 38)}
                <span class="lb-name"><bdi dir="ltr">${PulseUtil.escape(item.username)}</bdi>${isMe ? `<em>شما</em>` : ""}</span>
                <span class="lb-value"><b class="acc-mono">${value}</b><small>${caption}</small></span>
            </button>
        `;
    }

    function renderList(data) {
        const list = $("#lbList");

        if (data.items.length === 0) {
            list.innerHTML = `<div class="lb-empty">
                <span>🏁</span>
                <p>هنوز کسی در این جدول نیست.</p>
                <small>اولین نفر باش!</small>
            </div>`;
            return;
        }
        list.innerHTML = data.items.map(rowHtml).join("");
    }

    /* The line "where am I?" under the list */
    function renderMe(data) {
        const box = $("#lbMe");
        const isGlobal = state.tab === "global";

        if (!PulseAuth.isAuthed()) {
            box.innerHTML = `<div class="lb-me__card lb-me__card--guest">
                <span>برای دیدن جایگاه خودت وارد شو.</span>
                <button type="button" class="acc-btn acc-btn--small" data-lb="login">ورود / ثبت‌نام</button>
            </div>`;
            return;
        }

        if (data.me) {
            const value = isGlobal ? `${PulseUtil.number(data.me.points)} امتیاز` : `${PulseUtil.number(data.me.bestScore)} امتیاز`;
            box.innerHTML = `<div class="lb-me__card">
                <span>جایگاه شما</span>
                <strong class="acc-mono">#${PulseUtil.number(data.me.rank)}</strong>
                <span class="acc-mono">${value}</span>
            </div>`;
            return;
        }

        const game = state.games.find(item => item.slug === state.tab);
        box.innerHTML = `<div class="lb-me__card lb-me__card--guest">
            <span>هنوز در این جدول نیستی.</span>
            ${game ? `<button type="button" class="acc-btn acc-btn--small" data-lb="play" data-app="${PulseUtil.escape(game.gameUrl.replace(/^app:/, ""))}">بازی کن</button>` : ""}
        </div>`;
    }

    function renderPager(data) {
        const { page, totalPages, total } = data.pagination;

        $("#lbPager").innerHTML = `
            <button type="button" class="acc-btn acc-btn--ghost acc-btn--small" data-lb="prev" ${page <= 1 ? "disabled" : ""}>قبلی</button>
            <span class="lb-pager__info">صفحه ${PulseUtil.number(page)} از ${PulseUtil.number(totalPages)} <small>(${PulseUtil.number(total)} بازیکن)</small></span>
            <button type="button" class="acc-btn acc-btn--ghost acc-btn--small" data-lb="next" ${page >= totalPages ? "disabled" : ""}>بعدی</button>
        `;
    }

    function renderError(error) {
        $("#lbList").innerHTML = `<div class="lb-empty">
            <span>📡</span>
            <p>${PulseUtil.escape(error.userMessage || PULSE_ERROR_MESSAGES.internal_error)}</p>
            <button type="button" class="acc-btn acc-btn--small" data-lb="refresh">تلاش دوباره</button>
        </div>`;
        $("#lbMe").innerHTML = "";
        $("#lbPager").innerHTML = "";
    }

    /* =========================================================
       LOADING A BOARD
    ========================================================= */

    async function load({ force = false } = {}) {
        if (!root()) return;
        if (!$("#lbList")) shell();

        const ticket = ++loadTicket;

        await ensureGames();
        if (ticket !== loadTicket) return;

        // A tab that no longer exists (a game was switched off)
        if (state.tab !== "global" && !state.games.some(game => game.slug === state.tab)) state.tab = "global";

        renderTabs();
        $("#lbList").innerHTML = skeletonRows();

        try {
            const data = await fetchBoard({ force });
            if (ticket !== loadTicket) return;

            state.data = data;
            state.loadedAt = Date.now();
            state.lastDrawnKey = cacheKey();

            renderSeason(data);
            renderList(data);
            renderMe(data);
            renderPager(data);
        } catch (error) {
            if (ticket !== loadTicket || error.code === "cancelled") return;

            // "Previous season" does not exist: go back to where we were
            if (error.code === "season_not_found") {
                state.lowestSeasonId = (state.seasonId ?? 0) + 1;
                state.seasonId = state.seasonId + 1 >= state.activeSeasonId ? null : state.seasonId + 1;
                PulseToast.info("فصل قبلی وجود ندارد.");
                return load();
            }
            renderError(error);
        }
    }

    /* =========================================================
       PLAYER CARD (public rank of any player)
    ========================================================= */

    async function showPlayer(username) {
        const panel = $("#lbPlayer");
        if (!panel) return;

        panel.hidden = false;
        panel.innerHTML = `<div class="lb-player__card"><div class="acc-skeleton"></div><div class="acc-skeleton"></div></div>`;

        try {
            const data = await PulseApi.get(`/users/${encodeURIComponent(username)}/rank`);
            const global = data.global;

            panel.innerHTML = `
                <div class="lb-player__card">
                    <button type="button" class="lb-player__close" data-lb="close-player" aria-label="بستن">×</button>
                    <div class="lb-player__hero">
                        <div class="acc-avatar-ring">${PulseAvatar.html(data.player.avatar, data.player.username, 64)}</div>
                        <strong dir="ltr">${PulseUtil.escape(data.player.username)}</strong>
                    </div>
                    ${global
                        ? `<div class="acc-global acc-global--compact">
                               <div class="acc-global__rank"><small>رتبه‌ی جهانی</small><strong>#${PulseUtil.number(global.rank)}</strong></div>
                               <div class="acc-global__cell"><small>امتیاز</small><strong>${PulseUtil.number(global.points)}</strong></div>
                               <div class="acc-global__cell"><small>بازی‌ها</small><strong>${PulseUtil.number(global.gamesPlayed)}</strong></div>
                           </div>`
                        : `<div class="acc-empty">هنوز امتیازی در فصل جاری ندارد.</div>`}
                    <div class="lb-player__games">
                        ${data.games.map(game => `
                            <div class="lb-player__game">
                                <span dir="auto">${PulseUtil.escape(game.title)}</span>
                                <b class="acc-mono">${game.rank ? `#${PulseUtil.number(game.rank)} · ${PulseUtil.number(game.bestScore)}` : "—"}</b>
                            </div>`).join("")}
                    </div>
                </div>
            `;
        } catch (error) {
            panel.innerHTML = `<div class="lb-player__card">
                <button type="button" class="lb-player__close" data-lb="close-player" aria-label="بستن">×</button>
                <p class="lb-empty">${PulseUtil.escape(error.userMessage)}</p>
            </div>`;
        }
    }

    /* =========================================================
       CLICKS
    ========================================================= */

    function onClick(event) {
        const target = event.target.closest("[data-lb]");
        if (!target) return;

        switch (target.dataset.lb) {
            case "tab":
                state.tab = target.dataset.slug;
                state.page = 1;
                load();
                break;
            case "prev":
                state.page = Math.max(1, state.page - 1);
                load();
                break;
            case "next":
                state.page += 1;
                load();
                break;
            case "refresh":
                cache.clear();
                load({ force: true });
                break;
            case "season-prev":
                state.seasonId = (state.data?.season?.id ?? state.activeSeasonId) - 1;
                state.page = 1;
                load();
                break;
            case "season-next": {
                const next = (state.data?.season?.id ?? 0) + 1;
                state.seasonId = next >= state.activeSeasonId ? null : next;
                state.page = 1;
                load();
                break;
            }
            case "player":
                showPlayer(target.dataset.username);
                break;
            case "close-player":
                $("#lbPlayer").hidden = true;
                break;
            case "login":
                PulseAccount.open("login");
                break;
            case "play":
                openWindow(target.dataset.app);
                break;
        }
    }

    /* =========================================================
       PUBLIC
    ========================================================= */

    /* Opens the app, optionally on the tab of one game */
    function open(slug) {
        if (slug) {
            state.tab = slug;
            state.page = 1;
        }
        openWindow("leaderboard");
    }

    function isOpen() {
        return document.getElementById("window-leaderboard")?.classList.contains("open");
    }

    function init() {
        const container = root();
        if (!container) return;

        container.addEventListener("click", onClick);

        // The window was opened (or opened again): draw it, refresh when the data is old
        window.addEventListener("pulse:window-opened", event => {
            if (event.detail.app !== "leaderboard") return;

            const stale = Date.now() - state.loadedAt > CACHE_SECONDS * 1000;
            if (!$("#lbList") || stale || state.data === null || cacheKey() !== state.lastDrawnKey) load();
        });

        // The "me" line depends on who is logged in
        window.addEventListener("pulse:auth-changed", () => {
            cache.clear();
            if (isOpen()) load({ force: true });
            else state.data = null;
        });

        // A new score was saved: the next look must not use old numbers
        window.addEventListener("pulse:score-saved", () => {
            cache.clear();
            state.data = null;
        });
    }

    init();

    return { open };
})();
