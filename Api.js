/* =========================================================
   PULSE OS - API LAYER
   One place for: public settings, requests to /api/v1, error texts,
   toast messages, avatars and the "who is logged in" state.

   Everything else (Account, Leaderboard, games) talks to the server
   ONLY through this file.
========================================================= */

/* =========================================================
   PUBLIC SETTINGS
   (Everything here is public. Never put a secret key in this file.)
========================================================= */

const PULSE_PUBLIC_CONFIG = {
    /*
       Cloudflare dashboard -> Turnstile -> your widget -> SITE KEY.
       This is the PUBLIC key. The secret key stays in Cloudflare (wrangler secret).
       While this is empty, the sign-up / resend / forgot-password forms
       explain that the human check is not configured yet.
    */
    turnstileSiteKey: "0x4AAAAAAGtSHQQSEjl104_R",

    apiBase: "/api/v1",
    requestTimeoutMs: 15000
};

/* =========================================================
   SMALL HELPERS
========================================================= */

const PulseUtil = {
    escape(value) {
        return String(value ?? "").replace(/[&<>"']/g, ch => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[ch]));
    },

    /* 12345 -> 12,345  (Latin digits: numbers use the JetBrains Mono look of the site) */
    number(value) {
        return Number(value ?? 0).toLocaleString("en-US");
    },

    date(isoText) {
        if (!isoText) return "—";
        const date = new Date(isoText);
        return Number.isNaN(date.getTime())
            ? "—"
            : date.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
    },

    /* 45 -> "۴۵ ثانیه", 130 -> "۳ دقیقه" */
    duration(seconds) {
        const secs = Math.max(1, Math.ceil(seconds));
        return secs < 60
            ? `${PulseUtil.number(secs)} ثانیه`
            : `${PulseUtil.number(Math.ceil(secs / 60))} دقیقه`;
    }
};

/* =========================================================
   ERROR TEXTS (backend codes -> Persian messages)
========================================================= */

const PULSE_FIELD_MESSAGES = {
    username: "نام کاربری باید ۳ تا ۲۰ کاراکتر باشد و فقط حروف انگلیسی، عدد و _ داشته باشد.",
    email: "ایمیل معتبر نیست (ایمیل‌های موقت پذیرفته نمی‌شوند).",
    password: "رمز عبور باید ۱۰ تا ۱۲۸ کاراکتر باشد، حرف و عدد داشته باشد و ساده یا شبیه نام کاربری نباشد.",
    newPassword: "رمز جدید باید ۱۰ تا ۱۲۸ کاراکتر باشد، حرف و عدد داشته باشد و ساده نباشد.",
    code: "کد تأیید باید ۶ رقم باشد.",
    avatar: "این آواتار معتبر نیست.",
    guess: "عدد باید بین ۱ تا ۵۰ باشد."
};

const PULSE_ERROR_MESSAGES = {
    network_error: "اتصال به سرور برقرار نشد. اینترنت خود را بررسی کنید.",
    timeout: "پاسخی از سرور نرسید. دوباره تلاش کنید.",
    rate_limited: "درخواست‌ها بیش از حد مجاز است.",
    captcha_failed: "تأیید «من ربات نیستم» انجام نشد. دوباره تلاش کنید.",
    captcha_not_configured: "تأیید «من ربات نیستم» هنوز روی سایت تنظیم نشده است.",
    username_taken: "این نام کاربری قبلاً گرفته شده است.",
    email_taken: "این ایمیل قبلاً ثبت شده است. وارد شوید یا رمز را بازیابی کنید.",
    invalid_credentials: "نام کاربری/ایمیل یا رمز عبور درست نیست.",
    email_not_verified: "ایمیل شما هنوز تأیید نشده است.",
    account_suspended: "این حساب تعلیق شده است.",
    invalid_code: "کد اشتباه است یا منقضی شده.",
    too_many_attempts: "تعداد تلاش‌های اشتباه زیاد بود. یک کد جدید بگیرید.",
    email_send_failed: "ارسال ایمیل ناموفق بود. چند دقیقه بعد دوباره تلاش کنید.",
    unauthorized: "برای این کار باید وارد شوید.",
    forbidden: "اجازه‌ی این کار را ندارید.",
    forbidden_origin: "درخواست از منبع نامعتبر ارسال شد.",
    session_not_found: "بازی منقضی شده است. دوباره شروع کنید.",
    session_expired: "زمان این بازی تمام شده است. دوباره شروع کنید.",
    session_already_used: "این دور بازی قبلاً بسته شده است.",
    concurrent_request: "لطفاً هر بار فقط یک حرکت بفرستید.",
    score_rejected: "این امتیاز پذیرفته نشد.",
    ranking_disabled: "این بازی جدول رتبه‌بندی ندارد.",
    user_not_found: "بازیکنی با این نام پیدا نشد.",
    season_not_found: "این فصل وجود ندارد.",
    game_not_found: "بازی پیدا نشد.",
    slug_taken: "بازی‌ای با این شناسه وجود دارد.",
    server_misconfigured: "سرور هنوز کامل تنظیم نشده است.",
    internal_error: "مشکلی در سرور پیش آمد. کمی بعد دوباره تلاش کنید.",
    body_too_large: "درخواست بیش از حد بزرگ است.",
    unsupported_media_type: "درخواست نامعتبر است."
};

class PulseApiError extends Error {
    constructor({ status, code, serverMessage, details }) {
        super(serverMessage || code);
        this.status = status;
        this.code = code;
        this.details = details || {};
    }

    get field() {
        return this.details.field || null;
    }

    get retryAfterSeconds() {
        return Number(this.details.retryAfterSeconds) || 0;
    }

    /* The text that is safe and friendly to show */
    get userMessage() {
        if (this.code === "validation_failed" && PULSE_FIELD_MESSAGES[this.field]) {
            return PULSE_FIELD_MESSAGES[this.field];
        }

        let text = PULSE_ERROR_MESSAGES[this.code];

        // An error the site does not know: show its code too, so the real cause can be found
        if (!text) text = `${PULSE_ERROR_MESSAGES.internal_error} (${this.status || "—"} · ${this.code})`;

        if (this.retryAfterSeconds > 0) {
            text += ` لطفاً ${PulseUtil.duration(this.retryAfterSeconds)} دیگر دوباره تلاش کنید.`;
        }
        return text;
    }
}

/* =========================================================
   REQUESTS
========================================================= */

const PulseApi = (() => {
    async function request(method, path, { body, query, signal } = {}) {
        let url = `${PULSE_PUBLIC_CONFIG.apiBase}${path}`;

        if (query) {
            const params = new URLSearchParams();
            Object.entries(query).forEach(([key, value]) => {
                if (value !== undefined && value !== null && value !== "") params.set(key, value);
            });
            const text = params.toString();
            if (text) url += `?${text}`;
        }

        // A request that takes too long is cancelled
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort("timeout"), PULSE_PUBLIC_CONFIG.requestTimeoutMs);
        if (signal) signal.addEventListener("abort", () => controller.abort("cancelled"), { once: true });

        let response;
        try {
            response = await fetch(url, {
                method,
                credentials: "same-origin",
                headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
                body: body !== undefined ? JSON.stringify(body) : undefined,
                signal: controller.signal
            });
        } catch (err) {
            const cancelled = controller.signal.aborted && controller.signal.reason === "cancelled";
            const timedOut = controller.signal.aborted && controller.signal.reason === "timeout";
            throw new PulseApiError({
                status: 0,
                code: cancelled ? "cancelled" : timedOut ? "timeout" : "network_error"
            });
        } finally {
            clearTimeout(timer);
        }

        let payload = null;
        try {
            payload = await response.json();
        } catch (err) {
            /* not JSON: handled below */
        }

        if (!response.ok || !payload || payload.ok !== true) {
            const error = new PulseApiError({
                status: response.status,
                code: payload?.error?.code || `http_${response.status}`,
                serverMessage: payload?.error?.message,
                details: payload?.error?.details
            });

            // The cookie is no longer valid: the whole interface must learn it
            if (error.code === "unauthorized") PulseAuth.expire();

            throw error;
        }

        return payload.data;
    }

    return {
        get: (path, options) => request("GET", path, options),
        post: (path, options) => request("POST", path, options),
        patch: (path, options) => request("PATCH", path, options)
    };
})();

/* =========================================================
   TOAST MESSAGES (small notes in the corner)
========================================================= */

const PulseToast = (() => {
    const ICONS = { success: "✓", error: "!", info: "i" };
    let host = null;

    function ensureHost() {
        if (host) return host;
        host = document.createElement("div");
        host.className = "p-toast-host";
        host.setAttribute("aria-live", "polite");
        document.body.appendChild(host);
        return host;
    }

    function show(message, { type = "info", duration = 4500 } = {}) {
        const container = ensureHost();

        // Never more than 4 at once
        while (container.children.length >= 4) container.firstElementChild.remove();

        const toast = document.createElement("div");
        toast.className = `p-toast p-toast--${type}`;
        toast.setAttribute("role", type === "error" ? "alert" : "status");
        toast.innerHTML = `
            <span class="p-toast__icon">${ICONS[type] || ICONS.info}</span>
            <span class="p-toast__text" dir="auto">${PulseUtil.escape(message)}</span>
        `;
        container.appendChild(toast);

        const close = () => {
            toast.classList.add("is-leaving");
            setTimeout(() => toast.remove(), 220);
        };
        toast.addEventListener("click", close);
        setTimeout(close, duration);
    }

    return {
        show,
        success: message => show(message, { type: "success" }),
        error: message => show(message, { type: "error", duration: 6000 }),
        info: message => show(message, { type: "info" })
    };
})();

/* =========================================================
   AVATARS (the 8 presets of the backend, drawn with CSS)
========================================================= */

const PulseAvatar = (() => {
    const PRESETS = {
        pulse: { emoji: "💓", from: "#22d3ee", to: "#d4af37" },
        wolf: { emoji: "🐺", from: "#94a3b8", to: "#38bdf8" },
        ghost: { emoji: "👻", from: "#c084fc", to: "#818cf8" },
        neo: { emoji: "🕶️", from: "#34d399", to: "#22d3ee" },
        orbit: { emoji: "🪐", from: "#f59e0b", to: "#ef4444" },
        nova: { emoji: "✨", from: "#fde047", to: "#f472b6" },
        cipher: { emoji: "🔐", from: "#38bdf8", to: "#6366f1" },
        ember: { emoji: "🔥", from: "#fb923c", to: "#e11d48" }
    };

    const FALLBACK = { from: "#22d3ee", to: "#d4af37" };

    /* "preset:wolf" -> "wolf" */
    function presetId(avatarUrl) {
        return typeof avatarUrl === "string" && avatarUrl.startsWith("preset:") ? avatarUrl.slice(7) : null;
    }

    function html(avatarUrl, username, size = 40) {
        const preset = PRESETS[presetId(avatarUrl)];
        const colors = preset || FALLBACK;
        const content = preset ? preset.emoji : PulseUtil.escape((username || "?").charAt(0).toUpperCase());

        return `<span class="p-avatar" style="--size:${Number(size)}px;--g1:${colors.from};--g2:${colors.to}" aria-hidden="true">${content}</span>`;
    }

    return { PRESETS, presetId, html };
})();

/* =========================================================
   WHO IS LOGGED IN
   The session itself is an HttpOnly cookie that JavaScript cannot see.
   This object only remembers the answer of /auth/session in memory.
   Every change fires the event  "pulse:auth-changed".
========================================================= */

const PulseAuth = (() => {
    let state = { status: "loading", user: null };   // loading | guest | authed
    let initPromise = null;

    function setState(status, user, reason) {
        state = { status, user };
        window.dispatchEvent(new CustomEvent("pulse:auth-changed", { detail: { status, user, reason } }));
    }

    /* Asked once when the site opens (1 request) */
    function init() {
        if (!initPromise) {
            initPromise = (async () => {
                try {
                    const data = await PulseApi.get("/auth/session");
                    if (data.authenticated) setState("authed", data.user, "init");
                    else setState("guest", null, "init");
                } catch (err) {
                    setState("guest", null, "offline");
                }
            })();
        }
        return initPromise;
    }

    async function login({ identifier, password }) {
        const data = await PulseApi.post("/auth/login", { body: { identifier, password } });
        setState("authed", data.user, "login");
        return data.user;
    }

    async function verifyEmail({ email, code }) {
        const data = await PulseApi.post("/auth/verify-email", { body: { email, code } });
        setState("authed", data.user, "verify");
        return data.user;
    }

    async function logout() {
        try {
            await PulseApi.post("/auth/logout");
        } finally {
            // Even if the network failed, this browser should look logged out
            setState("guest", null, "logout");
        }
    }

    /* After the profile was edited */
    function updateUser(user) {
        setState("authed", user, "profile");
    }

    /* The server said "unauthorized": the cookie expired or was closed elsewhere */
    function expire() {
        if (state.status !== "authed") return;
        setState("guest", null, "expired");
        PulseToast.error("نشست شما تمام شد. دوباره وارد شوید.");
    }

    return {
        init,
        login,
        verifyEmail,
        logout,
        updateUser,
        expire,
        get status() { return state.status; },
        get user() { return state.user; },
        isAuthed: () => state.status === "authed",
        isAdmin: () => state.status === "authed" && state.user?.role === "admin"
    };
})();

PulseAuth.init();
