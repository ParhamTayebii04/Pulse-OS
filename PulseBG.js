/* =========================================================
   PULSE OS - EKG WAVE & PARTICLE MATRIX BACKGROUND
   LIGHT-ON-CPU EDITION

   What changed (all of this was the CPU cost before):
   1. The EKG line is drawn ONLY ONCE, as a strip of repeated cycles.
      The movement is a browser animation (GPU), so JavaScript does no
      work for the heartbeat line at all, 60 times per second no more.
   2. Particle glow is a pre-rendered sprite (no shadowBlur per particle).
   3. The connection lines are grouped by opacity: 5 strokes per frame
      instead of hundreds.
   4. The particles run at 30 FPS, use real time (same speed on every
      screen) and everything sleeps when the background is switched off.
========================================================= */

(function pulseBackground() {

    const canvas = document.getElementById("pulseCanvas");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    /* =========================================================
       SETTINGS
    ========================================================= */

    const CONFIG = {
        targetFps: 30,

        // particles
        particleCountDesktop: 65,
        particleCountMobile: 32,
        linkDistance: 130,
        linkOpacity: 0.18,
        linkLevels: 5,
        mouseRadius: 150,

        // EKG
        ekgWaveLength: 450,   // one full heartbeat cycle, in px
        ekgSpeed: 11.7,       // px per second (same speed as the old version)
        ekgHeight: 240,       // height of the strip that contains the wave
        ekgStep: 3            // px between two points of the line
    };

    const FRAME_INTERVAL = 1000 / CONFIG.targetFps;

    /* =========================================================
       STATE
    ========================================================= */

    let width = 0;
    let height = 0;
    let pixelRatio = 1;

    const particles = [];
    const mouse = { x: null, y: null };

    let lastFrameTime = 0;

    // The heartbeat line lives in its own element (see buildEkgStrip)
    let ekgElement = null;
    let ekgCanvas = null;
    let ekgAnimation = null;

    // Pre-rendered glowing dots
    const glowSprites = {};

    // Reused every frame, so no new arrays are created while animating
    const linkBuckets = Array.from({ length: CONFIG.linkLevels }, () => []);

    /* =========================================================
       SMALL HELPERS
    ========================================================= */

    function createCanvas(logicalWidth, logicalHeight) {
        const element = document.createElement("canvas");
        element.width = Math.ceil(logicalWidth * pixelRatio);
        element.height = Math.ceil(logicalHeight * pixelRatio);

        const context = element.getContext("2d");
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        return { element, context };
    }

    function getParticleCount() {
        return window.innerWidth < 768
            ? CONFIG.particleCountMobile
            : CONFIG.particleCountDesktop;
    }

    /* =========================================================
       EKG WAVE SHAPE
       Offset (px) from the center line, for a position inside one cycle
    ========================================================= */

    function getPulseOffset(position) {
        if (position > 160 && position < 180) return -10;
        if (position >= 180 && position < 192) return 60;  // heartbeat spike
        if (position >= 192 && position < 204) return -30;
        if (position >= 204 && position < 235) return 6;
        return 0;
    }

    /* =========================================================
       PRE-RENDERED GRAPHICS (built only on start and on resize)
    ========================================================= */

    /*
       The heartbeat line, drawn once.

       - The strip is wider than the screen and contains the same cycle over
         and over (it starts one cycle to the left of the screen).
       - The browser slides it exactly one cycle to the left, forever.
         After one cycle the picture is identical to the start, so the loop
         has no visible jump.
       - The fade at the left and right edge is a CSS mask.
    */
    function buildEkgStrip() {
        const cycle = CONFIG.ekgWaveLength;

        // Must be a whole number of cycles and cover: 1 hidden cycle + screen + 1 sliding cycle
        const stripWidth = Math.ceil((width + cycle * 2) / cycle) * cycle;
        const centerY = CONFIG.ekgHeight / 2;

        // Create the element only once
        if (!ekgElement) {
            ekgElement = document.createElement("div");
            ekgElement.id = "pulseEkgLine";
            ekgElement.setAttribute("aria-hidden", "true");
            ekgElement.style.cssText = `
                position: fixed;
                left: 0;
                width: 100%;
                height: ${CONFIG.ekgHeight}px;
                top: calc(50% - ${CONFIG.ekgHeight / 2}px);
                overflow: hidden;
                pointer-events: none;
                z-index: 0;

                -webkit-mask-image: linear-gradient(to right, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.8) 30%, #000 50%, rgba(0,0,0,0.8) 70%, rgba(0,0,0,0.35) 100%);
                mask-image: linear-gradient(to right, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.8) 30%, #000 50%, rgba(0,0,0,0.8) 70%, rgba(0,0,0,0.35) 100%);
            `;

            ekgCanvas = document.createElement("canvas");
            ekgCanvas.style.cssText = "position:absolute; top:0; will-change:transform;";
            ekgElement.appendChild(ekgCanvas);

            // Sits right after the particle canvas, so it is drawn above it
            canvas.insertAdjacentElement("afterend", ekgElement);
        }

        const strip = createCanvas(stripWidth, CONFIG.ekgHeight);
        const sctx = strip.context;

        function tracePath() {
            sctx.beginPath();
            for (let x = 0; x <= stripWidth; x += CONFIG.ekgStep) {
                const y = centerY + getPulseOffset(x % cycle);
                if (x === 0) sctx.moveTo(x, y);
                else sctx.lineTo(x, y);
            }
        }

        // Soft glow layer
        tracePath();
        sctx.lineWidth = 7;
        sctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
        sctx.shadowBlur = 22 * pixelRatio; // shadow size is not scaled by the transform
        sctx.shadowColor = "rgba(34, 211, 238, 0.45)";
        sctx.stroke();

        // Sharp main line
        tracePath();
        sctx.lineWidth = 1.5;
        sctx.strokeStyle = "rgba(34, 211, 238, 0.85)";
        sctx.shadowBlur = 6 * pixelRatio;
        sctx.shadowColor = "#22d3ee";
        sctx.stroke();

        // Put the finished strip into the element's canvas
        ekgCanvas.width = strip.element.width;
        ekgCanvas.height = strip.element.height;
        ekgCanvas.style.width = `${stripWidth}px`;
        ekgCanvas.style.height = `${CONFIG.ekgHeight}px`;
        ekgCanvas.style.left = `${-cycle}px`;
        ekgCanvas.getContext("2d").drawImage(strip.element, 0, 0);

        // Slide one cycle to the left, forever (runs on the GPU, not in JavaScript)
        if (ekgAnimation) ekgAnimation.cancel();
        ekgAnimation = ekgCanvas.animate(
            [
                { transform: "translateX(0px)" },
                { transform: `translateX(${-cycle}px)` }
            ],
            {
                duration: (cycle / CONFIG.ekgSpeed) * 1000,
                iterations: Infinity,
                easing: "linear"
            }
        );
    }

    /* A small glowing dot, drawn once per color and reused by every particle */
    function buildGlowSprite(color) {
        const size = 40;
        const sprite = createCanvas(size, size);
        const sctx = sprite.context;

        sctx.beginPath();
        sctx.arc(size / 2, size / 2, 2, 0, Math.PI * 2);
        sctx.fillStyle = color;
        sctx.shadowBlur = 8 * pixelRatio;
        sctx.shadowColor = color;
        sctx.fill();

        return sprite.element;
    }

    function rebuildCachedGraphics() {
        glowSprites["#d4af37"] = buildGlowSprite("#d4af37"); // gold
        glowSprites["#22d3ee"] = buildGlowSprite("#22d3ee"); // cyan
        buildEkgStrip();
    }

    /* =========================================================
       PARTICLES
    ========================================================= */

    class Particle {
        constructor() {
            this.x = Math.random() * width;
            this.y = Math.random() * height;

            // px per second (the old version used px per frame at 60 FPS)
            this.vx = (Math.random() - 0.5) * 36;
            this.vy = (Math.random() - 0.5) * 36;

            this.size = Math.random() * 2 + 1;
            this.color = Math.random() > 0.4 ? "#d4af37" : "#22d3ee"; // Gold & Cyan
        }

        update(dt) {
            this.x += this.vx * dt;
            this.y += this.vy * dt;

            if (this.x < 0 || this.x > width) this.vx *= -1;
            if (this.y < 0 || this.y > height) this.vy *= -1;

            if (mouse.x === null) return;

            const dx = mouse.x - this.x;
            const dy = mouse.y - this.y;
            const distanceSquared = dx * dx + dy * dy;

            if (distanceSquared < CONFIG.mouseRadius * CONFIG.mouseRadius) {
                const distance = Math.sqrt(distanceSquared) || 1;
                const force = (CONFIG.mouseRadius - distance) / CONFIG.mouseRadius;

                // The mouse pushes particles away
                this.x -= (dx / distance) * force * 120 * dt;
                this.y -= (dy / distance) * force * 120 * dt;
            }
        }

        draw() {
            const sprite = glowSprites[this.color];
            const scale = this.size / 2;
            const drawSize = 40 * scale;

            ctx.drawImage(sprite, this.x - drawSize / 2, this.y - drawSize / 2, drawSize, drawSize);
        }
    }

    function syncParticleCount() {
        const wanted = getParticleCount();

        while (particles.length < wanted) particles.push(new Particle());
        particles.length = wanted;

        // Keep existing particles inside the new screen size
        particles.forEach(particle => {
            particle.x = Math.min(particle.x, width);
            particle.y = Math.min(particle.y, height);
        });
    }

    /* =========================================================
       DRAWING
    ========================================================= */

    /* Lines between particles that are close to each other */
    function drawLinks() {
        const maxDistanceSquared = CONFIG.linkDistance * CONFIG.linkDistance;

        linkBuckets.forEach(bucket => {
            bucket.length = 0;
        });

        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const distanceSquared = dx * dx + dy * dy;

                if (distanceSquared >= maxDistanceSquared) continue;

                // Closer = brighter. The line goes into one of a few opacity groups.
                const closeness = 1 - Math.sqrt(distanceSquared) / CONFIG.linkDistance;
                const level = Math.min(CONFIG.linkLevels - 1, Math.floor(closeness * CONFIG.linkLevels));

                linkBuckets[level].push(particles[i].x, particles[i].y, particles[j].x, particles[j].y);
            }
        }

        ctx.lineWidth = 0.7;

        linkBuckets.forEach((bucket, level) => {
            if (bucket.length === 0) return;

            const opacity = ((level + 0.5) / CONFIG.linkLevels) * CONFIG.linkOpacity;
            ctx.strokeStyle = `rgba(212, 175, 55, ${opacity})`;

            ctx.beginPath();
            for (let k = 0; k < bucket.length; k += 4) {
                ctx.moveTo(bucket[k], bucket[k + 1]);
                ctx.lineTo(bucket[k + 2], bucket[k + 3]);
            }
            ctx.stroke(); // one stroke for the whole group
        });
    }

    /* =========================================================
       MAIN LOOP
    ========================================================= */

    /* The background can be switched off in Settings or hidden by a theme (display: none) */
    function isBackgroundHidden() {
        return canvas.getClientRects().length === 0;
    }

    /* The heartbeat line follows the particle canvas: shown together, hidden together */
    function syncEkgVisibility(isHidden) {
        if (!ekgElement) return;

        const wanted = isHidden ? "none" : "block";
        if (ekgElement.style.display !== wanted) ekgElement.style.display = wanted;
    }

    function drawScene(now) {
        // Switched off: sleep, and only look again 4 times per second
        const isHidden = isBackgroundHidden();
        syncEkgVisibility(isHidden);

        if (isHidden) {
            lastFrameTime = 0;
            setTimeout(() => requestAnimationFrame(drawScene), 250);
            return;
        }

        requestAnimationFrame(drawScene);

        // 30 FPS limit
        const elapsed = now - lastFrameTime;
        if (lastFrameTime !== 0 && elapsed < FRAME_INTERVAL - 1) return;

        // Real time in seconds (capped, so a paused tab does not cause a jump)
        const dt = lastFrameTime === 0 ? 1 / CONFIG.targetFps : Math.min(elapsed, 100) / 1000;
        lastFrameTime = now;

        ctx.clearRect(0, 0, width, height);

        drawLinks();

        particles.forEach(particle => {
            particle.update(dt);
            particle.draw();
        });
    }

    /* =========================================================
       RESIZE & INPUT
    ========================================================= */

    function resizeCanvas() {
        pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

        width = window.innerWidth;
        height = window.innerHeight;

        canvas.width = width * pixelRatio;
        canvas.height = height * pixelRatio;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

        rebuildCachedGraphics();
        syncParticleCount();
    }

    // Resizing fires many times in a row, so wait until it stops
    let resizeTimer = null;
    window.addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resizeCanvas, 150);
    }, { passive: true });

    window.addEventListener("mousemove", event => {
        mouse.x = event.clientX;
        mouse.y = event.clientY;
    }, { passive: true });

    window.addEventListener("mouseleave", () => {
        mouse.x = null;
        mouse.y = null;
    });

    // Coming back to the tab: start the timing from zero
    document.addEventListener("visibilitychange", () => {
        lastFrameTime = 0;
    });

    /* =========================================================
       START
    ========================================================= */

    resizeCanvas();
    requestAnimationFrame(drawScene);

})();
