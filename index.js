/* Joo Ern Chin — portfolio interactions. No build step; plain JS. */
(() => {
    const root = document.documentElement;
    const body = document.body;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const isNotebook = root.classList.contains('is-notebook');
    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    /* ---------- theme ---------- */
    const themeBtn = $('.theme-toggle');
    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            const sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
            const cur = root.dataset.theme || (sysDark ? 'dark' : 'light');
            const next = cur === 'dark' ? 'light' : 'dark';
            const apply = () => { root.dataset.theme = next; };
            if (document.startViewTransition && !reduce) document.startViewTransition(apply); else apply();
            try { localStorage.setItem('theme', next); } catch (e) {}
        });
    }

    /* ---------- smooth scroll (Lenis) ---------- */
    let lenis = null;
    if (window.Lenis && !reduce && !isNotebook) {
        lenis = new Lenis({ lerp: 0.09, anchors: { offset: -60 }, smoothWheel: true });
        const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
        requestAnimationFrame(raf);
    }

    /* ---------- nav: mobile menu, hide on scroll, active section ---------- */
    const nav = $('.site-nav');
    const toggle = $('.nav-toggle');
    const setMenu = (open) => {
        body.classList.toggle('nav-open', open);
        toggle && toggle.setAttribute('aria-expanded', String(open));
        if (lenis) open ? lenis.stop() : lenis.start();
    };
    toggle && toggle.addEventListener('click', () => setMenu(!body.classList.contains('nav-open')));
    $$('.nav__link').forEach(a => a.addEventListener('click', () => setMenu(false)));
    addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

    let lastY = scrollY;
    const progress = $('.progress');
    const onScroll = () => {
        const y = scrollY;
        if (nav) {
            nav.classList.toggle('is-scrolled', y > 20);
            nav.classList.toggle('is-hidden', y > lastY && y > 400 && !body.classList.contains('nav-open'));
        }
        lastY = y;
        if (progress) {
            const h = document.documentElement.scrollHeight - innerHeight;
            progress.style.setProperty('--p', h > 0 ? (y / h).toFixed(4) : 0);
        }
        parallax();
        timeline();
    };
    addEventListener('scroll', onScroll, { passive: true });

    const sections = $$('main section[id]');
    const links = new Map($$('.nav__link[href*="#"]').map(a => [a.getAttribute('href').split('#')[1], a]));
    if (sections.length && links.size) {
        const io = new IntersectionObserver(entries => {
            entries.forEach(en => {
                if (en.isIntersecting) {
                    links.forEach(a => a.classList.remove('is-active'));
                    const a = links.get(en.target.id); a && a.classList.add('is-active');
                }
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        sections.forEach(s => io.observe(s));
    }

    /* ---------- split headings into words ---------- */
    $$('[data-split]').forEach(el => {
        let i = 0;
        const walk = (node) => {
            [...node.childNodes].forEach(n => {
                if (n.nodeType === 3) {
                    const frag = document.createDocumentFragment();
                    n.textContent.split(/(\s+)/).forEach(part => {
                        if (!part) return;
                        if (/^\s+$/.test(part)) { frag.append(part); return; }
                        const w = document.createElement('span'); w.className = 'w';
                        const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', i++);
                        w.append(inner); frag.append(w);
                    });
                    n.replaceWith(frag);
                } else if (n.nodeType === 1) walk(n);
            });
        };
        walk(el);
        el.classList.add('split');
    });

    /* ---------- reveal on scroll ---------- */
    let figs = [];
    if (!isNotebook) {
        try { figs = $$('.article .portfolio-item-individual > p:has(> img), .article .portfolio-item-individual > .demo-container'); }
        catch (e) { figs = []; } // :has() unsupported — figures simply stay visible
    }
    const revealTargets = [...$$('[data-reveal], .split, .service, .fill, .is-countable'), ...figs];
    if ('IntersectionObserver' in window) {
        const ro = new IntersectionObserver(entries => {
            entries.forEach(en => {
                if (!en.isIntersecting) return;
                en.target.classList.add('is-in');
                if (en.target.classList.contains('is-countable')) countUp(en.target);
                ro.unobserve(en.target);
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
        revealTargets.forEach(el => ro.observe(el));
    } else revealTargets.forEach(el => el.classList.add('is-in'));

    /* ---------- counters ---------- */
    function countUp(el) {
        const to = parseFloat(el.dataset.to);
        const dec = (el.dataset.to.split('.')[1] || '').length;
        const pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
        const fmt = v => pre + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
        if (reduce) { el.textContent = fmt(to); return; }
        const t0 = performance.now(), dur = 1600;
        const step = (t) => {
            const k = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 4);
            el.textContent = fmt(to * e);
            if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    /* ---------- parallax ---------- */
    const pEls = $$('[data-parallax]');
    function parallax() {
        if (reduce) return;
        pEls.forEach(el => {
            const r = el.getBoundingClientRect();
            const c = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
            el.style.setProperty('--py', (c * parseFloat(el.dataset.parallax || 40)).toFixed(1));
        });
    }

    /* ---------- timeline progress ---------- */
    const tlList = $('.timeline ol');
    const tlItems = $$('.tl');
    function timeline() {
        if (!tlList) return;
        const r = tlList.getBoundingClientRect();
        const p = clamp((innerHeight * 0.65 - r.top) / r.height, 0, 1);
        tlList.style.setProperty('--tp', p.toFixed(4));
        const lineY = innerHeight * 0.65;
        tlItems.forEach(li => li.classList.toggle('is-lit', li.getBoundingClientRect().top + 20 < lineY));
    }

    /* ---------- custom cursor ---------- */
    if (finePointer && !reduce) {
        const ring = document.createElement('div'); ring.className = 'cursor';
        const dot = document.createElement('div'); dot.className = 'cursor-dot';
        body.append(ring, dot);
        let mx = -100, my = -100, rx = mx, ry = my;
        addEventListener('pointermove', e => {
            mx = e.clientX; my = e.clientY;
            root.classList.add('has-cursor');
            dot.style.transform = `translate(${mx}px, ${my}px)`;
        }, { passive: true });
        document.addEventListener('pointerleave', () => root.classList.remove('has-cursor'));
        addEventListener('pointerdown', () => ring.classList.add('is-down'));
        addEventListener('pointerup', () => ring.classList.remove('is-down'));
        const loop = () => {
            rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
            ring.style.transform = `translate(${rx}px, ${ry}px)`;
            requestAnimationFrame(loop);
        };
        loop();
        document.addEventListener('pointerover', e => {
            const t = e.target.closest('a, button, [data-cursor]');
            ring.classList.toggle('is-hover', !!t);
            const label = t && t.dataset.cursor;
            label ? ring.setAttribute('data-label', label) : ring.removeAttribute('data-label');
        });
    }

    /* ---------- work cards: tilt + glare ---------- */
    if (finePointer && !reduce) {
        $$('.work').forEach(card => {
            const poster = $('.work__poster', card);
            card.addEventListener('pointermove', e => {
                const r = poster.getBoundingClientRect();
                const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
                poster.style.setProperty('--ry', ((x - .5) * 12).toFixed(2) + 'deg');
                poster.style.setProperty('--rx', ((.5 - y) * 12).toFixed(2) + 'deg');
                poster.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
                poster.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
            });
            card.addEventListener('pointerleave', () => {
                poster.style.setProperty('--rx', '0deg'); poster.style.setProperty('--ry', '0deg');
            });
        });
    }

    /* ---------- work filters ---------- */
    const filters = $$('.filter');
    const works = $$('.work');
    filters.forEach(btn => btn.addEventListener('click', () => {
        const f = btn.dataset.filter;
        const apply = () => {
            filters.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
            works.forEach(w => { w.hidden = !(f === 'all' || w.dataset.cats.split(' ').includes(f)); });
        };
        if (document.startViewTransition && !reduce) {
            works.forEach((w, i) => { w.style.viewTransitionName = 'w' + i; });
            const vt = document.startViewTransition(apply);
            vt.finished.finally(() => works.forEach(w => { w.style.viewTransitionName = ''; }));
        } else apply();
    }));

    /* ---------- hero: typed code line ---------- */
    const code = $('.hero__code');
    if (code) {
        const html = code.dataset.html;
        if (reduce) { code.innerHTML = html + '<span class="c"></span>'; }
        else {
            // type plain text, then swap in highlighted HTML
            const tmp = document.createElement('div'); tmp.innerHTML = html;
            const text = tmp.textContent; let i = 0;
            code.textContent = '';
            const tick = () => {
                i += 1 + (Math.random() < .3 ? 1 : 0);
                code.innerHTML = '';
                code.append(text.slice(0, i));
                const c = document.createElement('span'); c.className = 'c'; code.append(c);
                if (i < text.length) setTimeout(tick, 26 + Math.random() * 40);
                else code.innerHTML = html + '<span class="c"></span>';
            };
            setTimeout(tick, 650);
        }
    }

    /* ---------- hero: synthesis network ----------
       Concept nodes (5 families: shape + colour + vocabulary) drift in from the edges.
       Near the pointer they wire into a constellation. Hold the pointer still and the
       captured nodes spiral into a tightening orbit, vibrating with rising frequency and
       amplitude, until they fuse in one burst into a hybrid "offspring" node: blended
       genes (colour), crossed-over shape, combined label, one ring per generation. */
    const cv = $('.hero__canvas');
    if (cv && cv.getContext) {
        const ctx = cv.getContext('2d');
        const hero = cv.closest('.hero');
        const TYPES = [
            { sides: 0, rot: 0, words: ['form', 'CAD', 'Rhino', 'Blender', 'UX', 'prototype', 'light', 'layout', 'colour', 'epoxy'] },
            { sides: 4, rot: 0, words: ['rails', 'sensors', 'PCB', 'power', 'Arduino', 'motors', 'track', '3D print', 'logistics', 'boats'] },
            { sides: 3, rot: -Math.PI / 2, words: ['benchmark', 'hypothesis', 'theory', 'fill rate', 'bias', 'ICDM', 'ablation', 'service'] },
            { sides: 4, rot: Math.PI / 4, words: ['forecast', 'SQL', 'A/B test', 'PCA', 'time series', 'Power BI', 'cohorts', 'Kaizen'] },
            { sides: 6, rot: 0, words: ['Python', 'LLM', 'agents', 'OCR', 'vision', 'NLP', 'XGBoost', 'Chronos'] },
        ];
        const PAL = {
            light: [[18, 163, 186], [240, 84, 40], [118, 86, 245], [22, 150, 70], [204, 140, 0]],
            dark: [[93, 230, 248], [255, 122, 77], [167, 139, 250], [74, 222, 128], [250, 204, 21]],
        };
        const BUILD = 1.9;       // seconds of stillness to reach critical charge
        const COOLDOWN = 0.9;    // seconds after a burst before charge can rebuild
        const rnd = (a, b) => a + Math.random() * (b - a);
        const pick = a => a[(Math.random() * a.length) | 0];
        let W = 0, H = 0, dpr = 1, dark = false, ink = [18, 18, 18];
        let nodes = [], fx = [], uid = 0, flash = 0, cool = 0;
        const P = { x: -1e4, y: -1e4, active: false, real: false, lastReal: -1e4, speed: 0, charge: 0, ghost: false, R: 200, gt: 0 };

        const readTheme = () => {
            const s = getComputedStyle(root);
            const hex = (s.getPropertyValue('--ink').trim() || '#121212').replace('#', '');
            const n = parseInt(hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex, 16);
            ink = [n >> 16 & 255, n >> 8 & 255, n & 255];
            dark = (ink[0] + ink[1] + ink[2]) / 3 > 128;
        };
        const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
        const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
        const pal = () => dark ? PAL.dark : PAL.light;
        const colorOf = n => {
            const p = pal(), c = [0, 0, 0];
            n.genes.forEach((g, i) => { c[0] += p[i][0] * g; c[1] += p[i][1] * g; c[2] += p[i][2] * g; });
            return c;
        };
        const target = () => Math.max(34, Math.min(120, Math.round(W * H / 11000)));

        function make(x, y, t, inward) {
            const T = TYPES[t], genes = [0, 0, 0, 0, 0]; genes[t] = 1;
            let a = rnd(0, Math.PI * 2);
            if (inward) a = Math.atan2(H / 2 - y, W / 2 - x) + rnd(-.7, .7);
            const sp = rnd(8, 22);
            return { id: uid++, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(3.6, 6.6), genes, sides: T.sides, rot: T.rot,
                     star: false, gen: 0, label: pick(T.words), alpha: 0, dying: false, seed: rnd(0, 1000), spin: rnd(-.5, .5), flash: 0, ox: 0, oy: 0 };
        }
        function spawnEdge() {
            const side = (Math.random() * 4) | 0, m = 20;
            const x = side === 0 ? -m : side === 1 ? W + m : rnd(0, W);
            const y = side === 2 ? -m : side === 3 ? H + m : rnd(0, H);
            nodes.push(make(x, y, (Math.random() * 5) | 0, true));
        }
        function size() {
            const r = cv.getBoundingClientRect();
            dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
            cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            if (!nodes.length) for (let i = 0; i < target(); i++) { const n = make(rnd(0, W), rnd(0, H), (Math.random() * 5) | 0); n.alpha = 1; nodes.push(n); }
        }

        // all captured nodes fuse at once into one offspring
        function fuse(group) {
            const k = group.length;
            const genes = [0, 0, 0, 0, 0];
            group.forEach(n => n.genes.forEach((g, i) => { genes[i] += g / k; }));
            for (let i = 0; i < 5; i++) genes[i] = Math.max(0, genes[i] + (Math.random() - .5) * .18);
            // genetic dominance: sharpen the blend so strong traits win and colour stays vivid
            for (let i = 0; i < 5; i++) genes[i] = Math.pow(genes[i], 2.2);
            const sum = genes.reduce((s, g) => s + g, 0) || 1;
            for (let i = 0; i < 5; i++) genes[i] /= sum;
            const avgSides = group.reduce((s, n) => s + (n.sides || 7), 0) / k;
            const sides = Math.max(3, Math.min(9, Math.round(avgSides) + (Math.random() < .5 ? 1 : 0)));
            const gen = Math.max(...group.map(n => n.gen)) + 1;
            const tokens = [...new Set(group.flatMap(n => n.label.split(' × ')))];
            const ta = pick(tokens); let tb = pick(tokens.filter(x => x !== ta).concat(tokens.length < 2 ? [pick(TYPES[genes.indexOf(Math.max(...genes))].words)] : []));
            let wx = 0, wy = 0, w = 0, area = 0;
            group.forEach(n => { const m = n.r * n.r; wx += n.x * m; wy += n.y * m; w += m; area += m; });
            const c = { id: uid++, x: wx / w, y: wy / w, vx: 0, vy: 0, r: Math.min(20, Math.sqrt(area) * .82), genes, sides, rot: rnd(0, Math.PI),
                        star: true, gen, label: `${ta} × ${tb}`, alpha: 1, dying: false, seed: rnd(0, 1000), spin: rnd(-1.2, 1.2), flash: 2.4, ox: 0, oy: 0 };
            const gone = new Set(group);
            nodes = nodes.filter(n => !gone.has(n)); nodes.push(c);
            const col = colorOf(c);
            // shockwaves, sparks, flash, and a shove outward
            for (let i = 0; i < 3; i++) fx.push({ k: 'ring', x: c.x, y: c.y, r: c.r, max: 110 + gen * 18 + i * 60, life: 1, delay: i * .09, col: i === 1 ? pal()[1] : col });
            for (let i = 0; i < 46; i++) { const an = rnd(0, Math.PI * 2), sp = rnd(80, 420); fx.push({ k: 'spark', x: c.x, y: c.y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: rnd(.7, 1), col: Math.random() < .3 ? pal()[(Math.random() * 5) | 0] : col }); }
            flash = 1;
            for (const n of nodes) {
                if (n === c) continue;
                const dx = n.x - c.x, dy = n.y - c.y, d = Math.hypot(dx, dy) || 1;
                if (d < 280) { const imp = 260 * (1 - d / 280); n.vx += dx / d * imp; n.vy += dy / d * imp; }
            }
            P.charge = 0; cool = COOLDOWN;
        }

        function shape(n, x, y, r) {
            ctx.beginPath();
            if (!n.sides) { ctx.arc(x, y, r, 0, Math.PI * 2); return; }
            const k = n.star ? n.sides * 2 : n.sides;
            for (let i = 0; i < k; i++) {
                const ang = n.rot + i * Math.PI * 2 / k, rr = n.star && i % 2 ? r * .52 : r * (n.sides === 4 && !n.star ? 1.15 : 1.2);
                i ? ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr) : ctx.moveTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
            }
            ctx.closePath();
        }

        let last = performance.now(), t = 0, spawnAcc = 0, churn = 0, nearIds = new Set();
        function step(now) {
            const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
            // ghost pointer when nobody is interacting (and on touch devices): wander, then hold
            P.ghost = !P.real || now - P.lastReal > 4500;
            if (P.ghost) {
                const cyc = t % 9, moving = cyc < 5.4;
                if (moving) P.gt += dt;
                P.x = W * (.58 + .3 * Math.sin(P.gt * .37)); P.y = H * (.5 + .3 * Math.sin(P.gt * .53 + 1.3));
                P.speed = moving ? 120 : 0; P.active = true;
            } else P.speed *= .85;
            cool = Math.max(0, cool - dt);
            const still = P.active && P.speed < 40 && cool === 0;
            P.charge = Math.max(0, Math.min(1, P.charge + (still ? dt / BUILD : -dt * 2.4)));
            const c2 = P.charge * P.charge;

            spawnAcc += dt;
            if (nodes.length < target() && spawnAcc > .3) { spawnAcc = 0; spawnEdge(); }
            if (nodes.length > target() * 1.35) { const old = nodes.find(n => n.gen === 0 && !n.dying); if (old) old.dying = true; }
            churn += dt;
            if (churn > 1.6) { churn = 0; const old = nodes[(Math.random() * nodes.length) | 0]; if (old && !old.gen && !nearIds.has(old.id)) old.dying = true; spawnEdge(); }

            const R = Math.min(250, Math.max(150, W * .17)) * (1 + P.charge * .8), K = 8 + Math.round(P.charge * 8);
            let near = [];
            if (P.active) {
                for (const n of nodes) { const d = Math.hypot(n.x - P.x, n.y - P.y); if (d < R && !n.dying) near.push([d, n]); }
                near.sort((a, b) => a[0] - b[0]); near = near.slice(0, K);
            }
            const nearSet = new Set(near.map(e => e[1]));
            nearIds = new Set(near.map(e => e[1].id)); P.R = R;

            // vibration: frequency and amplitude climb with the charge
            const freq = 1.2 + c2 * 26, amp = .6 + c2 * 9;
            const orbit = 16 + (1 - P.charge) * 110;
            for (const n of nodes) {
                n.vx += Math.sin(t * .7 + n.seed) * 5 * dt; n.vy += Math.cos(t * .6 + n.seed * 1.3) * 5 * dt;
                n.ox = n.oy = 0;
                if (nearSet.has(n)) {
                    const dx = P.x - n.x, dy = P.y - n.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
                    if (P.charge > .04) {
                        // spring onto a tightening orbit + swirl
                        const err = d - orbit, kS = 3 + P.charge * 16, swirl = 50 + P.charge * 300;
                        n.vx += (ux * err * kS - uy * swirl) * dt; n.vy += (uy * err * kS + ux * swirl) * dt;
                        const damp = 1 - (1.4 + P.charge * 3) * dt; n.vx *= damp; n.vy *= damp;
                        const ph = Math.sin(t * Math.PI * 2 * freq + n.seed), jit = Math.sin(t * Math.PI * 2 * freq * 1.7 + n.seed * 3);
                        n.ox = (-ux * ph * amp) + (-uy * jit * amp * .45); n.oy = (-uy * ph * amp) + (ux * jit * amp * .45);
                    } else {
                        n.vx += ux * 14 * dt; n.vy += uy * 14 * dt;
                        n.vx *= 1 - .4 * dt; n.vy *= 1 - .4 * dt;
                    }
                }
                const sp = Math.hypot(n.vx, n.vy); if (sp > 60 && !nearSet.has(n)) { n.vx *= .97; n.vy *= .97; }
                n.x += n.vx * dt; n.y += n.vy * dt; n.rot += n.spin * dt * (n.gen ? 1 : .3) * (nearSet.has(n) ? 1 + c2 * 10 : 1);
                if (n.x < -80 || n.x > W + 80 || n.y < -80 || n.y > H + 80) n.dying = true;
                n.alpha = n.dying ? n.alpha - dt * 1.2 : Math.min(1, n.alpha + dt * 1.4);
                if (n.flash > 0) n.flash -= dt;
            }
            nodes = nodes.filter(n => n.alpha > 0 || !n.dying);

            // critical mass -> explosive fusion of everything in orbit
            if (P.charge >= 1) {
                const group = near.map(e => e[1]).filter(n => Math.hypot(n.x - P.x, n.y - P.y) < orbit + 70);
                if (group.length >= 2) fuse(group); else P.charge = .85;
            }
            for (const e of fx) {
                if (e.delay > 0) { e.delay -= dt; continue; }
                e.life -= dt * (e.k === 'ring' ? .95 : 1.3);
                if (e.k === 'spark') { e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= .93; e.vy *= .93; }
            }
            fx = fx.filter(e => e.life > 0);
            flash = Math.max(0, flash - dt * 3.2);
            draw(near, t);
        }

        function draw(near, t) {
            ctx.clearRect(0, 0, W, H);
            const px = n => n.x + n.ox, py = n => n.y + n.oy;
            const D = 132, D2 = D * D;
            ctx.lineWidth = 1;
            for (let i = 0; i < nodes.length; i++) {
                const a = nodes[i];
                for (let j = i + 1; j < nodes.length; j++) {
                    const b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
                    if (d2 > D2) continue;
                    ctx.strokeStyle = rgba(ink, (1 - Math.sqrt(d2) / D) * .22 * Math.min(a.alpha, b.alpha));
                    ctx.beginPath(); ctx.moveTo(px(a), py(a)); ctx.lineTo(px(b), py(b)); ctx.stroke();
                }
            }
            const ch = P.charge, c2 = ch * ch;
            // shake of the whole constellation near critical mass
            const sx = c2 > .5 ? (Math.random() - .5) * c2 * 3 : 0, sy = c2 > .5 ? (Math.random() - .5) * c2 * 3 : 0;
            const cx = P.x + sx, cy = P.y + sy;
            if (P.active && near.length) {
                const R = P.R;
                const flick = c2 > .3 ? .65 + .35 * Math.sin(t * 60) : 1;
                for (let i = 0; i < near.length; i++) {
                    const a = near[i][1];
                    for (let j = i + 1; j < near.length; j++) {
                        const b = near[j][1], d = Math.hypot(a.x - b.x, a.y - b.y);
                        if (d > 200) continue;
                        const g = ctx.createLinearGradient(px(a), py(a), px(b), py(b));
                        g.addColorStop(0, rgba(colorOf(a), (.5 + ch * .4) * (1 - d / 200) * flick)); g.addColorStop(1, rgba(colorOf(b), (.5 + ch * .4) * (1 - d / 200) * flick));
                        ctx.strokeStyle = g; ctx.lineWidth = 1.1 + ch; ctx.beginPath(); ctx.moveTo(px(a), py(a)); ctx.lineTo(px(b), py(b)); ctx.stroke();
                    }
                    const [d] = near[i];
                    ctx.strokeStyle = rgba(colorOf(a), (.25 + .6 * (1 - d / R)) * flick); ctx.lineWidth = 1 + ch * 1.6;
                    ctx.setLineDash(ch > .05 ? [] : [3, 4]);
                    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px(a), py(a)); ctx.stroke();
                    const k = (t * (.6 + ch * 2.6) + a.seed) % 1;
                    ctx.fillStyle = rgba(colorOf(a), .95);
                    ctx.beginPath(); ctx.arc(px(a) + (cx - px(a)) * k, py(a) + (cy - py(a)) * k, 1.6 + ch * 1.6, 0, Math.PI * 2); ctx.fill();
                }
                ctx.setLineDash([]);
            }
            const nearSet = new Set(near.map(e => e[1]));
            for (const n of nodes) {
                const c = colorOf(n), a = Math.max(0, n.alpha) * (nearSet.has(n) || n.gen ? 1 : .62);
                const x = px(n), y = py(n);
                if (n.gen) {
                    const halo = ctx.createRadialGradient(x, y, 0, x, y, n.r * 3.4);
                    halo.addColorStop(0, rgba(c, .3 * a)); halo.addColorStop(1, rgba(c, 0));
                    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, n.r * 3.4, 0, Math.PI * 2); ctx.fill();
                    for (let g = 1; g <= Math.min(n.gen, 5); g++) {
                        ctx.strokeStyle = rgba(c, .5 * a / g); ctx.lineWidth = 1;
                        ctx.beginPath(); ctx.arc(x, y, n.r * 1.25 + 3 + g * 3.4, 0, Math.PI * 2); ctx.stroke();
                    }
                }
                const pulse = n.flash > 0 ? 1 + Math.sin(n.flash * 12) * .14 * Math.min(1, n.flash) : 1;
                const heat = nearSet.has(n) ? c2 : 0;   // nodes glow toward white-hot as they vibrate
                shape(n, x, y, n.r * pulse * (1 + heat * .25));
                ctx.fillStyle = rgba(heat > .02 ? mix(c, dark ? [255, 255, 255] : pal()[1], heat * .55) : c, .9 * a); ctx.fill();
                if (n.gen) { ctx.strokeStyle = rgba(ink, .55 * a); ctx.lineWidth = 1; ctx.stroke(); }
            }
            ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace'; ctx.textBaseline = 'middle';
            for (const n of nodes) {
                const dP = Math.hypot(n.x - P.x, n.y - P.y);
                const show = n.flash > 0 || (nearSet.has(n) && !(ch > .35 && dP < 60));
                if (!show) continue;
                const a = Math.min(1, n.alpha) * (n.flash > 0 ? Math.min(1, n.flash + .3) : .85);
                const txt = n.gen ? `${n.label}  G${n.gen}` : n.label;
                const w = ctx.measureText(txt).width;
                const away = n.x >= P.x ? 1 : -1;
                const x = away > 0 ? px(n) + n.r + 8 : px(n) - n.r - 8 - w, y = n.flash > 0 ? py(n) - n.r - 20 : py(n) - n.r - 6;
                ctx.fillStyle = rgba(dark ? [12, 13, 14] : [243, 241, 236], .75 * a); ctx.fillRect(x - 3, y - 8, w + 6, 16);
                ctx.fillStyle = rgba(n.gen ? colorOf(n) : ink, a); ctx.fillText(txt, x, y);
            }
            for (const e of fx) {
                if (e.delay > 0) continue;
                if (e.k === 'ring') {
                    const p = 1 - e.life, r = e.r + (1 - Math.pow(1 - p, 3)) * e.max;
                    ctx.strokeStyle = rgba(e.col, e.life * .9); ctx.lineWidth = 3 * e.life + .5;
                    ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.stroke();
                } else {
                    ctx.strokeStyle = rgba(e.col, e.life); ctx.lineWidth = 1.6;
                    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - e.vx * .035, e.y - e.vy * .035); ctx.stroke();
                }
            }
            if (flash > 0) { ctx.fillStyle = rgba(pal()[0], flash * .14); ctx.fillRect(0, 0, W, H); }
            if (P.active) {
                if (P.ghost) {
                    ctx.strokeStyle = rgba(ink, .35); ctx.lineWidth = 1; ctx.beginPath();
                    ctx.moveTo(cx - 7, cy); ctx.lineTo(cx + 7, cy); ctx.moveTo(cx, cy - 7); ctx.lineTo(cx, cy + 7); ctx.stroke();
                }
                if (ch > .02) {
                    // charge ring: trembles harder and heats from cyan to orange as it fills
                    const rr = 24 + Math.sin(t * Math.PI * 2 * (1.2 + c2 * 26)) * c2 * 3.5;
                    const col = mix(pal()[0], pal()[1], c2);
                    ctx.strokeStyle = rgba(ink, .15); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
                    ctx.strokeStyle = rgba(col, .95); ctx.lineWidth = 2.5 + c2 * 2; ctx.lineCap = 'round';
                    ctx.beginPath(); ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + ch * Math.PI * 2); ctx.stroke(); ctx.lineCap = 'butt';
                    if (c2 > .25) { ctx.strokeStyle = rgba(col, (c2 - .25) * .6); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, rr + 8 + Math.sin(t * 40) * 2, 0, Math.PI * 2); ctx.stroke(); }
                    if (ch > .3) {
                        ctx.fillStyle = rgba(ink, Math.min(1, (ch - .3) * 3) * .7); ctx.textAlign = 'center';
                        ctx.fillText(ch > .85 ? 'critical' : ch > .55 ? 'synthesising' : 'charging', cx, cy + 44); ctx.textAlign = 'start';
                    }
                }
            }
        }

        readTheme(); size();
        addEventListener('resize', size);
        new MutationObserver(readTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
        matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readTheme);
        const setPtr = (e) => {
            const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = performance.now();
            if (P.real && !P.ghost) {
                const dtm = Math.max(1, now - P.lastReal);
                P.speed = Math.max(P.speed * .6, Math.hypot(x - P.x, y - P.y) / dtm * 1000);
            } else P.speed = 999;
            P.x = x; P.y = y; P.active = true; P.real = true; P.lastReal = now;
        };
        hero.addEventListener('pointermove', setPtr, { passive: true });
        hero.addEventListener('pointerdown', setPtr, { passive: true });
        hero.addEventListener('pointerleave', () => { P.real = false; P.lastReal = -1e4; });
        let visible = true;
        new IntersectionObserver(([en]) => { visible = en.isIntersecting; last = performance.now(); }).observe(cv);
        if (reduce) { draw([], 0); }
        else {
            const loop = (now) => { if (visible && !document.hidden) step(now); else last = now; requestAnimationFrame(loop); };
            requestAnimationFrame(loop);
        }
    }

    /* ---------- What I do: pinned scroll story ----------
       Scroll progress through the pinned section picks the discipline; a particle
       field re-forms into a live diagram of it: bars + a forecast with its uncertainty
       cone; three-phase power + meshing gears; a Bézier with handles + a squircle that
       morphs; and </> with code being typed. */
    const disc = $('[data-disc]');
    if (disc) {
        const items = $$('.disc__item', disc), btns = $$('.disc__nav button', disc);
        const capEl = $('[data-cap]', disc), meter = $('.disc__meter', disc);
        const CAPS = ['fig. 01 — bars, and a forecast', 'fig. 02 — three-phase power, two gears', 'fig. 03 — a Bézier, handles and all', 'fig. 04 — automate the not-obvious'];
        let step = 0, field = null;
        const setStep = (i) => {
            if (i === step) return;
            step = i;
            items.forEach((el, k) => el.classList.toggle('is-active', k === i));
            btns.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
            if (capEl) capEl.textContent = CAPS[i];
            if (field) field.setStep(i);
        };
        const onDisc = () => {
            const r = disc.getBoundingClientRect(), total = r.height - innerHeight;
            const p = total > 0 ? clamp(-r.top / total, 0, 1) : 0;
            if (meter) meter.style.setProperty('--dp', p.toFixed(3));
            setStep(Math.min(3, Math.floor(p * 4)));
        };
        addEventListener('scroll', onDisc, { passive: true });
        addEventListener('resize', onDisc);
        btns.forEach((b, k) => b.addEventListener('click', () => {
            const r = disc.getBoundingClientRect();
            const top = scrollY + r.top + (r.height - innerHeight) * ((k + .5) / 4);
            if (lenis) lenis.scrollTo(top, { duration: 1.2 }); else scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
        }));
        const cvs = $('.disc__canvas', disc);
        if (cvs && cvs.getContext) field = discField(cvs);
        onDisc();
    }

    function discField(cv) {
        const ctx = cv.getContext('2d');
        // data = green, engineering = orange, design = cyan, programming = amber (same families as the hero)
        const PAL = { light: [[22, 150, 70], [240, 84, 40], [18, 163, 186], [204, 140, 0]], dark: [[74, 222, 128], [255, 122, 77], [93, 230, 248], [250, 204, 21]] };
        let W = 0, H = 0, dpr = 1, P = [], step = 0, t = 0, visible = false, dark = false, ink = [18, 18, 18], muted = [111, 109, 102];
        const guide = [0, 0, 0, 0];
        const M = { x: -1e4, y: -1e4 };
        const TAU = Math.PI * 2;
        const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
        const hexRGB = (hex) => { hex = hex.trim().replace('#', ''); const n = parseInt(hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
        const readTheme = () => {
            const s = getComputedStyle(root);
            ink = hexRGB(s.getPropertyValue('--ink') || '#121212'); muted = hexRGB(s.getPropertyValue('--muted') || '#6f6d66');
            dark = (ink[0] + ink[1] + ink[2]) / 3 > 128;
        };
        const pal = () => dark ? PAL.dark : PAL.light;
        const PAD = .12;
        const X = u => W * (PAD + u * (1 - 2 * PAD)), Y = v => H * (PAD + v * (1 - 2 * PAD));

        // ---- shapes: (particle, time) -> [u, v, alpha] in a unit box ----
        const BARS = [.34, .48, .41, .6, .53, .72, .66, .84];
        const line = (x) => .63 - .34 * x + .022 * Math.sin(x * 14 - t * 2);
        function data(p) {
            const q = p.q;
            if (q < .58) {
                // dots on a lattice inside each bar so the bars read as solid shapes
                const nBar = Math.max(8, Math.round(P.length * .58)), j = Math.min(nBar - 1, Math.floor(q / .58 * nBar));
                const bar = j % 8, k = Math.floor(j / 8), per = Math.ceil(nBar / 8), cols = 4, rows = Math.ceil(per / cols);
                const bw = .075, gap = (.92 - 8 * bw) / 7, x0 = .04 + bar * (bw + gap);
                const h = BARS[bar] * .62 * (1 + .045 * Math.sin(t * 1.6 + bar));
                return [x0 + ((k % cols) + .5) / cols * bw, .9 - (Math.floor(k / cols) + .5) / rows * h, .9];
            }
            if (q < .82) { const x = .04 + (q - .58) / .24 * .92; return [x, line(x), 1]; }
            const x = .62 + p.s1 * .34, spread = (x - .62) / .34 * .13;
            return [x, line(x) + (p.s2 - .5) * 2 * spread, .45];
        }
        function gear(cx, cy, R, teeth, th, rot) {
            const r = R * (1 + .13 * clamp(Math.sin(teeth * th) * 3, -1, 1));
            return [cx + Math.cos(th + rot) * r, cy + Math.sin(th + rot) * r];
        }
        function eng(p) {
            const q = p.q, rot = t * .45;
            if (q < .32) return [...gear(.3, .34, .19, 12, q / .32 * TAU, rot), 1];
            if (q < .37) { const th = (q - .32) / .05 * TAU; return [.3 + Math.cos(th) * .05, .34 + Math.sin(th) * .05, .7]; }
            if (q < .52) {
                const th = (q - .37) / .15 * TAU;
                return [...gear(.546, .168, .1, 7, th, -rot * 12 / 7 + .22), 1];
            }
            const f = (q - .52) / .48 * 3, k = Math.floor(f), x = .04 + (f - k) * .92;
            return [x, .79 + .085 * Math.sin(x * TAU * 1.6 - t * 2.4 + k * TAU / 3), .55 + k * .2];
        }
        const bez = (a, b, c, d, u) => { const m = 1 - u; return m * m * m * a + 3 * m * m * u * b + 3 * m * u * u * c + u * u * u * d; };
        const ctrl = () => [[.06, .78], [.16, .12 + .05 * Math.sin(t * .9)], [.62 + .04 * Math.sin(t * .7), .06], [.94, .42]];
        function design(p) {
            const q = p.q, C = ctrl();
            if (q < .36) { const u = q / .36; return [bez(C[0][0], C[1][0], C[2][0], C[3][0], u), bez(C[0][1], C[1][1], C[2][1], C[3][1], u), 1]; }
            if (q < .46) {
                const u = (q - .36) / .1, [a, b] = u < .5 ? [C[0], C[1]] : [C[3], C[2]], k = (u % .5) * 2;
                return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, .5];
            }
            if (q < .54) {
                const u = (q - .46) / .08, which = Math.floor(u * 4), k = (u * 4) % 1, c = C[which];
                if (which === 1 || which === 2) {  // square handles
                    const side = Math.floor(k * 4), e = (k * 4) % 1, h = .022;
                    const pts = [[-h, -h], [h, -h], [h, h], [-h, h]], a = pts[side], b = pts[(side + 1) % 4];
                    return [c[0] + a[0] + (b[0] - a[0]) * e, c[1] + a[1] + (b[1] - a[1]) * e, 1];
                }
                return [c[0] + Math.cos(k * TAU) * .016, c[1] + Math.sin(k * TAU) * .016, 1];
            }
            const n = 2.4 + 2.2 * (.5 + .5 * Math.sin(t * .8)), th = (q - .54) / .46 * TAU, rot = t * .2;
            const cx = Math.cos(th), sy = Math.sin(th);
            const x = Math.sign(cx) * Math.pow(Math.abs(cx), 2 / n) * .15, y = Math.sign(sy) * Math.pow(Math.abs(sy), 2 / n) * .15;
            return [.62 + x * Math.cos(rot) - y * Math.sin(rot), .74 + x * Math.sin(rot) + y * Math.cos(rot), .85];
        }
        const GLYPH = [[[.30, .14], [.14, .29], [.30, .44]], [[.56, .08], [.44, .50]], [[.70, .14], [.86, .29], [.70, .44]]];
        const SEGS = []; let GLEN = 0;
        GLYPH.forEach(pl => { for (let i = 0; i < pl.length - 1; i++) { const a = pl[i], b = pl[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); SEGS.push([a, b, l]); GLEN += l; } });
        const CODE = [[0, .62], [.07, .48], [.07, .7], [.14, .4], [.07, .55], [0, .3], [.07, .52]];
        function code(p) {
            const q = p.q;
            if (q < .42) {
                let d = q / .42 * GLEN;
                for (const [a, b, l] of SEGS) {
                    if (d <= l) { const k = d / l, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, j = (p.s2 - .5) * .02; return [a[0] + (b[0] - a[0]) * k + nx * j, a[1] + (b[1] - a[1]) * k + ny * j, 1]; }
                    d -= l;
                }
            }
            const typed = .52 * ((t * .32) % 1), last = CODE.length - 1;
            const caretX = .04 + CODE[last][0] * .9 + typed * .9, lineY = (k) => .58 + k * .052;
            if (q >= .93) return [caretX + .008, lineY(last) + (p.s2 - .5) * .035, -1];
            const total = CODE.reduce((s, c) => s + c[1], 0);
            let d = (q - .42) / .51 * total;
            for (let k = 0; k < CODE.length; k++) {
                const [ind, len] = CODE[k];
                if (d <= len) {
                    if (k === last && d > typed) return [caretX, lineY(k), .25];
                    return [.04 + ind * .9 + d * .9, lineY(k), k === last ? 1 : .7];
                }
                d -= len;
            }
            return [caretX, lineY(last), .3];
        }
        const SHAPES = [data, eng, design, code];

        function size() {
            const r = cv.getBoundingClientRect();
            dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height;
            cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const N = W < 380 ? 300 : 460;
            if (P.length !== N) {
                P = Array.from({ length: N }, (_, i) => ({ q: i / N, s1: Math.random(), s2: Math.random(), s3: Math.random(),
                    x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, shape: step, next: step, wait: 0, c: pal()[step].slice() }));
            }
            if (reduce) draw(true);
        }

        function guides() {
            ctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace'; ctx.textBaseline = 'middle';
            const lab = (txt, u, v, a, align = 'left') => { ctx.textAlign = align; ctx.fillStyle = rgba(muted, a); ctx.fillText(txt, X(u), Y(v)); ctx.textAlign = 'left'; };
            const ln = (u1, v1, u2, v2, a, dash) => { ctx.setLineDash(dash || []); ctx.strokeStyle = rgba(muted, a); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(u1), Y(v1)); ctx.lineTo(X(u2), Y(v2)); ctx.stroke(); ctx.setLineDash([]); };
            let a = guide[0];
            if (a > .01) { ln(.0, .9, 1, .9, .6 * a); ln(.0, .3, .0, .9, .4 * a); ln(.62, .2, .62, .9, .5 * a, [3, 4]); lab('now', .63, .22, a); lab('actual', .04, .96, a); lab('forecast ± uncertainty', 1, .96, a, 'right'); }
            a = guide[1];
            if (a > .01) {
                ln(.22, .34, .38, .34, .35 * a); ln(.3, .26, .3, .42, .35 * a); lab('z = 12', .3, .6, a, 'center'); lab('z = 7', .546, .02, a, 'center');
                ln(.0, .79, 1, .79, .35 * a, [3, 4]); lab('φA  φB  φC', 1, .66, a, 'right'); lab('120° apart', 1, .93, a, 'right');
            }
            a = guide[2];
            if (a > .01) {
                const C = ctrl();
                ctx.strokeStyle = rgba(muted, .35 * a); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(C[0][0]), Y(C[0][1]));
                ctx.bezierCurveTo(X(C[1][0]), Y(C[1][1]), X(C[2][0]), Y(C[2][1]), X(C[3][0]), Y(C[3][1])); ctx.stroke();
                ['P0', 'P1', 'P2', 'P3'].forEach((n, i) => lab(n, C[i][0] + .035, C[i][1] - .02, a));
                lab('n = superellipse', .62, .96, a, 'center');
            }
            a = guide[3];
            if (a > .01) { lab('~/automate.py', .04, .54, a); CODE.forEach((_, k) => lab(String(k + 1).padStart(2, ' '), -.04, .58 + k * .052, .7 * a, 'right')); }
        }

        function draw(snap) {
            ctx.clearRect(0, 0, W, H);
            guides();
            const blink = Math.sin(t * 7) > 0 ? 1 : .12;
            for (const p of P) {
                const [u, v, a0] = SHAPES[p.shape](p);
                if (snap) { p.x = X(u); p.y = Y(v); p.c = pal()[p.shape].slice(); }
                const a = a0 < 0 ? blink : a0;
                ctx.fillStyle = rgba(p.c, a);
                ctx.beginPath(); ctx.arc(p.x, p.y, 1.15 + p.s2 * 1.25, 0, TAU); ctx.fill();
            }
        }

        let last = performance.now();
        function frame(now) {
            const dt = Math.min(.05, (now - last) / 1000); last = now;
            if (visible && !document.hidden) {
                t += dt;
                for (let i = 0; i < 4; i++) guide[i] += ((i === step ? 1 : 0) - guide[i]) * Math.min(1, dt * 4);
                const target = pal();
                for (const p of P) {
                    if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) p.shape = p.next; }
                    const [u, v] = SHAPES[p.shape](p), tx = X(u), ty = Y(v);
                    let ax = (tx - p.x) * 46 - p.vx * 9.5, ay = (ty - p.y) * 46 - p.vy * 9.5;
                    const dx = p.x - M.x, dy = p.y - M.y, d = Math.hypot(dx, dy);
                    if (d < 80) { const f = (1 - d / 80) * 5200; ax += dx / (d || 1) * f; ay += dy / (d || 1) * f; }
                    p.vx += ax * dt; p.vy += ay * dt; p.x += p.vx * dt; p.y += p.vy * dt;
                    const c = target[p.shape], k = Math.min(1, dt * 3.5);
                    p.c[0] += (c[0] - p.c[0]) * k; p.c[1] += (c[1] - p.c[1]) * k; p.c[2] += (c[2] - p.c[2]) * k;
                }
                draw(false);
            } else last = now;
            requestAnimationFrame(frame);
        }

        readTheme(); if (reduce) guide[step] = 1; size();
        if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else addEventListener('resize', size);
        new MutationObserver(() => { readTheme(); if (reduce) draw(true); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
        matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readTheme);
        cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); M.x = e.clientX - r.left; M.y = e.clientY - r.top; }, { passive: true });
        cv.addEventListener('pointerleave', () => { M.x = M.y = -1e4; });
        new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(cv);
        if (!reduce) requestAnimationFrame(frame);
        return {
            setStep(i) {
                step = i;
                if (reduce) { P.forEach(p => { p.shape = p.next = i; }); guide.fill(0); guide[i] = 1; draw(true); return; }
                // sweep left-to-right with a little scatter
                for (const p of P) { p.next = i; p.wait = p.s1 * .22 + (p.x / (W || 1)) * .38; }
            }
        };
    }

    /* ---------- marquee speeds up with scroll velocity ---------- */
    const mq = $('.marquee__track');
    if (mq && !reduce && mq.getAnimations) {
        let prev = scrollY, rate = 1;
        const tick = () => {
            const v = Math.abs(scrollY - prev); prev = scrollY;
            rate += ((1 + Math.min(v, 80) / 12) - rate) * 0.08;
            mq.getAnimations().forEach(a => { a.playbackRate = rate; });
            requestAnimationFrame(tick);
        };
        tick();
    }

    /* ---------- Singapore clock ---------- */
    const clock = $('[data-clock]');
    if (clock) {
        const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Singapore', hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const upd = () => { clock.textContent = f.format(new Date()) + ' SGT'; };
        upd(); setInterval(upd, 1000);
    }

    /* ---------- lightbox for article images ---------- */
    const article = $('.article');
    if (article) {
        const lb = document.createElement('div'); lb.className = 'lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Image viewer');
        const lbImg = document.createElement('img'); lbImg.alt = '';
        const lbCap = document.createElement('p'); lbCap.className = 'lightbox__cap';
        lb.append(lbImg, lbCap); body.append(lb);
        let last = null;
        const close = () => { lb.classList.remove('is-open'); lenis && lenis.start(); last && last.focus && last.focus(); };
        lb.addEventListener('click', close);
        addEventListener('keydown', e => { if (e.key === 'Escape' && lb.classList.contains('is-open')) close(); });
        article.addEventListener('click', e => {
            const img = e.target.closest('img');
            if (!img || img.closest('a') || img.naturalWidth < 120) return;
            last = img;
            lbImg.src = img.currentSrc || img.src;
            lbImg.alt = img.alt || '';
            const p = img.closest('p');
            lbCap.textContent = p ? p.textContent.trim().slice(0, 240) : '';
            lb.classList.add('is-open');
            lenis && lenis.stop();
        });
    }

    /* ---------- go ---------- */
    onScroll();
    requestAnimationFrame(() => body.classList.add('is-loaded'));
})();
