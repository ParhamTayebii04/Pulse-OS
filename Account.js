/* =========================================================
   PULSE OS - ACCOUNT APP
   One window ("Account") with these screens:
     logged out : login, register, verify email, forgot password, reset password
     logged in  : profile (overview / edit / security / admin)

   The screens are drawn by render*() functions. Clicks and submits are
   caught ONCE on the window body (event delegation), so nothing is bound twice.
========================================================= */

/* =========================================================
   TURNSTILE (human check)
   The Cloudflare script is loaded only when a form needs it.
========================================================= */

const PulseTurnstile = (() => {
    let scriptPromise = null;

    function loadScript() {
        if (window.turnstile) return Promise.resolve();

        if (!scriptPromise) {
            scriptPromise = new Promise((resolve, reject) => {
                const script = document.createElement("script");
                script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
                script.async = true;
                script.onload = resolve;
                script.onerror = () => {
                    scriptPromise = null;
                    reject(new Error("turnstile-load-failed"));
                };
                document.head.appendChild(script);
            });
        }
        return scriptPromise;
    }

    /*
       Draws the widget inside `container`.
       onToken(token) / onExpire() tell the form when it may submit.
       Returns { reset, remove } or null when the widget cannot be shown.
    */
    async function mount(container, { onToken, onExpire }) {
        container.innerHTML = "";

        if (!PULSE_PUBLIC_CONFIG.turnstileSiteKey) {
            container.innerHTML = `<div class="acc-note acc-note--warn">تأیید «من ربات نیستم» هنوز روی سایت تنظیم نشده است (Turnstile Site Key).</div>`;
            return null;
        }

        try {
            await loadScript();
        } catch (err) {
            container.innerHTML = `<div class="acc-note acc-note--warn">بارگذاری تأیید «من ربات نیستم» ممکن نشد. اینترنت یا فیلترشکن را بررسی کنید و دوباره باز کنید.</div>`;
            return null;
        }

        const widgetId = window.turnstile.render(container, {
            sitekey: PULSE_PUBLIC_CONFIG.turnstileSiteKey,
            theme: "dark",
            language: "fa",
            size: "flexible",
            callback: token => onToken(token),
            "expired-callback": () => onExpire(),
            "error-callback": () => onExpire()
        });

        return {
            // A token works only once, so the widget is renewed after every try
            reset() {
                onExpire();
                try { window.turnstile.reset(widgetId); } catch (err) { /* already gone */ }
            },
            remove() {
                try { window.turnstile.remove(widgetId); } catch (err) { /* already gone */ }
            }
        };
    }

    return { mount };
})();

/* =========================================================
   ACCOUNT APP
========================================================= */

const PulseAccount = (() => {

    const ICONS = {
        eye: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
        eyeOff: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
        pulse: `<svg viewBox="0 0 48 24" width="46" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="acc-orb__line" d="M1 13h9l4-10 6 20 5-14 3 4h19"/></svg>`
    };

    const state = {
        view: "login",          // login | register | verify | forgot | reset | profile
        tab: "overview",        // overview | edit | security | admin
        email: "",              // the email of the current verify / reset flow (only in memory)
        maskedEmail: "",
        identifier: "",         // login field prefill
        notice: null,           // { type, text } shown above the form
        resendUntil: 0,         // time (ms) when a new code may be requested
        statsLoadedAt: 0
    };

    let busy = false;
    let turnstile = null;       // the widget of the current screen
    let turnstileToken = null;
    let resendTimer = null;
    let loadToken = 0;          // makes late answers of old requests harmless

    const root = () => document.getElementById("accountBody");
    const $ = selector => root()?.querySelector(selector);

    /* =========================================================
       SMALL UI HELPERS
    ========================================================= */

    function field({ id, label, type = "text", autocomplete = "off", value = "", inputmode = "", maxlength = "", placeholder = "", toggle = false, hint = "" }) {
        return `
            <div class="acc-field" data-field="${id}">
                <label for="acc-${id}">${label}</label>
                <div class="acc-input-wrap">
                    <input id="acc-${id}" name="${id}" type="${type}" dir="ltr"
                           autocomplete="${autocomplete}" value="${PulseUtil.escape(value)}"
                           ${inputmode ? `inputmode="${inputmode}"` : ""}
                           ${maxlength ? `maxlength="${maxlength}"` : ""}
                           ${placeholder ? `placeholder="${placeholder}"` : ""}
                           spellcheck="false" autocapitalize="off">
                    ${toggle ? `<button type="button" class="acc-eye" data-action="toggle-password" data-target="${id}" aria-label="نمایش یا پنهان کردن رمز">${ICONS.eye}</button>` : ""}
                </div>
                <div class="acc-field-error" data-error-for="${id}" role="alert"></div>
                ${hint ? `<div class="acc-hint">${hint}</div>` : ""}
            </div>
        `;
    }

    function banner(type, text) {
        return `<div class="acc-banner acc-banner--${type}" role="${type === "error" ? "alert" : "status"}">${PulseUtil.escape(text)}</div>`;
    }

    function noticeHtml() {
        if (!state.notice) return "";
        const html = banner(state.notice.type, state.notice.text);
        state.notice = null;
        return html;
    }

    function setFieldError(id, message) {
        const slot = $(`[data-error-for="${id}"]`);
        const wrap = $(`[data-field="${id}"]`);
        if (slot) slot.textContent = message;
        if (wrap) wrap.classList.toggle("has-error", Boolean(message));
    }

    function clearErrors() {
        root()?.querySelectorAll("[data-error-for]").forEach(slot => { slot.textContent = ""; });
        root()?.querySelectorAll(".acc-field.has-error").forEach(el => el.classList.remove("has-error"));
        const slot = $("[data-form-banner]");
        if (slot) slot.innerHTML = "";
    }

    function showFormBanner(type, text) {
        const slot = $("[data-form-banner]");
        if (slot) slot.innerHTML = banner(type, text);
    }

    /* Puts a server error on the right field, or in the banner */
    function showApiError(error) {
        const message = error instanceof PulseApiError ? error.userMessage : PULSE_ERROR_MESSAGES.internal_error;
        const wanted = error.field && $(`[data-field="${error.field}"]`);

        if (wanted) setFieldError(error.field, message);
        else showFormBanner("error", message);
    }

    function setBusy(button, isBusy, busyText) {
        busy = isBusy;
        if (!button) return;

        if (isBusy) {
            button.dataset.label = button.innerHTML;
            button.innerHTML = `<span class="acc-spinner"></span><span>${busyText || "لطفاً صبر کنید…"}</span>`;
        } else if (button.dataset.label) {
            button.innerHTML = button.dataset.label;
        }

        // A form that needs the human check stays locked until a fresh token exists
        const waitsForHuman = !isBusy && button.hasAttribute("data-needs-human") && !turnstileToken;
        button.disabled = isBusy || waitsForHuman;
    }

    function val(id) {
        return ($(`#acc-${id}`)?.value || "").trim();
    }

    /* The first click asks "are you sure?", the second one (within 4 s) does it */
    function confirmThen(button, action) {
        if (button.dataset.armed === "1") {
            clearTimeout(Number(button.dataset.armTimer));
            button.dataset.armed = "";
            button.classList.remove("is-armed");
            button.innerHTML = button.dataset.original;
            action();
            return;
        }

        button.dataset.original = button.innerHTML;
        button.dataset.armed = "1";
        button.classList.add("is-armed");
        button.textContent = "مطمئنی؟ دوباره بزن";

        button.dataset.armTimer = String(setTimeout(() => {
            button.dataset.armed = "";
            button.classList.remove("is-armed");
            button.innerHTML = button.dataset.original;
        }, 4000));
    }

    /* =========================================================
       PASSWORD STRENGTH HINT (only advice; the server decides)
    ========================================================= */

    function passwordLevel(password) {
        if (!password) return 0;

        let points = 0;
        if (password.length >= 10) points++;
        if (password.length >= 14) points++;
        if (/[A-Za-z]/.test(password) && /[0-9]/.test(password)) points++;
        if (/[^A-Za-z0-9]/.test(password) || (/[a-z]/.test(password) && /[A-Z]/.test(password))) points++;

        return password.length < 10 ? Math.min(points, 1) : Math.max(1, points);
    }

    function meterHtml() {
        return `
            <div class="acc-meter" data-meter data-level="0" aria-hidden="true">
                <span></span><span></span><span></span><span></span>
                <em data-meter-text>—</em>
            </div>`;
    }

    function updateMeter(password) {
        const meter = $("[data-meter]");
        if (!meter) return;

        const level = passwordLevel(password);
        meter.dataset.level = String(level);
        meter.querySelector("[data-meter-text]").textContent = ["—", "ضعیف", "متوسط", "خوب", "قوی"][level];
    }

    /* =========================================================
       TURNSTILE FOR THE CURRENT SCREEN
    ========================================================= */

    function cleanupScreen() {
        if (turnstile) turnstile.remove();
        turnstile = null;
        turnstileToken = null;
        clearInterval(resendTimer);
        resendTimer = null;
    }

    async function mountTurnstile(onToken) {
        const container = $("[data-turnstile]");
        if (!container) return;

        const submit = $("[data-needs-human]");
        if (submit) submit.disabled = true;

        turnstile = await PulseTurnstile.mount(container, {
            onToken: token => {
                turnstileToken = token;
                if (submit) submit.disabled = false;
                if (onToken) onToken(token);
            },
            onExpire: () => {
                turnstileToken = null;
                if (submit) submit.disabled = true;
            }
        });
    }

    /* =========================================================
       RESEND COOLDOWN
    ========================================================= */

    function startCooldown(seconds) {
        state.resendUntil = Date.now() + seconds * 1000;
    }

    function tickResend() {
        const button = $("[data-resend]");
        if (!button) return;

        const left = Math.max(0, Math.ceil((state.resendUntil - Date.now()) / 1000));
        button.disabled = left > 0;
        button.textContent = left > 0
            ? `ارسال دوباره‌ی کد (${PulseUtil.number(left)} ثانیه)`
            : "ارسال دوباره‌ی کد";
    }

    function startResendTicker() {
        clearInterval(resendTimer);
        tickResend();
        resendTimer = setInterval(tickResend, 1000);
    }

    /* =========================================================
       SCREEN FRAME (hero + tabs)
    ========================================================= */

    function authFrame(activeTab, content) {
        const tabs = activeTab
            ? `<div class="acc-tabs" role="tablist">
                   <button type="button" role="tab" class="${activeTab === "login" ? "is-active" : ""}" data-action="goto" data-view="login">ورود</button>
                   <button type="button" role="tab" class="${activeTab === "register" ? "is-active" : ""}" data-action="goto" data-view="register">ثبت‌نام</button>
               </div>`
            : "";

        return `
            <div class="acc-hero">
                <div class="acc-orb">${ICONS.pulse}</div>
                <h2>PULSE <span>ID</span></h2>
                <p dir="rtl">یک حساب برای همه‌ی بازی‌ها و جدول رتبه‌بندی</p>
            </div>
            ${tabs}
            <div class="acc-card" dir="rtl">${content}</div>
            <p class="acc-guest-note" dir="rtl">بدون حساب هم می‌توانی همه‌ی بازی‌ها را بازی کنی. حساب فقط برای ثبت رکورد در جدول رتبه‌بندی است.</p>
        `;
    }

    function humanCheckBlock() {
        return `<div class="acc-human" data-turnstile></div>`;
    }

    /* =========================================================
       SCREENS: LOGGED OUT
    ========================================================= */

    function renderLogin() {
        root().innerHTML = authFrame("login", `
            ${noticeHtml()}
            <form data-form="login" novalidate>
                ${field({ id: "identifier", label: "نام کاربری یا ایمیل", autocomplete: "username", value: state.identifier })}
                ${field({ id: "password", label: "رمز عبور", type: "password", autocomplete: "current-password", toggle: true })}
                <div data-form-banner></div>
                <button type="submit" class="acc-btn acc-btn--primary">ورود</button>
            </form>
            <div class="acc-links">
                <button type="button" data-action="goto" data-view="forgot">رمز را فراموش کرده‌ام</button>
                <button type="button" data-action="goto" data-view="verify">کد تأیید دارم</button>
            </div>
        `);
        $("#acc-identifier")?.focus({ preventScroll: true });
    }

    function renderRegister() {
        root().innerHTML = authFrame("register", `
            ${noticeHtml()}
            <form data-form="register" novalidate>
                ${field({ id: "username", label: "نام کاربری (انگلیسی)", autocomplete: "username", maxlength: 20, hint: "۳ تا ۲۰ کاراکتر: حروف انگلیسی، عدد و _" })}
                ${field({ id: "email", label: "ایمیل", type: "email", autocomplete: "email", inputmode: "email", hint: "کد تأیید به این ایمیل می‌آید." })}
                ${field({ id: "password", label: "رمز عبور", type: "password", autocomplete: "new-password", toggle: true, hint: "حداقل ۱۰ کاراکتر، شامل حرف و عدد." })}
                ${meterHtml()}
                ${humanCheckBlock()}
                <div data-form-banner></div>
                <button type="submit" class="acc-btn acc-btn--primary" data-needs-human>ساخت حساب</button>
            </form>
        `);
        mountTurnstile();
    }

    function renderVerify() {
        const emailKnown = Boolean(state.email);

        root().innerHTML = authFrame(null, `
            <h3 class="acc-title">تأیید ایمیل</h3>
            ${noticeHtml()}
            <p class="acc-lead">
                ${emailKnown
                    ? `کد ۶ رقمی به <bdi dir="ltr" class="acc-mono">${PulseUtil.escape(state.maskedEmail || state.email)}</bdi> ارسال شد. (تا ۱۰ دقیقه معتبر است)`
                    : "ایمیل خود و کد ۶ رقمی را وارد کنید."}
            </p>
            <form data-form="verify" novalidate>
                ${emailKnown ? "" : field({ id: "email", label: "ایمیل", type: "email", autocomplete: "email", inputmode: "email" })}
                ${field({ id: "code", label: "کد تأیید", autocomplete: "one-time-code", inputmode: "numeric", maxlength: 6, placeholder: "······" })}
                <div data-form-banner></div>
                <button type="submit" class="acc-btn acc-btn--primary">تأیید و ورود</button>
            </form>
            <div class="acc-resend">
                <div data-turnstile></div>
                <button type="button" class="acc-btn acc-btn--ghost" data-resend data-action="resend">ارسال دوباره‌ی کد</button>
            </div>
            <div class="acc-links">
                <button type="button" data-action="goto" data-view="register">ایمیل را اشتباه زدم</button>
                <button type="button" data-action="goto" data-view="login">بازگشت به ورود</button>
            </div>
        `);

        $("#acc-code")?.focus({ preventScroll: true });
        startResendTicker();
    }

    function renderForgot() {
        root().innerHTML = authFrame(null, `
            <h3 class="acc-title">بازیابی رمز عبور</h3>
            <p class="acc-lead">ایمیل حساب را وارد کنید تا کد بازیابی برایتان ارسال شود.</p>
            <form data-form="forgot" novalidate>
                ${field({ id: "email", label: "ایمیل", type: "email", autocomplete: "email", inputmode: "email", value: state.email })}
                ${humanCheckBlock()}
                <div data-form-banner></div>
                <button type="submit" class="acc-btn acc-btn--primary" data-needs-human>ارسال کد بازیابی</button>
            </form>
            <div class="acc-links">
                <button type="button" data-action="goto" data-view="login">بازگشت به ورود</button>
            </div>
        `);
        mountTurnstile();
    }

    function renderReset() {
        root().innerHTML = authFrame(null, `
            <h3 class="acc-title">تعیین رمز جدید</h3>
            ${noticeHtml()}
            <form data-form="reset" novalidate>
                ${field({ id: "email", label: "ایمیل", type: "email", autocomplete: "email", inputmode: "email", value: state.email })}
                ${field({ id: "code", label: "کد بازیابی", autocomplete: "one-time-code", inputmode: "numeric", maxlength: 6, placeholder: "······" })}
                ${field({ id: "newPassword", label: "رمز عبور جدید", type: "password", autocomplete: "new-password", toggle: true, hint: "حداقل ۱۰ کاراکتر، شامل حرف و عدد." })}
                ${meterHtml()}
                <div data-form-banner></div>
                <button type="submit" class="acc-btn acc-btn--primary">تغییر رمز</button>
            </form>
            <div class="acc-links">
                <button type="button" data-action="goto" data-view="forgot">کد نرسید؟ دوباره درخواست بده</button>
                <button type="button" data-action="goto" data-view="login">بازگشت به ورود</button>
            </div>
        `);
        $("#acc-code")?.focus({ preventScroll: true });
    }

    /* =========================================================
       SCREENS: LOGGED IN
    ========================================================= */

    function renderProfile() {
        const user = PulseAuth.user;
        if (!user) return;

        const tabs = [
            ["overview", "آمار من"],
            ["edit", "پروفایل"],
            ["security", "امنیت"]
        ];
        if (PulseAuth.isAdmin()) tabs.push(["admin", "مدیریت"]);

        root().innerHTML = `
            <div class="acc-profile" dir="rtl">
                <div class="acc-profile__hero">
                    <div class="acc-avatar-ring">${PulseAvatar.html(user.avatar, user.username, 72)}</div>
                    <div class="acc-profile__meta">
                        <div class="acc-profile__name">
                            <bdi dir="ltr">${PulseUtil.escape(user.username)}</bdi>
                            <span class="acc-role acc-role--${user.role === "admin" ? "admin" : "user"}">${user.role === "admin" ? "ADMIN" : "PLAYER"}</span>
                        </div>
                        <div class="acc-profile__email" dir="ltr">${PulseUtil.escape(user.email)}</div>
                        <div class="acc-profile__since">عضو از ${PulseUtil.date(user.createdAt)}</div>
                    </div>
                    <button type="button" class="acc-btn acc-btn--ghost acc-btn--small" data-action="logout">خروج</button>
                </div>

                <div class="acc-tabs acc-tabs--profile" role="tablist">
                    ${tabs.map(([id, label]) => `<button type="button" role="tab" class="${state.tab === id ? "is-active" : ""}" data-action="tab" data-tab="${id}">${label}</button>`).join("")}
                </div>

                <div class="acc-tabbody" id="accTabBody"></div>
            </div>
        `;

        renderTab();
    }

    function renderTab() {
        const body = $("#accTabBody");
        if (!body) return;

        if (state.tab === "overview") renderOverview(body);
        else if (state.tab === "edit") renderEdit(body);
        else if (state.tab === "security") renderSecurity(body);
        else if (state.tab === "admin" && PulseAuth.isAdmin()) renderAdmin(body);
        else renderOverview(body);
    }

    /* ---------- overview: global rank + one card per game ---------- */

    async function renderOverview(body) {
        const ticket = ++loadToken;
        body.innerHTML = `<div class="acc-skeleton"></div><div class="acc-skeleton"></div><div class="acc-skeleton acc-skeleton--short"></div>`;

        let stats;
        try {
            stats = await PulseApi.get("/users/me/stats");
        } catch (err) {
            if (ticket !== loadToken) return;
            body.innerHTML = `${banner("error", err.userMessage)}<button type="button" class="acc-btn acc-btn--ghost" data-action="reload-tab">تلاش دوباره</button>`;
            return;
        }
        if (ticket !== loadToken) return;

        state.statsLoadedAt = Date.now();

        const global = stats.global;
        const hasPlays = stats.games.some(game => game.totalPlays > 0);

        const globalCard = global
            ? `<div class="acc-global">
                   <div class="acc-global__rank"><small>رتبه‌ی جهانی</small><strong>#${PulseUtil.number(global.rank)}</strong></div>
                   <div class="acc-global__cell"><small>امتیاز</small><strong>${PulseUtil.number(global.points)}</strong></div>
                   <div class="acc-global__cell"><small>بازی‌ها</small><strong>${PulseUtil.number(global.gamesPlayed)}</strong></div>
                   <div class="acc-global__season">${PulseUtil.escape(global.season.name)}</div>
               </div>`
            : `<div class="acc-empty">هنوز امتیازی در فصل جاری نداری. یک بازی رتبه‌دار انجام بده!</div>`;

        const gameCards = stats.games.map(game => `
            <div class="acc-game">
                <div class="acc-game__top">
                    <strong dir="auto">${PulseUtil.escape(game.title)}</strong>
                    <span class="acc-game__rank">${game.rank ? `#${PulseUtil.number(game.rank)}` : "—"}</span>
                </div>
                <div class="acc-game__row"><small>بهترین امتیاز</small><b class="acc-mono">${game.bestScore !== null ? PulseUtil.number(game.bestScore) : "—"}</b></div>
                <div class="acc-game__row"><small>تعداد بازی</small><b class="acc-mono">${PulseUtil.number(game.totalPlays)}</b></div>
                <button type="button" class="acc-btn acc-btn--ghost acc-btn--small" data-action="open-board" data-game="${PulseUtil.escape(game.game)}">جدول رتبه‌بندی</button>
            </div>`).join("");

        body.innerHTML = `
            ${globalCard}
            <div class="acc-games">${gameCards}</div>
            ${hasPlays ? "" : `<div class="acc-cta" dir="rtl">
                <span>برای ثبت اولین رکورد، یکی از بازی‌ها را شروع کن:</span>
                <div>
                    <button type="button" class="acc-btn acc-btn--small" data-action="play" data-app="game-snake">🐍 Snake</button>
                    <button type="button" class="acc-btn acc-btn--small" data-action="play" data-app="game-guess">🎯 Cyber Guess</button>
                </div>
            </div>`}
        `;
    }

    /* ---------- edit: avatar + username ---------- */

    function renderEdit(body) {
        const user = PulseAuth.user;
        const current = PulseAvatar.presetId(user.avatar);

        body.innerHTML = `
            <form data-form="profile" novalidate>
                <label class="acc-label">آواتار</label>
                <div class="acc-avatars" role="radiogroup" aria-label="آواتار">
                    ${Object.keys(PulseAvatar.PRESETS).map(id => `
                        <button type="button" role="radio" aria-checked="${id === current}" class="acc-avatar-option ${id === current ? "is-selected" : ""}" data-action="pick-avatar" data-avatar="${id}" title="${id}">
                            ${PulseAvatar.html(`preset:${id}`, user.username, 52)}
                        </button>`).join("")}
                </div>
                <input type="hidden" id="acc-avatar" value="${current || ""}">

                ${field({ id: "username", label: "نام کاربری", autocomplete: "username", value: user.username, maxlength: 20 })}
                <div data-form-banner></div>
                <button type="submit" class="acc-btn acc-btn--primary">ذخیره‌ی تغییرات</button>
            </form>
        `;
    }

    /* ---------- security: change password + sign out ---------- */

    function renderSecurity(body) {
        body.innerHTML = `
            <form data-form="password" novalidate>
                <h4 class="acc-subtitle">تغییر رمز عبور</h4>
                ${field({ id: "currentPassword", label: "رمز فعلی", type: "password", autocomplete: "current-password", toggle: true })}
                ${field({ id: "newPassword", label: "رمز جدید", type: "password", autocomplete: "new-password", toggle: true, hint: "با تغییر رمز، همه‌ی دستگاه‌های دیگر از حساب خارج می‌شوند." })}
                ${meterHtml()}
                <div data-form-banner></div>
                <button type="submit" class="acc-btn acc-btn--primary">تغییر رمز</button>
            </form>
            <div class="acc-danger-zone">
                <button type="button" class="acc-btn acc-btn--ghost" data-action="logout">خروج از این دستگاه</button>
            </div>
        `;
    }

    /* ---------- admin: seasons, users, games ---------- */

    async function renderAdmin(body) {
        const ticket = ++loadToken;

        body.innerHTML = `
            <div class="acc-admin">
                <section class="acc-admin__block">
                    <h4 class="acc-subtitle">فصل جدید</h4>
                    <p class="acc-hint">فصل فعلی بسته می‌شود و امتیازهای نهایی‌اش ثبت می‌ماند.</p>
                    <div class="acc-inline">
                        <input id="acc-seasonName" class="acc-input" dir="auto" placeholder="نام فصل، مثلاً Season 2" maxlength="60">
                        <button type="button" class="acc-btn acc-btn--small acc-btn--danger" data-action="admin-season">شروع فصل جدید</button>
                    </div>
                </section>

                <section class="acc-admin__block">
                    <h4 class="acc-subtitle">مدیریت کاربر</h4>
                    <div class="acc-inline">
                        <input id="acc-adminUser" class="acc-input" dir="ltr" placeholder="username" maxlength="20" autocomplete="off">
                        <select id="acc-adminUserAction" class="acc-input">
                            <option value="status:suspended">تعلیق حساب</option>
                            <option value="status:active">فعال‌سازی دوباره</option>
                            <option value="role:admin">ادمین کردن</option>
                            <option value="role:user">برداشتن ادمین</option>
                        </select>
                        <button type="button" class="acc-btn acc-btn--small acc-btn--danger" data-action="admin-user">اعمال</button>
                    </div>
                </section>

                <section class="acc-admin__block">
                    <h4 class="acc-subtitle">بازی‌ها</h4>
                    <div id="accAdminGames"><div class="acc-skeleton"></div></div>
                    <div class="acc-inline acc-inline--spaced">
                        <input id="acc-reactivateSlug" class="acc-input" dir="ltr" placeholder="slug بازی غیرفعال" maxlength="50">
                        <button type="button" class="acc-btn acc-btn--small acc-btn--ghost" data-action="admin-reactivate">فعال‌سازی</button>
                    </div>
                </section>
            </div>
        `;

        try {
            const data = await PulseApi.get("/games");
            if (ticket !== loadToken) return;

            $("#accAdminGames").innerHTML = data.games.map(game => `
                <div class="acc-admin__game">
                    <div><strong dir="auto">${PulseUtil.escape(game.title)}</strong><small dir="ltr">${PulseUtil.escape(game.slug)}</small></div>
                    <div class="acc-admin__actions">
                        <button type="button" class="acc-btn acc-btn--small acc-btn--ghost" data-action="admin-ranking" data-slug="${PulseUtil.escape(game.slug)}" data-ranked="${game.rankingEnabled}">
                            رتبه‌بندی: ${game.rankingEnabled ? "روشن" : "خاموش"}
                        </button>
                        <button type="button" class="acc-btn acc-btn--small acc-btn--danger" data-action="admin-deactivate" data-slug="${PulseUtil.escape(game.slug)}">غیرفعال</button>
                    </div>
                </div>`).join("");
        } catch (err) {
            if (ticket === loadToken) $("#accAdminGames").innerHTML = banner("error", err.userMessage);
        }
    }

    /* =========================================================
       SHOWING A SCREEN
    ========================================================= */

    function render() {
        const container = root();
        if (!container) return;

        cleanupScreen();

        // A logged-in user always sees the profile, a guest never does
        if (PulseAuth.isAuthed()) state.view = "profile";
        else if (state.view === "profile") state.view = "login";

        switch (state.view) {
            case "register": renderRegister(); break;
            case "verify": renderVerify(); break;
            case "forgot": renderForgot(); break;
            case "reset": renderReset(); break;
            case "profile": renderProfile(); break;
            default: renderLogin();
        }
    }

    function show(view, { notice = null } = {}) {
        state.view = view;
        state.notice = notice;
        render();
    }

    /* =========================================================
       FORM HANDLERS
    ========================================================= */

    /*
       Runs one request with the button in its "loading" look.
       The button and the busy flag are ALWAYS restored (even after an error
       or after the screen changed), so a form can never get stuck.
    */
    async function guarded(button, busyText, task) {
        setBusy(button, true, busyText);
        try {
            await task();
        } finally {
            setBusy(button, false);
        }
    }

    function onLogin(button) {
        const identifier = val("identifier");
        const password = $("#acc-password")?.value || "";

        if (!identifier) return setFieldError("identifier", "نام کاربری یا ایمیل را وارد کنید.");
        if (!password) return setFieldError("password", "رمز عبور را وارد کنید.");

        return guarded(button, "در حال ورود…", async () => {
            try {
                const user = await PulseAuth.login({ identifier, password });
                PulseToast.success(`خوش آمدی ${user.username}!`);
            } catch (error) {
                // Right password, but the email was never confirmed: go straight to the code screen
                if (error.code === "email_not_verified") {
                    state.email = error.details.email || (identifier.includes("@") ? identifier.toLowerCase() : "");
                    state.maskedEmail = "";
                    show("verify", { notice: { type: "info", text: "ایمیل شما هنوز تأیید نشده است. کد قبلی را وارد کنید یا کد جدید بگیرید." } });
                    return;
                }
                showApiError(error);
            }
        });
    }

    function onRegister(button) {
        const username = val("username");
        const email = val("email");
        const password = $("#acc-password")?.value || "";

        if (!username) return setFieldError("username", "نام کاربری را وارد کنید.");
        if (!email) return setFieldError("email", "ایمیل را وارد کنید.");
        if (!password) return setFieldError("password", "رمز عبور را وارد کنید.");
        if (!turnstileToken) return showFormBanner("error", "ابتدا تأیید «من ربات نیستم» را انجام دهید.");

        return guarded(button, "در حال ساخت حساب…", async () => {
            try {
                const result = await PulseApi.post("/auth/register", {
                    body: { username, email, password, turnstileToken }
                });
                state.email = email.toLowerCase();
                state.maskedEmail = result.email;
                startCooldown(result.resendAfterSeconds);
                show("verify", { notice: { type: "success", text: "حساب ساخته شد. برای فعال‌سازی، کد ایمیل را وارد کنید." } });
            } catch (error) {
                showApiError(error);
                turnstile?.reset();
            }
        });
    }

    function onVerify(button) {
        const email = state.email || val("email");
        const code = val("code");

        if (!email) return setFieldError("email", "ایمیل را وارد کنید.");
        if (!/^[0-9]{6}$/.test(code)) return setFieldError("code", PULSE_FIELD_MESSAGES.code);

        return guarded(button, "در حال بررسی…", async () => {
            try {
                const user = await PulseAuth.verifyEmail({ email: email.toLowerCase(), code });
                state.email = "";
                PulseToast.success(`حساب فعال شد. خوش آمدی ${user.username}!`);
            } catch (error) {
                showApiError(error);
                if (error.code === "too_many_attempts") state.resendUntil = 0;
                $("#acc-code")?.select();
            }
        });
    }

    async function onResend(button) {
        const email = state.email || val("email");
        if (!email) return setFieldError("email", "ابتدا ایمیل را وارد کنید.");

        // The server needs a human check for every new code: show the widget, send when solved
        button.disabled = true;
        await mountTurnstile(async token => {
            try {
                await PulseApi.post("/auth/resend-code", { body: { email: email.toLowerCase(), turnstileToken: token } });
                PulseToast.success("اگر حساب در انتظار تأیید باشد، کد جدید ارسال شد.");
                startCooldown(60);
            } catch (error) {
                showFormBanner("error", error.userMessage);
            } finally {
                turnstile?.remove();
                turnstile = null;
                const container = $("[data-turnstile]");
                if (container) container.innerHTML = "";
                startResendTicker();
            }
        });
    }

    function onForgot(button) {
        const email = val("email");
        if (!email) return setFieldError("email", "ایمیل را وارد کنید.");
        if (!turnstileToken) return showFormBanner("error", "ابتدا تأیید «من ربات نیستم» را انجام دهید.");

        return guarded(button, "در حال ارسال…", async () => {
            try {
                await PulseApi.post("/auth/forgot-password", { body: { email: email.toLowerCase(), turnstileToken } });
                state.email = email.toLowerCase();
                show("reset", { notice: { type: "info", text: "اگر این ایمیل ثبت شده باشد، کد بازیابی برایش ارسال شد." } });
            } catch (error) {
                showApiError(error);
                turnstile?.reset();
            }
        });
    }

    function onReset(button) {
        const email = val("email");
        const code = val("code");
        const newPassword = $("#acc-newPassword")?.value || "";

        if (!email) return setFieldError("email", "ایمیل را وارد کنید.");
        if (!/^[0-9]{6}$/.test(code)) return setFieldError("code", PULSE_FIELD_MESSAGES.code);
        if (!newPassword) return setFieldError("newPassword", "رمز جدید را وارد کنید.");

        return guarded(button, "در حال تغییر رمز…", async () => {
            try {
                await PulseApi.post("/auth/reset-password", { body: { email: email.toLowerCase(), code, newPassword } });
                state.identifier = email.toLowerCase();
                state.email = "";
                PulseToast.success("رمز عبور تغییر کرد.");
                show("login", { notice: { type: "success", text: "رمز تغییر کرد. با رمز جدید وارد شوید." } });
            } catch (error) {
                showApiError(error);
            }
        });
    }

    function onProfileSave(button) {
        const user = PulseAuth.user;
        const username = val("username");
        const avatar = $("#acc-avatar")?.value || "";

        const body = {};
        if (username && username !== user.username) body.username = username;
        if (avatar && `preset:${avatar}` !== user.avatar) body.avatar = avatar;

        if (Object.keys(body).length === 0) return showFormBanner("info", "چیزی برای ذخیره تغییر نکرده است.");

        return guarded(button, "در حال ذخیره…", async () => {
            try {
                const result = await PulseApi.patch("/users/me", { body });
                PulseAuth.updateUser(result.user);
                PulseToast.success("پروفایل ذخیره شد.");
            } catch (error) {
                showApiError(error);
            }
        });
    }

    function onPasswordChange(button) {
        const currentPassword = $("#acc-currentPassword")?.value || "";
        const newPassword = $("#acc-newPassword")?.value || "";

        if (!currentPassword) return setFieldError("currentPassword", "رمز فعلی را وارد کنید.");
        if (!newPassword) return setFieldError("newPassword", "رمز جدید را وارد کنید.");

        return guarded(button, "در حال تغییر…", async () => {
            try {
                await PulseApi.post("/users/me/password", { body: { currentPassword, newPassword } });
                PulseToast.success("رمز عبور تغییر کرد.");
                renderSecurity($("#accTabBody"));
            } catch (error) {
                showApiError(error);
            }
        });
    }

    /* Every <form data-form="..."> goes through this one function */
    async function onSubmit(event) {
        const form = event.target.closest("form[data-form]");
        if (!form) return;

        event.preventDefault();
        if (busy) return; // no double submit

        clearErrors();
        const button = form.querySelector('button[type="submit"]');

        switch (form.dataset.form) {
            case "login": return onLogin(button);
            case "register": return onRegister(button);
            case "verify": return onVerify(button);
            case "forgot": return onForgot(button);
            case "reset": return onReset(button);
            case "profile": return onProfileSave(button);
            case "password": return onPasswordChange(button);
        }
    }

    /* =========================================================
       CLICKS (every button uses data-action)
    ========================================================= */

    async function runAdmin(task, successText) {
        try {
            await task();
            PulseToast.success(successText);
        } catch (error) {
            PulseToast.error(error.userMessage || PULSE_ERROR_MESSAGES.internal_error);
        }
    }

    function onClick(event) {
        const target = event.target.closest("[data-action]");
        if (!target) return;

        const action = target.dataset.action;

        switch (action) {
            case "goto":
                // "I typed the wrong email": start the flow again
                if (target.dataset.view === "register") state.email = "";
                show(target.dataset.view);
                break;

            case "toggle-password": {
                const input = $(`#acc-${target.dataset.target}`);
                if (!input) break;
                const visible = input.type === "text";
                input.type = visible ? "password" : "text";
                target.innerHTML = visible ? ICONS.eye : ICONS.eyeOff;
                break;
            }

            case "resend":
                onResend(target);
                break;

            case "logout":
                PulseAuth.logout().then(() => PulseToast.info("از حساب خارج شدی."));
                break;

            case "tab":
                state.tab = target.dataset.tab;
                renderProfile();
                break;

            case "reload-tab":
                renderTab();
                break;

            case "pick-avatar": {
                $("#acc-avatar").value = target.dataset.avatar;
                root().querySelectorAll(".acc-avatar-option").forEach(option => {
                    const selected = option === target;
                    option.classList.toggle("is-selected", selected);
                    option.setAttribute("aria-checked", String(selected));
                });
                break;
            }

            case "open-board":
                if (typeof PulseLeaderboard !== "undefined") PulseLeaderboard.open(target.dataset.game);
                break;

            case "play":
                openWindow(target.dataset.app);
                break;

            /* ----- admin ----- */
            case "admin-season":
                confirmThen(target, () => {
                    const name = ($("#acc-seasonName")?.value || "").trim();
                    if (!name) return PulseToast.error("نام فصل را وارد کنید.");
                    runAdmin(() => PulseApi.post("/admin/seasons", { body: { name } }), "فصل جدید شروع شد.");
                });
                break;

            case "admin-user":
                confirmThen(target, () => {
                    const username = ($("#acc-adminUser")?.value || "").trim();
                    const [key, value] = ($("#acc-adminUserAction")?.value || "").split(":");
                    if (!username) return PulseToast.error("نام کاربری را وارد کنید.");
                    runAdmin(() => PulseApi.patch(`/admin/users/${encodeURIComponent(username)}`, { body: { [key]: value } }), "تغییر اعمال شد.");
                });
                break;

            case "admin-ranking":
                runAdmin(async () => {
                    await PulseApi.patch(`/admin/games/${encodeURIComponent(target.dataset.slug)}`, { body: { rankingEnabled: target.dataset.ranked !== "true" } });
                    renderAdmin($("#accTabBody"));
                }, "وضعیت رتبه‌بندی تغییر کرد.");
                break;

            case "admin-deactivate":
                confirmThen(target, () => runAdmin(async () => {
                    await PulseApi.patch(`/admin/games/${encodeURIComponent(target.dataset.slug)}`, { body: { status: "inactive" } });
                    renderAdmin($("#accTabBody"));
                }, "بازی غیرفعال شد."));
                break;

            case "admin-reactivate": {
                const slug = ($("#acc-reactivateSlug")?.value || "").trim();
                if (!slug) return PulseToast.error("slug بازی را وارد کنید.");
                runAdmin(async () => {
                    await PulseApi.patch(`/admin/games/${encodeURIComponent(slug)}`, { body: { status: "active" } });
                    renderAdmin($("#accTabBody"));
                }, "بازی فعال شد.");
                break;
            }
        }
    }

    /* Typing: password meter + auto-send of a finished 6 digit code */
    function onInput(event) {
        const input = event.target;

        if (input.id === "acc-password" || input.id === "acc-newPassword") {
            updateMeter(input.value);
        }

        if (input.id === "acc-code") {
            input.value = input.value.replace(/\D/g, "").slice(0, 6);
            if (input.value.length === 6 && !busy) input.closest("form")?.requestSubmit();
        }
    }

    /* =========================================================
       PUBLIC
    ========================================================= */

    function open(view) {
        if (view && !PulseAuth.isAuthed()) state.view = view;
        render();
        openWindow("account");
    }

    /* A guest tried something that needs an account */
    function requestLogin(message) {
        if (message) PulseToast.info(message);
        open("login");
    }

    function init() {
        const container = root();
        if (!container) return;

        container.addEventListener("click", onClick);
        container.addEventListener("submit", onSubmit);
        container.addEventListener("input", onInput);

        window.addEventListener("pulse:auth-changed", event => {
            const { status, reason } = event.detail;

            if (status === "authed") {
                state.view = "profile";
                state.tab = "overview";
            } else if (status === "guest" && (reason === "logout" || reason === "expired")) {
                state.view = "login";
                state.email = "";
            }
            render();
        });

        // The small account button next to the clock
        const chip = document.getElementById("userChip");
        const chipAvatar = document.getElementById("userChipAvatar");
        const chipName = document.getElementById("userChipName");

        function updateChip() {
            if (!chip) return;

            const authed = PulseAuth.isAuthed();
            chip.classList.toggle("is-authed", authed);

            if (authed) {
                const user = PulseAuth.user;
                chipAvatar.innerHTML = PulseAvatar.html(user.avatar, user.username, 24);
                chipName.textContent = user.username;
            } else {
                chipAvatar.textContent = "G";
                chipName.textContent = "Sign in";
            }
        }

        chip?.addEventListener("click", () => open());
        window.addEventListener("pulse:auth-changed", updateChip);
        updateChip();

        // Coming back to a profile that was open for a long time: refresh the numbers
        window.addEventListener("pulse:window-opened", event => {
            if (event.detail.app !== "account") return;
            if (PulseAuth.isAuthed() && state.tab === "overview" && Date.now() - state.statsLoadedAt > 30000) renderTab();
        });

        render();
    }

    init();

    return { open, requestLogin, show };
})();
