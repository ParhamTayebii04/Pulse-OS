/* Neon Dash 3D (WebGL2) + two clicker games */
(() => {
    let ac;
    const hz = m => 440 * 2 ** ((m - 69) / 12);
    const beep = (f, d = .08, type = "square") => {
        if (PulseGameUI.isMuted()) return;
        ac ||= new AudioContext(); ac.resume();
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(.06, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d);
        o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
    };
    // Every game has its own song: [step player, tempo in 16th-notes per minute]
    const SONGS = {
        // Neon Dash: driving four-on-the-floor synthwave; the tempo climbs while you run
        neon: (s, n) => {
            const root = [55, 55, 65.4, 49][(s >> 4) % 4];
            if (s % 4 === 0) n(140, .16, "sine", .16, 40);
            if (s % 2) n(7000, .03, "square", .008); else n(root * 2, .14, "sawtooth", .035);
            if (s % 2 === 0) n(root * [8, 12, 16, 19, 16, 12, 9.5, 12][(s >> 1) % 8], .12, "triangle", .035);
        },
        // Snake: bouncy 8-bit chiptune
        snake: (s, n) => {
            const bar = (s >> 4) % 4, bass = [45, 41, 43, 40][bar], shift = [0, -4, -2, -5][bar];
            const mel = [69, 72, 76, 72, 74, 72, 69, 67, 69, 72, 76, 79, 76, 74, 72, 71];
            if (s % 4 === 0) n(hz(bass), .24, "triangle", .09);
            if (s % 2 === 0) n(hz(mel[s % 16] + shift), .1, "square", .028);
            if (s % 4 === 2) n(hz(bass + 12), .08, "square", .012);
            if (s % 8 === 4) n(9000, .04, "square", .006);
        },
        // Cyber Guess: dark suspense, a ticking clock and random data chirps
        guess: (s, n) => {
            const r = [0, 0, -2, -5][(s >> 5) % 4];
            if (s % 32 === 0) { n(hz(33 + r), 3.4, "sawtooth", .045); n(hz(45 + r), 3.4, "triangle", .04); }
            if (s % 16 === 0) [57, 60, 64].forEach(m => n(hz(m + r), 2.4, "sine", .022));
            if (s % 4 === 0) n(2200, .02, "square", .01);
            if (Math.random() < .14) n(hz(81 + [0, 3, 7, 10, 12][Math.floor(Math.random() * 5)]), .22, "sine", .03, hz(93));
        },
        // Tic-Tac-Toe: calm lo-fi chords and a soft beat
        ttt: (s, n) => {
            const ch = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]][(s >> 4) % 4];
            if (s % 16 === 0) ch.forEach(m => n(hz(m - 12), 2.6, "triangle", .03));
            if (s % 8 === 0) n(95, .28, "sine", .1, 45);
            if (s % 8 === 4) n(220, .06, "triangle", .02);
            if (s % 2 === 0 && Math.random() < .5) n(hz([72, 74, 76, 79, 81, 84][Math.floor(Math.random() * 6)]), .5, "sine", .035);
            if (s % 4 === 2) n(8000, .03, "square", .004);
        }
    };
    function music(song, tempo, alive) {
        let step = 0, timer;
        const note = (f, d, type, vol, end = f) => {
            if (PulseGameUI.isMuted()) return;
            ac ||= new AudioContext(); ac.resume();
            const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
            o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(end, t + d);
            g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
            o.connect(g).connect(ac.destination); o.start(); o.stop(t + d);
        };
        (function tick() {
            if (alive()) SONGS[song](step++, note);
            timer = setTimeout(tick, 15000 / tempo());
        })();
        return () => clearTimeout(timer);
    }
    // Server session: start when a run begins, submit when it ends
    function session(slug) {
        const t0 = Date.now(), id = PulseApi.post(`/games/${slug}/start`, { body: {} }).then(r => r.sessionId).catch(() => null);
        return async score => {
            const sessionId = await id;
            if (!sessionId) return { guest: true };
            try { return await PulseApi.post(`/games/${slug}/submit-score`, { body: { sessionId, score, durationMs: Date.now() - t0 } }); }
            catch { return { error: true }; }
        };
    }
    const open = id => !document.hidden && document.getElementById(`window-${id}`).classList.contains("open");
    const make = (tag, parent, cls, text = "") => {
        const n = parent.appendChild(document.createElement(tag));
        n.className = cls; n.textContent = text; return n;
    };

    function neonDash(root) {
        const coinImg = new Image();
        coinImg.src = "coin.png";
        const canvas = make("canvas", root, "ar-canvas"), coinLayer = make("canvas", root, "ar-coinlayer"), hud = make("div", root, "nd-hud"), pause = make("div", root, "nd-pause");
        hud.innerHTML = `<div><div class="nd-coin">${PulseGameUI.icons.coin}<b>0</b></div><div class="nd-sub">SCORE<b>0</b></div></div>
            <div><div class="nd-gauge"><svg viewBox="0 0 128 76"><path d="M10 68A54 54 0 0 1 118 68" fill="none" stroke="#1d2b33" stroke-width="9" stroke-linecap="round"/><path class="g" d="M10 68A54 54 0 0 1 118 68" fill="none" stroke="#35d8dc" stroke-width="9" stroke-linecap="round" stroke-dasharray="0 200" style="filter:drop-shadow(0 0 6px #35d8dc)"/></svg><b>0</b><small>SPEED</small></div><div class="nd-dist"><b>0</b>M</div></div>`;
        pause.innerHTML = "<div>PAUSED<small>Esc or tap to resume</small></div>"; pause.hidden = true;
        const q = s => hud.querySelector(s), shown = {};
        const put = (key, node, value) => { if (shown[key] !== value) { shown[key] = value; node.textContent = value; return true; } };
        function showHud(speed) {
            if (put("c", q(".nd-coin b"), s.energy) && s.energy) { const c = q(".nd-coin"); c.classList.remove("pop"); void c.offsetWidth; c.classList.add("pop"); }
            put("s", q(".nd-sub b"), score()); put("v", q(".nd-gauge b"), Math.round(speed * 4)); put("d", q(".nd-dist b"), Math.floor(s.dist));
            const k = Math.min(1, (speed - 14) / 18), g = q(".g");
            g.setAttribute("stroke-dasharray", `${Math.max(.01, k) * 169} 200`); g.setAttribute("stroke", k > .7 ? "#e5bd55" : "#35d8dc");
            pause.hidden = !paused;
        }
        const button = make("button", root, "gl-play ar-btn", "▶ Start");
        PulseGameUI.controls(root, [
            { keys: ["←", "→"], label: "Change lane", touch: "Swipe left / right" },
            { keys: ["↑"], label: "Jump", touch: "Swipe up" },
            { keys: ["↓"], label: "Slide", touch: "Swipe down" },
            { keys: ["Esc"], label: "Pause game" }
        ], { before: button });
        canvas.tabIndex = 0;
        const gl = canvas.getContext("webgl2");
        if (!gl) { hud.textContent = "WebGL2 is not available in this browser."; button.remove(); return; }
        const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + src); gl.compileShader(s); return s; };
        const prog = gl.createProgram();
        gl.attachShader(prog, shader(gl.VERTEX_SHADER, `in vec3 p,n; uniform vec3 pos,size; uniform float asp; out vec3 w,N; out float dist;
            void main(){ w=p*size+pos; N=n; vec3 v=w-vec3(0.,3.2,6.); dist=-v.z;
            gl_Position=vec4(v.x*1.7/asp, v.y*1.7+dist*.38, dist*1.002-.4, dist); }`));
        gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, `in vec3 w,N; in float dist; uniform vec4 col; uniform vec3 sky; uniform float glow,floorFx,off; out vec4 o;
            void main(){ vec3 c=col.rgb*(glow>0.?1.:.3+.7*max(dot(N,normalize(vec3(.4,.8,.5))),0.));
            if(floorFx>0.){ float lane=smoothstep(.06,0.,abs(abs(w.x)-1.)), row=smoothstep(.08,0.,abs(fract((w.z-off)/3.)-.5));
              c+=vec3(.13,.83,.93)*(lane+row*.4)+vec3(.83,.69,.22)*smoothstep(.1,0.,abs(abs(w.x)-3.)); }
            o=vec4(mix(c,sky,smoothstep(20.,75.,dist)), col.a); }`));
        gl.linkProgram(prog); gl.useProgram(prog);
        // One cube mesh is reused for everything
        const data = [];
        for (let axis = 0; axis < 3; axis++) for (const s of [-.5, .5]) for (const [a, b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
            const p = [0, 0, 0], n = [0, 0, 0];
            p[axis] = s; p[(axis + 1) % 3] = a / 2; p[(axis + 2) % 3] = b / 2; n[axis] = s * 2; data.push(...p, ...n);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        ["p", "n"].forEach((name, i) => { const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, i * 12); });
        const U = Object.fromEntries(["pos","size","asp","col","sky","glow","floorFx","off"].map(k => [k, gl.getUniformLocation(prog, k)]));
        const cyan = [.13,.83,.93], gold = [.95,.75,.2], pink = [1,.2,.5];
        const box = (p, s, c, glow = 0, floor = 0) => {
            gl.uniform3fv(U.pos, p); gl.uniform3fv(U.size, s); gl.uniform4f(U.col, ...c, 1); gl.uniform1f(U.glow, glow); gl.uniform1f(U.floorFx, floor);
            gl.drawArrays(gl.TRIANGLES, 0, 36);
            if (glow) { // cheap bloom: a bigger transparent shell, added on top
                gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
                gl.uniform3f(U.size, s[0] + .25, s[1] + .25, s[2] + .25); gl.uniform4f(U.col, ...c, .18); gl.drawArrays(gl.TRIANGLES, 0, 36);
                gl.disable(gl.BLEND); gl.depthMask(true);
            }
        };
        let s, raf = 0, last = 0, send, paused = false, stop;
        const fresh = () => ({ lane: 0, x: 0, y: 0, vy: 0, slide: 0, dist: 0, energy: 0, next: 25, items: [], sparks: [] });
        s = fresh();

        function act(a) {
            if (!raf || paused) return;
            if (a === "l" && s.lane > -1) s.lane--;
            if (a === "r" && s.lane < 1) s.lane++;
            if (a === "u" && s.y === 0) { s.vy = 9; s.slide = 0; beep(440); }
            if (a === "d") { s.slide = .7; s.vy = Math.min(s.vy, -9); beep(160); }
        }
        function spawn() {
            const free = Math.floor(Math.random() * 3) - 1, kind = {};
            for (const lane of [-1, 0, 1]) {
                if (lane === free || Math.random() > .75) continue;
                kind[lane] = ["jump", "duck", "wall"][Math.floor(Math.random() * 3)];
                s.items.push({ lane, z: -70, type: kind[lane] });
            }
            // Coins are rare and cost something: above a barrier (jump), under a beam (slide) or alone in the safe lane
            if (Math.random() < .5) {
                const pick = list => list[Math.floor(Math.random() * list.length)];
                const air = [-1, 0, 1].filter(l => kind[l] === "jump"), low = [-1, 0, 1].filter(l => kind[l] === "duck"), roll = Math.random();
                if (air.length && roll < .55) s.items.push({ lane: pick(air), z: -70, y: 2.5, type: "orb" });
                else if (low.length && roll < .8) s.items.push({ lane: pick(low), z: -70, y: .5, type: "orb" });
                else if (roll >= .8) s.items.push({ lane: free, z: -70, y: .9, type: "orb" });
            }
        }
        function update(dt) {
            const speed = Math.min(14 + s.dist / 60, 32), move = speed * dt;
            s.dist += move; s.next -= move;
            if (s.next <= 0) { spawn(); s.next = 14; }
            s.x += (s.lane * 2 - s.x) * Math.min(1, dt * 14);
            s.vy -= 25 * dt; s.y = Math.max(0, s.y + s.vy * dt); if (s.y === 0) s.vy = 0;
            s.slide = Math.max(0, s.slide - dt);
            for (const it of s.items) {
                it.z += move;
                if (it.done || Math.abs(it.z) > .7 || Math.abs(s.x - it.lane * 2) > 1) continue;
                if (it.type === "orb") {
                    const y = it.y ?? .9, reach = s.slide ? .85 : 1.9;
                    if (y < s.y - .25 || y > s.y + reach) continue;   // wrong height: the coin slips past
                    it.done = true; s.energy++; beep(880, .1, "sine");
                    for (let i = 0; i < 10; i++) s.sparks.push({ p: [s.x, 1, 0], v: [Math.random() * 6 - 3, Math.random() * 5, Math.random() * 4], t: .5 });
                } else if (it.type === "wall" || (it.type === "jump" && s.y < .9) || (it.type === "duck" && !s.slide)) return end();
            }
            s.items = s.items.filter(i => i.z < 6 && !(i.done));
            for (const k of s.sparks) { k.t -= dt; k.p = k.p.map((v, i) => v + k.v[i] * dt); }
            s.sparks = s.sparks.filter(k => k.t > 0);
        }
        const score = () => s.energy * 10;
        function draw() {
            const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 1.5);
            if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
            if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
            const theme = Math.floor(s.dist / 500) % 3, sky = [[.01,.03,.08],[.08,.02,.1],[.07,.05,.01]][theme];
            gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST);
            gl.clearColor(...sky, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.uniform1f(U.asp, w / h || 1); gl.uniform3fv(U.sky, sky); gl.uniform1f(U.off, s.dist % 3);
            box([0, -.55, -35], [6.4, 1, 85], [.02,.04,.08], 0, 1);
            for (let i = 0; i < 14; i++) for (const side of [-1, 1]) {
                const z = -((i * 6 - s.dist % 6)) + 2, seed = (i + Math.floor(s.dist / 6)) * 7 % 11, height = 3 + seed, x = side * (6 + seed % 3);
                box([x, height / 2 - 1, z], [2.5, height, 3], [.04,.07,.14]);
                box([x - side * 1.27, height / 2, z], [.05, .15, 2.4], seed % 2 ? cyan : gold, 1);
                if (i % 5 === 0 && side === 1 && theme) box([0, 5.2, z], [9, .12, .12], theme === 1 ? pink : gold, 1);
            }
            for (const it of s.items) {
                const x = it.lane * 2;
                if (it.type === "jump") box([x, .3, it.z], [1.6, .6, .4], pink, 1);
                if (it.type === "duck") box([x, 1.65, it.z], [1.7, .9, .4], cyan, 1);
                if (it.type === "wall") box([x, 1.2, it.z], [1.5, 2.4, .8], [.55,.1,.3]);
            }
            const low = s.slide ? .45 : 1, swing = s.y ? 0 : Math.sin(s.dist * 1.6) * .3;
            box([s.x, s.y + .85 * low, 0], [.6, .7 * low, .4], cyan);
            box([s.x, s.y + 1.45 * low, 0], [.4, .35 * low + .05, .4], gold, 1);
            for (const side of [-1, 1]) box([s.x + side * .18, s.y + .25 * low, side * swing], [.2, .5 * low, .2], [.8,.85,.9]);
            for (let i = 1; i < 5; i++) box([s.x, s.y + .7 * low, i * .45], [.12 / i, .12 / i, .3], cyan, 1);
            for (const k of s.sparks) box(k.p, [.08, .08, .08], gold, 1);
            drawCoins(w, h, dpr);
        }
        // Collectible coins are drawn as the real coin logo, projected with the same camera as the 3D scene
        function drawCoins(w, h, dpr) {
            const W = Math.round(w * dpr), H = Math.round(h * dpr);
            if (coinLayer.width !== W) coinLayer.width = W;
            if (coinLayer.height !== H) coinLayer.height = H;
            Object.assign(coinLayer.style, { left: canvas.offsetLeft + "px", top: canvas.offsetTop + "px", width: w + "px", height: h + "px" });
            const cc = coinLayer.getContext("2d");
            cc.setTransform(dpr, 0, 0, dpr, 0, 0); cc.clearRect(0, 0, w, h);
            if (!coinImg.complete || !coinImg.naturalWidth) return;
            const asp = w / h;
            for (const it of [...s.items].sort((p, q) => p.z - q.z)) {
                if (it.type !== "orb" || it.done) continue;
                const d = 6 - it.z, wy = (it.y ?? .9) + Math.sin(s.dist / 2 + it.z) * .1;
                if (d < 1) continue;
                const nx = (it.lane * 2 * 1.7 / asp) / d, ny = ((wy - 3.2) * 1.7 + d * .38) / d;
                const sx = (nx * .5 + .5) * w, sy = (1 - (ny * .5 + .5)) * h, r = (.95 * 1.7 / asp) / d * .5 * w / 2;
                const spin = Math.max(.2, Math.abs(Math.cos(s.dist / 1.4 + it.z * .7)));
                cc.globalAlpha = 1 - Math.min(1, Math.max(0, (d - 20) / 55));
                const glow = cc.createRadialGradient(sx, sy, r * .3, sx, sy, r * 2.2);
                glow.addColorStop(0, "rgba(255,210,90,.38)"); glow.addColorStop(1, "rgba(255,210,90,0)");
                cc.fillStyle = glow; cc.fillRect(sx - r * 2.3, sy - r * 2.3, r * 4.6, r * 4.6);
                cc.drawImage(coinImg, sx - r * spin, sy - r, r * 2 * spin, r * 2);
            }
            cc.globalAlpha = 1;
        }
        function loop(now) {
            if (!raf) return;
            raf = requestAnimationFrame(loop);
            const dt = Math.max(0, Math.min((now - last) / 1000, .05)); last = now;
            if (!open("game-neon")) paused = true;
            if (!paused) update(dt);
            draw();
            if (raf) showHud(Math.min(14 + s.dist / 60, 32));
        }
        async function end() {
            stop(); cancelAnimationFrame(raf); raf = 0; beep(70, .5, "sawtooth");
            showHud(14); pause.hidden = true; button.hidden = true;
            const final = score();
            const card = PulseGameUI.result(root, { title: "Run over", score: final, extra: { label: "Coins", value: s.energy }, reward: false, again: () => button.click(), onExit: () => { button.hidden = false; button.textContent = "▶ Start"; } });
            card.set(await send(final));
        }
        button.onclick = () => { s = fresh(); paused = false; send = session("neon-dash"); stop = music("neon", () => Math.min(105 + s.dist / 12, 185), () => !paused && open("game-neon")); button.hidden = true; canvas.focus(); last = performance.now(); raf = requestAnimationFrame(loop); beep(520); };
        const keys = { ArrowLeft: "l", a: "l", ArrowRight: "r", d: "r", ArrowUp: "u", " ": "u", ArrowDown: "d", s: "d" };
        canvas.onkeydown = e => {
            if (e.key === "Escape") paused = !paused;
            else if (keys[e.key]) act(keys[e.key]); else return;
            e.preventDefault(); e.stopPropagation();
        };
        let from;
        canvas.onpointerdown = e => { from = [e.clientX, e.clientY]; canvas.focus(); paused = false; };
        canvas.onpointerup = e => {
            if (!from) return;
            const dx = e.clientX - from[0], dy = e.clientY - from[1];
            if (Math.max(Math.abs(dx), Math.abs(dy)) > 25) act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : (dy > 0 ? "d" : "u"));
        };
        addEventListener("pulse:window-opened", e => { if (e.detail.app === "game-neon") requestAnimationFrame(draw); });
    }

    addEventListener("DOMContentLoaded", () => {
        const $ = id => document.getElementById(id);
        $("neonBody").classList.add("ar-root", "gu-host");
        neonDash($("neonBody"));

        // Music: Snake plays only while a round runs; the others while their window is open
        let snakeSong;
        addEventListener("pulse:snake-start", () => { snakeSong?.(); snakeSong = music("snake", () => 132, () => open("game-snake")); });
        addEventListener("pulse:snake-end", () => snakeSong?.());
        music("guess", () => 96, () => open("game-guess"));
        music("ttt", () => 76, () => open("game-tictactoe"));

        PulseGameUI.controls($("window-game-snake").querySelector(".window-content"), [
            { keys: ["↑", "←", "↓", "→"], label: "Steer", touch: null },
            { keys: ["W", "A", "S", "D"], label: "Also works", touch: null }
        ], { before: $("window-game-snake").querySelector(".snake-mobile-pad"), className: "gu-controls--snake" });
        PulseGameUI.controls($("window-game-tictactoe").querySelector(".window-content"), [
            { keys: ["Click"], label: "Place your X", touch: "Tap a cell" }
        ], { className: "gu-controls--float" });
        PulseGameUI.controls($("window-game-guess").querySelector(".window-content"), [
            { keys: ["0-9"], label: "Type a number", touch: "Type a number" },
            { keys: ["Enter"], label: "Send the guess", touch: "Tap HACK" }
        ], { className: "gu-controls--float" });

        for (const host of document.querySelectorAll("#neonBody, #window-game-snake .window-content, #window-game-tictactoe .window-content, #window-game-guess .window-content")) {
            host.classList.add("gu-host"); PulseGameUI.muteButton(host);
        }
    });
})();
