/* =========================================================
   PULSE OS - GAME LINK
   Connects the existing games to the server.

   Guests    : every game works exactly as before (no ranking).
   Logged in : Snake and Cyber Guess play in RANKED mode.
   Tic-Tac-Toe never talks to the server (it has no ranking).

   Ranked mode NEVER blocks a game: if the server cannot be reached,
   the player simply plays an unranked round.
========================================================= */

const PulseGameLink = (() => {

    const SNAKE_SLUG = "snake";
    const GUESS_SLUG = "cyber-guess";
    const START_TIMEOUT_MS = 3000;

    const snake = { sessionId: null, startedAt: 0 };
    const guess = { sessionId: null, practice: false, busy: false, lo: 1, hi: 50 };

    const $ = id => document.getElementById(id);

    /* =========================================================
       BADGES (RANKED / PRACTICE / GUEST)
    ========================================================= */

    function setBadge(element, kind, text) {
        if (!element) return;
        element.className = `gm-badge gm-badge--${kind}`;
        element.textContent = text;
    }

    function updateBadges() {
        const authed = PulseAuth.isAuthed();

        // Snake
        setBadge($("snakeModeBadge"), authed ? "ranked" : "guest",
            authed ? "RANKED • ثبت رکورد فعال" : "GUEST • برای ثبت رکورد وارد شو");

        // Cyber Guess
        const guessRanked = authed && !guess.practice;
        setBadge($("guessModeBadge"), guessRanked ? "ranked" : authed ? "practice" : "guest",
            guessRanked ? "RANKED" : authed ? "PRACTICE" : "GUEST • وارد شو");

        const toggle = $("guessModeBtn");
        if (toggle) {
            toggle.hidden = !authed;
            toggle.textContent = guess.practice ? "برگشت به حالت رتبه‌دار" : "حالت تمرین";
        }
    }

    /* =========================================================
       SMALL HELPERS
    ========================================================= */

    /* A start request must never hold the game back for long */
    function withTimeout(promise, ms) {
        return Promise.race([
            promise,
            new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), ms))
        ]);
    }

    function openBoard(slug) {
        if (typeof PulseLeaderboard !== "undefined") PulseLeaderboard.open(slug);
    }

    /* =========================================================
       SNAKE
       The window starts the game only after beforeSnakeStart() finished.
       The game announces itself with the events pulse:snake-start / -end.
    ========================================================= */

    function showSnakeBox(kind, html) {
        const box = $("snakeRankBox");
        if (!box) return;

        box.hidden = !html;
        box.className = `gm-rankbox gm-rankbox--${kind}`;
        box.innerHTML = html || "";
    }

    async function beforeSnakeStart() {
        snake.sessionId = null;
        showSnakeBox("info", "");

        if (!PulseAuth.isAuthed()) return;

        try {
            const data = await withTimeout(PulseApi.post(`/games/${SNAKE_SLUG}/start`, { body: {} }), START_TIMEOUT_MS);
            snake.sessionId = data.sessionId;
        } catch (error) {
            // Not ranked this round, but the game goes on
            if (error.code !== "unauthorized") {
                PulseToast.info("ثبت رکورد در این دور ممکن نشد؛ بازی بدون رتبه ادامه دارد.");
            }
        }
    }

    window.addEventListener("pulse:snake-start", () => {
        snake.startedAt = performance.now();
    });

    window.addEventListener("pulse:snake-end", async event => {
        const score = event.detail.score;
        const sessionId = snake.sessionId;
        snake.sessionId = null;

        if (score <= 0) return;

        // A guest: explain what is missing, with a way to fix it
        if (!sessionId) {
            if (!PulseAuth.isAuthed()) {
                showSnakeBox("info", `
                    <span>امتیاز ${PulseUtil.number(score)} ثبت نشد، چون وارد حساب نیستی.</span>
                    <button type="button" class="acc-btn acc-btn--small" data-gm="login">ورود / ثبت‌نام</button>`);
            }
            return;
        }

        showSnakeBox("info", `<span class="acc-spinner"></span><span>در حال ثبت امتیاز…</span>`);

        const durationMs = Math.max(0, Math.round(performance.now() - snake.startedAt));

        try {
            const result = await PulseApi.post(`/games/${SNAKE_SLUG}/submit-score`, {
                body: { sessionId, score, durationMs }
            });

            if (result.accepted) {
                window.dispatchEvent(new CustomEvent("pulse:score-saved", { detail: { game: SNAKE_SLUG } }));

                showSnakeBox("success", `
                    <strong>${result.isPersonalBest ? "🏆 رکورد شخصی جدید!" : "امتیاز ثبت شد"}</strong>
                    <span>امتیاز <b class="acc-mono">${PulseUtil.number(score)}</b> · رتبه‌ی تو <b class="acc-mono">#${PulseUtil.number(result.rank)}</b>
                    ${result.isPersonalBest ? "" : ` · بهترین تو <b class="acc-mono">${PulseUtil.number(result.bestScore)}</b>`}</span>
                    <button type="button" class="acc-btn acc-btn--small acc-btn--ghost" data-gm="board" data-slug="${SNAKE_SLUG}">جدول رتبه‌بندی</button>`);
            } else {
                // "flagged": saved for review, not ranked
                showSnakeBox("warn", `<span>امتیاز شما برای بررسی ثبت شد و فعلاً در جدول نمایش داده نمی‌شود.</span>`);
            }
        } catch (error) {
            showSnakeBox("error", `<span>${PulseUtil.escape(error.userMessage)}</span>`);
        }
    });

    $("snakeRankBox")?.addEventListener("click", handleBoxClick);

    function handleBoxClick(event) {
        const target = event.target.closest("[data-gm]");
        if (!target) return;

        if (target.dataset.gm === "login") PulseAccount.requestLogin();
        if (target.dataset.gm === "board") openBoard(target.dataset.slug);
    }

    /* =========================================================
       CYBER GUESS
       In ranked mode the server holds the secret number and judges every
       guess. The window only draws what the server says.
    ========================================================= */

    const ui = () => window.PulseGuessUI;

    function guessIsRanked() {
        return PulseAuth.isAuthed() && !guess.practice;
    }

    function resetGuessRound() {
        guess.sessionId = null;
        guess.lo = 1;
        guess.hi = 50;
    }

    /* The window calls this whenever a round is reset (also in practice mode) */
    function onGuessRoundReset() {
        resetGuessRound();
    }

    function updateRange(direction, value) {
        if (direction === "higher") guess.lo = Math.max(guess.lo, value + 1);
        else guess.hi = Math.min(guess.hi, value - 1);

        // The bar shows how much of the range is still possible
        const total = 49;
        const percent = Math.min(96, Math.max(6, 100 * (1 - (guess.hi - guess.lo) / total)));
        ui().setProximity(percent);
    }

    async function ensureGuessSession() {
        if (guess.sessionId) return;

        const data = await PulseApi.post(`/games/${GUESS_SLUG}/start`, { body: {} });
        guess.sessionId = data.sessionId;
        guess.lo = data.rules.min;
        guess.hi = data.rules.max;
    }

    function scheduleNextRound(delay = 3500) {
        setTimeout(() => ui().reset("SYSTEM RE-LOCKED • NEW PASSCODE READY"), delay);
    }

    async function guessSubmit(value) {
        if (guess.busy) return;
        guess.busy = true;

        try {
            await ensureGuessSession();

            const result = await PulseApi.post(`/games/${GUESS_SLUG}/action`, {
                body: { sessionId: guess.sessionId, guess: value }
            });

            ui().setAttempts(result.attemptsLeft);

            if (!result.finished) {
                const higher = result.result === "higher";
                ui().addProbe(value, higher ? "low" : "high");
                updateRange(result.result, value);
                ui().setMessage(
                    `${higher ? "↑ HIGHER" : "↓ LOWER"} • RANGE [${String(guess.lo).padStart(2, "0")} - ${String(guess.hi).padStart(2, "0")}]`,
                    higher ? "#38bdf8" : "#f472b6"
                );
                ui().animate("shake");
                return;
            }

            // The round is over: the server already saved the result
            if (result.result === "correct") {
                ui().addProbe(value, "hit");
                ui().setProximity(100);
                ui().setMessage(
                    `ACCESS GRANTED • SCORE ${result.score}${result.rank ? ` • RANK #${result.rank}` : ""}`,
                    "#34d399"
                );
                ui().animate("win");

                window.dispatchEvent(new CustomEvent("pulse:score-saved", { detail: { game: GUESS_SLUG } }));
                if (result.isPersonalBest) PulseToast.success("🏆 رکورد شخصی جدید در Cyber Guess!");
            } else {
                ui().addProbe(value, value < result.secret ? "low" : "high");
                ui().setMessage(`LOCKED OUT • PASSCODE WAS ${String(result.secret).padStart(2, "0")}`, "#fb7185");
                ui().animate("shake");
            }

            scheduleNextRound();
        } catch (error) {
            if (error.code === "concurrent_request" || error.code === "cancelled") return;

            // This round cannot go on (expired / closed elsewhere): start fresh
            if (["session_expired", "session_not_found", "session_already_used"].includes(error.code)) {
                ui().reset("SESSION ENDED • NEW PASSCODE READY");
                return;
            }

            ui().setMessage(error.userMessage, "#fb7185");
            ui().animate("shake");
        } finally {
            guess.busy = false;
        }
    }

    $("guessModeBtn")?.addEventListener("click", () => {
        guess.practice = !guess.practice;
        updateBadges();
        ui()?.reset(guess.practice ? "PRACTICE MODE • NOT RANKED" : "RANKED MODE • GOOD LUCK");
    });

    $("guessModeBadge")?.addEventListener("click", () => {
        if (!PulseAuth.isAuthed()) PulseAccount.requestLogin("برای ثبت رکورد، وارد حساب شو.");
    });

    $("snakeModeBadge")?.addEventListener("click", () => {
        if (!PulseAuth.isAuthed()) PulseAccount.requestLogin("برای ثبت رکورد، وارد حساب شو.");
    });

    /* =========================================================
       WHO IS LOGGED IN CHANGED
    ========================================================= */

    window.addEventListener("pulse:auth-changed", event => {
        snake.sessionId = null;
        guess.practice = false;
        updateBadges();

        // The first answer when the site opens changes nothing for a round
        if (event.detail.reason === "init") return;

        // A round that was running in the other mode must not continue
        if (ui()) ui().reset("MODE CHANGED • NEW PASSCODE READY");
    });

    updateBadges();

    return { beforeSnakeStart, guessIsRanked, guessSubmit, onGuessRoundReset, updateBadges };
})();
