/* Game Launcher + admin app */
(() => {
    const GAMES = [
        { id: "game-snake", slug: "snake", name: "Retro Snake", icon: "🐍", max: "رکورد برتر ۱۰ + رکورد شخصی ۲ (روزانه) و ۴ سکه‌ی مرحله‌ای (یک‌بار)" },
        { id: "game-guess", slug: "cyber-guess", name: "Cyber Guess", icon: "🎯", max: "رکورد برتر ۱۰ + رکورد شخصی ۲ (روزانه)" },
        { id: "game-tictactoe", slug: null, name: "Tic-Tac-Toe", icon: "❌", max: "بدون سکه (فقط تفریح)" }
    ];
    GAMES.unshift(
        { id: "game-neon", slug: "neon-dash", name: "Neon Dash 3D", icon: "⚡", max: "فعلاً بدون سکه (فقط رکورد)" },
        { id: "", slug: null, name: "Core Surge", icon: "🔆", max: "" },
    );
    const $ = id => document.getElementById(id);
    const el = (tag, cls, text) => {
        const node = document.createElement(tag);
        if (cls) node.className = cls;
        if (text !== undefined) node.textContent = text;
        return node;
    };
    const fa = n => Number(n).toLocaleString("fa-IR");
    const time = s => `${fa(Math.floor(s / 3600))} ساعت و ${fa(Math.floor(s / 60) % 60)} دقیقه`;

    function launch(game) {
        const splash = el("div", "gl-splash");
        splash.append(el("b", "", game.icon), el("h1", "", game.name), el("i"));
        document.body.append(splash);
        setTimeout(() => { splash.remove(); openWindow(game.id); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 100 : 2200);
    }

    function renderLauncher() {
        PulseLibrary($("launcherBody"),
            id => { const game = GAMES.find(g => g.id === id); if (game) launch(game); },
            () => closeWindow($("window-launcher")));
    }

    async function renderAdmin(page = 1) {
        const root = $("adminBody");
        root.textContent = "…";
        try {
            const { items, total } = await PulseApi.get(`/admin/users?page=${page}`);
            const table = el("table", "gl-table");
            const row = (cells, tag = "td") => {
                const tr = el("tr");
                cells.forEach(c => tr.append(el(tag, "", c)));
                table.append(tr);
            };
            row(["کاربر", "ایمیل", "وضعیت", "نقش", "عضویت", "آخرین فعالیت", "سکه"], "th");
            const date = d => d ? new Date(d).toLocaleDateString("fa-IR") : "—";
            items.forEach(u => row([u.username, u.email, u.status, u.role, date(u.created_at), date(u.last_activity_at), fa(u.coins)]));
            root.textContent = "";
            root.append(el("p", "", `تعداد کاربران: ${fa(total)} — صفحه ${fa(page)}`), table);
            for (const [label, next, show] of [["قبلی", page - 1, page > 1], ["بعدی", page + 1, page * 50 < total]]) {
                if (!show) continue;
                const button = el("button", "gl-tab", label);
                button.onclick = () => renderAdmin(next);
                root.append(button);
            }
        } catch { root.textContent = "فقط ادمینِ واردشده دسترسی دارد."; }
    }

    addEventListener("pulse:window-opened", e => {
        if (e.detail.app === "launcher") renderLauncher();
        if (e.detail.app === "admin") renderAdmin();
    });

    // The admin icon appears only for admins (the server checks the role again)
    async function checkRole() {
        const icon = document.querySelector('.desktop-icon[data-app="admin"]');
        let role;
        try { const me = await PulseApi.get("/users/me"); role = (me.user || me).role; } catch { /* guest */ }
        if (icon) icon.style.display = role === "admin" ? "" : "none";
    }
    addEventListener("load", checkRole);
    addEventListener("focus", checkRole);
})();
