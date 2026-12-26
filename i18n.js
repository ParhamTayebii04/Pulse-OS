/* =========================================================
   PULSE i18n: Persian / English for the whole site
   - the site is written in Persian (content) and English (OS chrome)
   - a dictionary translates both directions at runtime, so every window,
     toast and dynamic panel follows the chosen language
========================================================= */
(() => {
    "use strict";
    const KEY = "pulse-lang";
    let stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }
    const valid = stored === "fa" || stored === "en";
    let lang = valid ? stored : "fa";
    const D = window.PULSE_DICT || { faEn: {}, enFa: {} };
    const PERSIAN = /[\u0600-\u06FF]/;
    const norm = s => s.replace(/\s+/g, " ").trim();
    const digits = s => s.replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/،/g, ",");
    const keep = (s, out) => s.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a, b) => a + out + b);

    /* strings with interpolated values: [regex, builder(match, translate)] */
    const FA_EN = [
        [/^نتیجه‌ای برای «(.*)» پیدا نشد\.$/, m => `No results for “${m[1]}”.`],
        [/^بازگردانی (\S+) آیتم انجام شد\.$/, m => `Restored ${m[1]} item(s).`],
        [/^خوش آمدی (.+)!$/, m => `Welcome, ${m[1]}!`],
        [/^حساب فعال شد\. خوش آمدی (.+)!$/, m => `Account activated. Welcome, ${m[1]}!`],
        [/^عضو از (.+)$/, m => `Member since ${m[1]}`],
        [/^ارسال دوباره‌ی کد \((\S+) ثانیه\)$/, m => `Resend code (${m[1]}s)`],
        [/^(\S+) ثانیه$/, m => `${m[1]} seconds`],
        [/^(\S+) دقیقه$/, m => `${m[1]} minutes`],
        [/^(.*?)\s*لطفاً (.+) دیگر دوباره تلاش کنید\.$/, (m, t) => `${m[1] ? t(m[1]) + " " : ""}Please try again in ${t(m[2])}.`],
        [/^(\S+) بازی$/, m => `${m[1]} games`],
        [/^(\S+) امتیاز$/, m => `${m[1]} pts`],
        [/^صفحه (\S+) از (\S+)$/, m => `Page ${m[1]} of ${m[2]}`],
        [/^\((\S+) بازیکن\)$/, m => `(${m[1]} players)`],
        [/^رتبه‌بندی: (.+)$/, (m, t) => `Ranking: ${t(m[1])}`],
        [/^(.*\d.*) تا (.*\d.*)$/, m => `${m[1]} – ${m[2]}`],
        [/^از (.*\d.*)$/, m => `From ${m[1]}`],
        [/^(\S+) ساعت و (\S+) دقیقه$/, m => `${m[1]} h ${m[2]} min`],
        [/^تعداد کاربران: (\S+) — صفحه (\S+)$/, m => `Users: ${m[1]} — page ${m[2]}`]
    ];
    const EN_FA = [
        [/^ITEMS IN TRASH: (\d+) • SELECTED: (\d+)$/, m => `موارد سطل: ${m[1]} • انتخاب‌شده: ${m[2]}`],
        [/^(\d+) items?$/, m => `${m[1]} مورد`],
        [/^SAVED DATA: (.*)$/, m => `داده‌های ذخیره‌شده: ${m[1]}`],
        [/^(\d+) chars • (\d+) words$/, m => `${m[1]} کاراکتر • ${m[2]} کلمه`],
        [/^ATTEMPTS: (.+)$/, m => `تلاش‌ها: ${m[1]}`],
        [/^THEME: (.+)$/, (m, t) => `تم: ${t(m[1])}`],
        [/^VIEWPORT: (.+)$/, m => `نمای صفحه: ${m[1]}`],
        [/^BUILD: (.+)$/, m => `نسخه: ${m[1]}`],
        [/^Rank (#?\d+)$/, m => `رتبه ${m[1]}`],
        [/^Page (\d+) of (\d+)$/, m => `صفحه ${m[1]} از ${m[2]}`],
        [/^([^A-Za-z0-9]*)Delete (\d+) items to Recycle Bin$/, m => `${m[1]}انتقال ${m[2]} مورد به سطل بازیافت`],
        [/^SAVED SETTINGS & VFS: (.+)$/, m => `تنظیمات و فایل‌های ذخیره‌شده: ${m[1]}`],
        [/^This PC\s*›\s*(.+)$/, (m, t) => `این رایانه › ${t(m[1])}`],
        [/^Executed successfully\s*\((.+)\)$/, m => `با موفقیت اجرا شد (${m[1]})`],
        [/^ARCADE \/ (\d+)$/, m => `آرکید / ${m[1]}`],
        [/^STRATEGY \/ (\d+)$/, m => `استراتژی / ${m[1]}`],
        [/^NEURAL \/ (\d+)$/, m => `عصبی / ${m[1]}`],
        [/^IN DEVELOPMENT \/ (\d+)$/, m => `در حال توسعه / ${m[1]}`],
        [/^(\d+) TITLES IN LIBRARY$/, m => `${m[1]} بازی در کتابخانه`],
        [/^New Game (\d+)$/, m => `بازی جدید ${m[1]}`]
    ];

    function trFa(s, depth = 0) {
        const core = norm(s);
        if (D.faEn[core] !== undefined) return keep(s, D.faEn[core]);
        if (depth > 2) return s;
        for (const [re, build] of FA_EN) {
            const m = re.exec(core);
            if (m) return keep(s, build(m, x => trFa(x, depth + 1)));
        }
        return s;
    }
    function trEn(s, depth = 0) {
        const core = norm(s);
        if (D.enFa[core] !== undefined) return keep(s, D.enFa[core]);
        const lead = /^[^A-Za-z0-9\u0600-\u06FF]+/.exec(core);          // "📌 Pin to taskbar"
        if (lead && D.enFa[core.slice(lead[0].length)] !== undefined) return keep(s, lead[0] + D.enFa[core.slice(lead[0].length)]);
        if (depth > 2) return s;
        for (const [re, build] of EN_FA) {
            const m = re.exec(core);
            if (m) return keep(s, build(m, x => trEn(x, depth + 1)));
        }
        return s;
    }
    const translate = s => lang === "en"
        ? (PERSIAN.test(s) ? digits(trFa(s)) : s)
        : (PERSIAN.test(s) || !/[A-Za-z]/.test(s) ? s : trEn(s));

    /* ---------- DOM walking ---------- */
    const SKIP = "SCRIPT,STYLE,CODE,PRE,NOSCRIPT";
    const shown = new WeakMap();
    const ATTRS = ["placeholder", "aria-label", "title", "alt"];
    const skipped = el => !el || el.closest?.(SKIP) || el.closest?.("[data-no-i18n]");
    function doText(node) {
        if (shown.get(node) === node.data) return;
        if (skipped(node.parentElement) || node.parentElement.tagName === "TEXTAREA") return;
        const out = translate(node.data);
        if (out !== node.data) { node.data = out; }
        shown.set(node, node.data);
        if (lang === "fa" && PERSIAN.test(node.data)) node.parentElement?.classList.add("is-fa");
    }
    function doElement(el) {
        if (el.hasAttribute?.("data-en") && lang === "en" && !el.__enDone) {
            el.__enDone = true; el.innerHTML = el.getAttribute("data-en");
        }
        for (const a of ATTRS) {
            const v = el.getAttribute?.(a);
            if (!v || el["__t" + a] === v) continue;
            const out = translate(v);
            if (out !== v) el.setAttribute(a, out);
            el["__t" + a] = el.getAttribute(a);
        }
    }
    function walk(root) {
        if (root.nodeType === 3) return doText(root);
        if (root.nodeType !== 1 && root.nodeType !== 11) return;
        if (root.nodeType === 1) { if (skipped(root)) return; doElement(root); }
        const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        let n;
        while ((n = tw.nextNode())) {
            if (n.nodeType === 3) doText(n);
            else if (!skipped(n)) doElement(n);
        }
    }
    const roots = [], deferred = [];
    function observe(root) {
        if (roots.includes(root) || deferred.includes(root)) return;
        if (api.pending) { deferred.push(root); return; }   // keep the original text until a language is chosen
        roots.push(root);
        const mo = new MutationObserver(list => {
            for (const r of list) {
                if (r.type === "characterData") doText(r.target);
                else if (r.type === "attributes") { r.target.__tt = 0; doElement(r.target); }
                else r.addedNodes.forEach(walk);
            }
        });
        mo.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
        walk(root);
    }
    function applyAll() { roots.forEach(walk); }

    /* ---------- direction + chrome ---------- */
    function setAttrs() {
        const h = document.documentElement;
        h.setAttribute("lang", lang); h.setAttribute("data-lang", lang);
    }
    const css = document.createElement("style");
    css.textContent = `
:root{--font-code:"JetBrains Mono","Vazirmatn",ui-monospace,monospace}
html[data-lang="en"] [dir="rtl"]{direction:ltr!important;text-align:left!important}
html[data-lang="en"] [style*="text-align: right"],html[data-lang="en"] [style*="text-align:right"]{text-align:left!important}
html[data-lang="fa"] :where(h1,h2,h3,h4,p,li,label){unicode-bidi:plaintext}
html[data-lang="fa"] .is-fa{letter-spacing:0!important;text-transform:none!important;font-family:"IBM Plex Sans Arabic","Vazirmatn",Tahoma,sans-serif!important;font-weight:600;line-height:1.7}
html[data-lang="fa"] :is(h1,h2,h3,.window-title,.gu-kicker,.gu-big).is-fa{font-family:"Noto Kufi Arabic","IBM Plex Sans Arabic","Vazirmatn",sans-serif!important;font-weight:800}
html[data-lang="fa"] .gu-overlay *,html[data-lang="fa"] .nd-hud *,html[data-lang="fa"] .gu-pills *{letter-spacing:0!important;text-transform:none!important}
.lang-switch{position:relative;display:inline-flex;align-items:center;width:92px;height:36px;padding:0;border-radius:99px;border:1px solid rgba(212,175,55,.45);background:rgba(0,0,0,.35);cursor:pointer;flex:none;font:700 11px var(--font-code);color:var(--text-muted,#94a3b8);overflow:hidden}
.lang-switch span{flex:1;text-align:center;z-index:1;transition:color .25s}
.lang-switch i{position:absolute;top:3px;left:3px;width:42px;height:28px;border-radius:99px;background:linear-gradient(135deg,var(--gold,#d4af37),var(--gold-light,#f4d76b));transition:transform .28s cubic-bezier(.3,1.3,.5,1)}
.lang-switch[data-lang="en"] i{transform:translateX(44px)}
.lang-switch[data-lang="fa"] span:first-of-type,.lang-switch[data-lang="en"] span:last-of-type{color:#1a1300}
#pulseLangPick{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;background:radial-gradient(ellipse at 50% 30%,#10202a,#03060a 70%);color:#eaf4f5;font-family:"Vazirmatn","JetBrains Mono",sans-serif;transition:opacity .45s}
#pulseLangPick.is-out{opacity:0;pointer-events:none}
#pulseLangPick .lp-box{width:min(520px,100%);text-align:center}
#pulseLangPick .lp-brand{font:600 13px "JetBrains Mono",monospace;letter-spacing:.3em;color:#35d8dc;margin-bottom:22px}
#pulseLangPick .lp-brand b{color:#d4af37;font-weight:600}
#pulseLangPick h1{margin:0 0 6px;font-size:26px;font-weight:700}
#pulseLangPick p{margin:0 0 28px;color:#8a9aa2;font-size:14px}
#pulseLangPick .lp-row{display:grid;grid-template-columns:1fr 1fr;gap:14px}
#pulseLangPick button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:26px 10px;border-radius:16px;border:1px solid rgba(212,175,55,.35);background:linear-gradient(160deg,#121d26,#090e14);color:#fff;cursor:pointer;font:inherit;transition:transform .2s,border-color .2s,box-shadow .2s}
#pulseLangPick button:hover,#pulseLangPick button:focus-visible{transform:translateY(-3px);border-color:#d4af37;box-shadow:0 14px 40px #0009,0 0 30px #d4af3722;outline:0}
#pulseLangPick button b{font-size:28px;font-weight:700}
#pulseLangPick button small{color:#8a9aa2;font-size:12px}
@media(max-width:420px){#pulseLangPick .lp-row{grid-template-columns:1fr}#pulseLangPick button{padding:18px 10px}}`;
    document.head.appendChild(css);
    function loadFaFonts() {
        if (document.getElementById("pulseFaFonts")) return;
        const l = document.createElement("link");
        l.id = "pulseFaFonts"; l.rel = "stylesheet";
        l.href = "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@500;600;700&family=Noto+Kufi+Arabic:wght@700;800&display=swap";
        document.head.appendChild(l);
    }
    loadFaFonts();
    setAttrs();

    /* ---------- first-visit chooser ---------- */
    function chooser() {
        const o = document.createElement("div");
        o.id = "pulseLangPick"; o.setAttribute("data-no-i18n", ""); o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true");
        o.innerHTML = `<div class="lp-box"><div class="lp-brand">PULSE <b>OS</b></div>
            <h1>زبان خود را انتخاب کنید<br><span dir="ltr" style="font-size:20px;color:#8a9aa2;font-weight:500">Choose your language</span></h1>
            <p>می‌توانید بعداً از بخش Settings تغییرش دهید.<br><span dir="ltr">You can change it later in Settings.</span></p>
            <div class="lp-row"><button type="button" data-pick="fa"><b>فارسی</b><small>Persian</small></button><button type="button" data-pick="en"><b>English</b><small>انگلیسی</small></button></div></div>`;
        document.body.appendChild(o);
        o.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => {
            api.set(b.dataset.pick, { reload: false });
            o.classList.add("is-out"); setTimeout(() => o.remove(), 500);
        });
        o.querySelector("button")?.focus();
    }

    /* ---------- public API ---------- */
    const api = {
        pending: !valid,
        lang: () => lang,
        chosen: () => valid || !api.pending,
        L: (fa, en) => lang === "en" ? en : fa,
        observe,
        set(next, { reload = true } = {}) {
            if (next !== "fa" && next !== "en") return;
            const was = lang;
            try { localStorage.setItem(KEY, next); } catch (e) { /* ignore */ }
            lang = next; setAttrs();
            document.getElementById("langSwitch")?.setAttribute("data-lang", lang);
            if (api.pending) {
                api.pending = false;
                deferred.splice(0).forEach(observe);
                window.dispatchEvent(new CustomEvent("pulse:lang-chosen", { detail: { lang } }));
                return;
            }
            if (was === next) return;
            if (reload) {
                document.body.style.transition = "opacity .25s"; document.body.style.opacity = "0";
                setTimeout(() => location.reload(), 260);
            } else applyAll();
        }
    };
    window.PulseI18n = api;
    window.L = api.L;

    function init() {
        observe(document.documentElement);
        const sw = document.getElementById("langSwitch");
        if (sw) {
            sw.setAttribute("data-lang", lang);
            sw.onclick = () => api.set(lang === "fa" ? "en" : "fa");
        }
        if (api.pending) chooser();
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
