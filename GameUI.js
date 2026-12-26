/* Shared game UI: round-result card, coin and score graphics, mute button */
window.PulseGameUI = (() => {
    const I = {
        coin: '<img class="gu-ic gu-coinimg" src="coin.png" alt="" draggable="false">',
        trophy: '<svg class="gu-ic" viewBox="0 0 24 24" fill="none" stroke="#e5bd55" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v6a4 4 0 0 1-8 0z"/><path d="M8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8 20h8"/></svg>',
        medal: '<svg class="gu-ic" viewBox="0 0 24 24" fill="none" stroke="#35d8dc" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="14" r="5"/><path d="M9 9.500 7 3h4l1 3 1-3h4l-2 6.500"/></svg>',
        star: '<svg class="gu-ic" viewBox="0 0 24 24" fill="#e5bd55"><path d="m12 2.500 2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.300 6.100 20.500l1.200-6.500L2.500 9.400l6.600-.9z"/></svg>',
        apple: '<svg class="gu-ic" viewBox="0 0 24 24"><circle cx="12" cy="14" r="7" fill="#fb7185"/><path d="M12 7c0-2 1-3 3-3" stroke="#6ee7b7" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
        lock: '<svg class="gu-ic" viewBox="0 0 24 24" fill="none" stroke="#e5bd55" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
        on: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/></svg>',
        off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/></svg>'
    };
    const REASON = { personal_best: ["New best", "star"], global_record: ["World record", "trophy"], milestone: ["Milestone", "medal"] };
    const num = n => Number(n).toLocaleString("en-US");
    const el = (tag, cls, html = "") => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; return n; };

    let muted = false;
    const listeners = new Set();
    const isMuted = () => muted;
    function muteButton(host) {
        if (!host || host.querySelector(".gu-mute")) return;
        const b = el("button", "gu-mute", I.on);
        b.type = "button"; b.title = "Music on / off"; b.setAttribute("aria-label", "Music on / off");
        b.onclick = e => { e.stopPropagation(); muted = !muted; document.querySelectorAll(".gu-mute").forEach(x => x.innerHTML = muted ? I.off : I.on); listeners.forEach(f => f(muted)); };
        host.append(b);
    }

    function countUp(node, to) {
        const t0 = performance.now(), ms = Math.min(1400, 400 + to * 8);
        (function step(now) {
            const k = Math.min(1, (now - t0) / ms);
            node.textContent = num(Math.round(to * (1 - (1 - k) ** 3)));
            if (k < 1) requestAnimationFrame(step);
        })(t0);
    }
    function burst(host, html, count, cls) {
        for (let i = 0; i < count; i++) {
            const p = el("span", cls, html);
            p.style.setProperty("--dx", (Math.random() * 360 - 180) + "px");
            p.style.setProperty("--dy", (-120 - Math.random() * 180) + "px");
            p.style.setProperty("--r", (Math.random() * 720 - 360) + "deg");
            p.style.animationDelay = Math.random() * .35 + "s";
            host.append(p); setTimeout(() => p.remove(), 2200);
        }
    }
    const tile = (icon, label, value = "") => {
        const t = el("div", "gu-tile", `${icon}<small>${label}</small><b>${value}</b>`);
        if (!value) t.classList.add("is-wait");
        return t;
    };
    const setTile = (t, value, hot) => { t.classList.remove("is-wait"); t.querySelector("b").textContent = value; t.classList.toggle("is-hot", !!hot); };

    /* opts: { score, title, extra:{label,value}, reward:true, again, board } */
    function result(host, opts) {
        host.classList.add("gu-host");
        host.querySelector(".gu-overlay")?.remove();
        const o = el("div", "gu-overlay"), card = el("div", "gu-card");
        const ribbon = el("div", "gu-ribbon", I.star + "<span>New personal best</span>"); ribbon.hidden = true;
        const big = el("div", "gu-big", `<b>0</b><small>${opts.unit || "points"}</small>`);
        const tiles = el("div", "gu-tiles");
        const tExtra = opts.extra && tile(I[opts.extra.icon || "coin"], opts.extra.label, num(opts.extra.value));
        const tBest = tile(I.trophy, "Best"), tRank = tile(I.medal, "Rank"), tCoin = opts.reward === false ? null : tile(I.coin, "Reward");
        tiles.append(...(opts.plain ? [tExtra] : [tExtra, tBest, tRank, tCoin]).filter(Boolean));
        const chips = el("div", "gu-chips"), actions = el("div", "gu-actions");
        const again = el("button", "gu-btn gu-btn--main", "Play again");
        again.onclick = () => { close(); opts.again?.(); };
        actions.append(again);
        const exit = el("button", "gu-btn gu-btn--ghost", "Exit game");
        exit.onclick = () => { close(); opts.onExit?.(); const w = host.closest(".app-window"); if (w && window.closeWindow) window.closeWindow(w); };
        actions.append(exit);
        card.append(el("div", "gu-kicker", opts.title || "Round complete"), ribbon, big, tiles, chips, actions);
        o.append(card); host.append(o);
        requestAnimationFrame(() => o.classList.add("is-in"));
        countUp(big.querySelector("b"), opts.score);
        function close() { o.classList.remove("is-in"); setTimeout(() => o.remove(), 250); }
        const api = {
            close,
            guest() {
                tiles.querySelectorAll(".is-wait").forEach(t => t.remove());
                const cta = el("div", "gu-cta", `${I.lock}<span>Sign in to save this score, climb the ranks and earn coins</span>`);
                const b = el("button", "gu-btn", "Sign in"); b.onclick = () => window.PulseAccount?.requestLogin();
                cta.append(b); tiles.after(cta);
            },
            fail() { tiles.querySelectorAll(".is-wait").forEach(t => setTile(t, "—")); },
            set(r) {
                if (!r || r.guest) return api.guest();
                if (r.error) return api.fail();
                if (r.accepted === false) { [tBest, tRank, tCoin].filter(Boolean).forEach(t => setTile(t, "Under review")); return; }
                setTile(tBest, num(r.bestScore ?? opts.score)); setTile(tRank, r.rank ? "#" + num(r.rank) : "—", r.rank && r.rank <= 3);
                const coins = r.coins || [], sum = coins.reduce((a, c) => a + c.amount, 0);
                if (tCoin) setTile(tCoin, sum ? "+" + sum : "0", sum > 0);
                for (const c of coins) {
                    const [text, icon] = REASON[c.reason] || ["Bonus", "coin"];
                    chips.append(el("span", "gu-chip", `${I[icon]}${text}<b>+${c.amount}</b>`));
                }
                if (sum) burst(card, I.coin, Math.min(18, 6 + sum * 2), "gu-fly");
                if (r.isPersonalBest) { ribbon.hidden = false; burst(card, "", 30, "gu-conf"); card.querySelectorAll(".gu-conf").forEach(c => c.style.background = ["#e5bd55", "#35d8dc", "#fb7185", "#a78bfa"][Math.floor(Math.random() * 4)]); }
                if (r.rank && opts.board) { const b = el("button", "gu-btn", "Leaderboard"); b.onclick = opts.board; actions.append(b); }
            }
        };
        return api;
    }
    /* Controls bar: keycaps on a keyboard, gestures on a touch screen.
       spec: [{ keys: ["←", "→"], label: "Change lane", touch: "Swipe left / right" | null }] */
    const SWIPE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V5.500a1.500 1.500 0 0 1 3 0V11m0-1.500a1.500 1.500 0 0 1 3 0V11m0-.5a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.700L4 14.500a1.500 1.500 0 0 1 2.400-1.800L9 15"/></svg>';
    function controls(host, spec, { before = null, className = "" } = {}) {
        host.querySelector(":scope > .gu-controls")?.remove();
        const bar = el("div", "gu-controls " + className);
        for (const g of spec) {
            const keys = el("div", "gu-ctl gu-on-key", g.keys.map(k => `<kbd class="gu-key">${k}</kbd>`).join("") + `<small>${g.label}</small>`);
            bar.append(keys);
            if (g.touch) bar.append(el("div", "gu-ctl gu-on-touch", `<span class="gu-swipe">${SWIPE}</span><small>${g.touch}</small>`));
        }
        before ? host.insertBefore(bar, before) : host.append(bar);
        return bar;
    }
    return { result, controls, muteButton, isMuted, onMute: f => listeners.add(f), icons: I };
})();
