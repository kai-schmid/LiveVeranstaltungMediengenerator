// Festlicher Stil ("Sechseck"): nachgebaut nach den After-Effects-Bauchbinden der Weihnachtsgottesdienste.
//   – Sechseck mit Sternenhimmel und leuchtendem Symbol
//   – heller, halbtransparenter Balken (Zeile 1) und dunkler Sternen-Balken (Zeile 2), beide mit Pfeilspitze
//   – Zeile 2 erscheint wie mit der Schreibmaschine, *Hervorhebungen* in eigener Farbe
//   – funkelnde bzw. fallende Partikel (Sterne, Schnee, Funken, Blätter, Blüten) – je Jahreszeit einstellbar
// Läuft wie der Grafik-Renderer im Ausgabefenster, in der Browser-Quelle und in der Vorschau der App.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module && module.exports) module.exports = api;
    if (typeof window !== 'undefined') window.LTFestive = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    // ---------- Maße (1920x1080, Maßstab 1), gemessen am Original ----------
    const GEO = {
        hexW: 192, hexH: 169,          // regelmäßiges Sechseck, Spitzen links/rechts
        bar1Top: 24, bar1H: 60,        // heller Balken endet genau in der Mitte des Sechsecks
        bar2H: 65,
        barStart: 96,                  // Balken beginnen unter der Mitte des Sechsecks
        text1Left: 212, text2Left: 209,
        bar1PadRight: 32, bar2PadRight: 26,
        arrow1: 15, arrow2: 17
    };

    // ---------- Zeitablauf (ms), gemessen am Original mit 25 Bildern/s ----------
    const TIMING = {
        in: {
            hex: [0, 200], bar1: [100, 420], bar2: [180, 600], line1: [500, 760],
            line2Start: 760, line2Span: 640, charFade: 120
        },
        out: {
            line2Span: 560, charFade: 100, line1: [60, 300], bar1: [320, 720], bar2: [380, 760], hex: [740, 960]
        }
    };
    const IN_TOTAL = TIMING.in.line2Start + TIMING.in.line2Span + TIMING.in.charFade;
    const OUT_TOTAL = TIMING.out.hex[1] + 40;

    // Aufklappen des Sechsecks: aus einer schmalen Raute (gestauchtes Sechseck) in die volle Form
    const HEX_KEYFRAMES = [
        { transform: 'scale(0.08, 0.36)', offset: 0 },
        { transform: 'scale(0.12, 0.5)', offset: 0.25 },
        { transform: 'scale(0.25, 0.75)', offset: 0.45 },
        { transform: 'scale(0.45, 1)', offset: 0.6 },
        { transform: 'scale(0.75, 1)', offset: 0.8 },
        { transform: 'scale(1, 1)', offset: 1 }
    ];
    const EASE_OUT = 'cubic-bezier(0.22, 0.8, 0.3, 1)';
    const EASE_IN = 'cubic-bezier(0.6, 0, 0.8, 0.3)';

    // ---------- Symbole (weiß, 100x100) ----------
    const ICONS = {
        note: { name: 'Lied (Noten)', svg: '<path d="M38 20 L80 12 V64 a11 9 -12 1 1 -6 -8 V30 L44 36 V72 a11 9 -12 1 1 -6 -8 Z"/>' },
        person: { name: 'Person (Pfarrer)', svg: '<circle cx="50" cy="20" r="13"/><path d="M50 35 C34 35 27 48 26 62 L24 92 H76 L74 62 C73 48 66 35 50 35 Z"/><path d="M44 37 L50 45 L56 37 L60 39 L54 55 L50 49 L46 55 L40 39 Z" fill="#000" fill-opacity=".55"/>' },
        speaker: { name: 'Person', svg: '<circle cx="50" cy="22" r="14"/><path d="M50 40 C32 40 24 54 23 68 L22 92 H78 L77 68 C76 54 68 40 50 40 Z"/>' },
        bible: { name: 'Bibel (Lesung)', svg: '<g fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"><path d="M50 34 C40 26 24 25 10 29 V74 C24 70 40 71 50 79 C60 71 76 70 90 74 V29 C76 25 60 26 50 34 Z"/><path d="M50 34 V79"/><path d="M6 36 V80 C22 76 38 77 50 84 C62 77 78 76 94 80 V36"/><path d="M18 39 C28 37 37 38 44 42 M18 49 C28 47 37 48 44 52 M18 59 C28 57 37 58 44 62 M56 42 C63 38 72 37 82 39 M56 52 C63 48 72 47 82 49 M56 62 C63 58 72 57 82 59" stroke-width="2.5"/></g>' },
        list: { name: 'Liste (Abkündigungen)', svg: '<g fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"><rect x="18" y="10" width="64" height="80" rx="4"/><rect x="27" y="22" width="12" height="12"/><rect x="27" y="44" width="12" height="12"/><rect x="27" y="66" width="12" height="12"/><path d="M46 28 H72 M46 50 H72 M46 72 H72"/><path d="M28 27 L33 32 L42 19 M28 49 L33 54 L42 41" stroke-width="3.5"/></g>' },
        offering: { name: 'Opfer (Kollekte)', svg: '<path d="M22 30 L50 18 L78 30 V80 L50 92 L22 80 Z" fill-opacity=".95"/><path d="M22 30 L50 42 L78 30 M50 42 V92" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2.5"/><rect x="41" y="25" width="18" height="5" rx="2" fill="#000" fill-opacity=".6" transform="rotate(-8 50 27)"/>' },
        church: { name: 'Kirche', svg: '<g fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"><path d="M30 6 V16 M25 11 H35"/><path d="M22 32 L30 16 L38 32 Z"/><path d="M22 32 H38 V92 H22 Z"/><path d="M38 52 L66 36 L92 56 M38 92 H88 V58"/><rect x="27" y="40" width="6" height="9"/><rect x="27" y="60" width="6" height="9"/><path d="M56 92 V74 a7 7 0 0 1 14 0 V92"/></g>' },
        cross: { name: 'Kreuz', svg: '<path d="M43 8 H57 V30 H78 V44 H57 V92 H43 V44 H22 V30 H43 Z"/>' },
        dove: { name: 'Taube (Pfingsten)', svg: '<path d="M14 54 C26 52 36 46 44 36 C48 22 60 12 76 14 C68 18 64 24 64 30 C72 30 80 34 86 40 C76 40 70 44 66 50 C62 68 46 82 24 84 C34 78 40 72 42 66 C32 66 22 62 14 54 Z"/><circle cx="72" cy="24" r="2.2" fill="#000" fill-opacity=".6"/>' },
        candle: { name: 'Kerze (Advent)', svg: '<path d="M50 6 C58 18 60 26 50 34 C40 26 42 18 50 6 Z"/><rect x="38" y="40" width="24" height="50" rx="3"/><path d="M50 34 V40" stroke="#fff" stroke-width="2.5"/><path d="M30 92 H70" stroke="#fff" stroke-width="4"/>' },
        star: { name: 'Stern', svg: '<path d="M50 6 L58 38 L92 38 L64 57 L75 92 L50 70 L25 92 L36 57 L8 38 L42 38 Z"/>' },
        heart: { name: 'Herz', svg: '<path d="M50 88 C20 66 8 50 8 34 C8 20 18 12 30 12 C40 12 46 18 50 26 C54 18 60 12 70 12 C82 12 92 20 92 34 C92 50 80 66 50 88 Z"/>' },
        mic: { name: 'Mikrofon', svg: '<rect x="36" y="8" width="28" height="50" rx="14"/><path d="M26 44 C26 60 36 70 50 70 C64 70 74 60 74 44" fill="none" stroke="#fff" stroke-width="5"/><path d="M50 70 V86 M36 90 H64" stroke="#fff" stroke-width="5"/>' },
        clock: { name: 'Uhr', svg: '<circle cx="50" cy="50" r="38" fill="none" stroke="#fff" stroke-width="6"/><path d="M50 24 V50 L68 62" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>' },
        sun: { name: 'Sonne (Ostern/Sommer)', svg: '<circle cx="50" cy="50" r="18"/><g stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M50 8 V20 M50 80 V92 M8 50 H20 M80 50 H92 M20 20 L28 28 M72 72 L80 80 M80 20 L72 28 M28 72 L20 80"/></g>' },
        wheat: { name: 'Ähre (Erntedank)', svg: '<path d="M50 94 V30" stroke="#fff" stroke-width="4"/><g><ellipse cx="50" cy="16" rx="6" ry="11"/><ellipse cx="40" cy="34" rx="5.5" ry="11" transform="rotate(-30 40 34)"/><ellipse cx="60" cy="34" rx="5.5" ry="11" transform="rotate(30 60 34)"/><ellipse cx="40" cy="52" rx="5.5" ry="11" transform="rotate(-30 40 52)"/><ellipse cx="60" cy="52" rx="5.5" ry="11" transform="rotate(30 60 52)"/><ellipse cx="40" cy="70" rx="5.5" ry="11" transform="rotate(-30 40 70)"/><ellipse cx="60" cy="70" rx="5.5" ry="11" transform="rotate(30 60 70)"/></g>' }
    };

    function iconUrl(key) {
        const icon = ICONS[key];
        if (!icon) return '';
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="#fff">${icon.svg}</svg>`;
        return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }

    // ---------- Hervorhebungen: *so* geschriebener Text erscheint in der Hervorhebungsfarbe ----------
    function parseHighlights(text) {
        const parts = [];
        const re = /\*([^*]+)\*/g;
        let last = 0;
        let m;
        const s = String(text || '');
        while ((m = re.exec(s))) {
            if (m.index > last) parts.push({ text: s.slice(last, m.index), hl: false });
            parts.push({ text: m[1], hl: true });
            last = m.index + m[0].length;
        }
        if (last < s.length) parts.push({ text: s.slice(last), hl: false });
        return parts.filter(p => p.text);
    }

    /** Text ohne Markierungen (für Vergleiche, Barrierefreiheit) */
    function plainText(text) {
        return parseHighlights(text).map(p => p.text).join('');
    }

    // ---------- Zufall mit festem Startwert: alle Ausgaben zeigen denselben Sternenhimmel ----------
    function rng(seed) {
        let s = seed >>> 0 || 1;
        return () => {
            s ^= s << 13; s >>>= 0;
            s ^= s >> 17;
            s ^= s << 5; s >>>= 0;
            return s / 4294967296;
        };
    }

    function hexRgb(hex) {
        const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
        const n = m ? parseInt(m[1], 16) : 0;
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    const rgba = (hex, a) => {
        const [r, g, b] = hexRgb(hex);
        return `rgba(${r}, ${g}, ${b}, ${a})`;
    };

    // ---------- Sternenhimmel-Textur (einmal je Farbkombination erzeugt) ----------
    const textureCache = new Map();

    function makeTexture({ dark = '#01052b', dark2 = '#1b2a5c', star = '#ffffff' } = {}) {
        const key = `${dark}|${dark2}|${star}`;
        if (textureCache.has(key)) return textureCache.get(key);
        if (typeof document === 'undefined') return '';
        const W = 1024;
        const H = 512;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        const rand = rng(20201224);
        ctx.fillStyle = dark;
        ctx.fillRect(0, 0, W, H);
        // Nebelschleier (nahtlos: an den Rändern wiederholt)
        for (let i = 0; i < 9; i++) {
            const x = rand() * W;
            const y = rand() * H;
            const r = 120 + rand() * 260;
            for (const dx of [-W, 0, W]) {
                for (const dy of [-H, 0, H]) {
                    const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
                    g.addColorStop(0, rgba(dark2, 0.16 + rand() * 0.14));
                    g.addColorStop(1, rgba(dark2, 0));
                    ctx.fillStyle = g;
                    ctx.fillRect(0, 0, W, H);
                }
            }
        }
        // feiner Sternenstaub
        const drawStar = (x, y, r, a) => {
            for (const dx of [-W, 0, W]) {
                for (const dy of [-H, 0, H]) {
                    const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r * 2.5);
                    g.addColorStop(0, rgba(star, a));
                    g.addColorStop(0.4, rgba(star, a * 0.5));
                    g.addColorStop(1, rgba(star, 0));
                    ctx.fillStyle = g;
                    ctx.beginPath();
                    ctx.arc(x + dx, y + dy, r * 2.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        };
        for (let i = 0; i < 2600; i++) drawStar(rand() * W, rand() * H, 0.25 + rand() * 0.45, 0.1 + rand() * 0.4);
        for (let i = 0; i < 60; i++) drawStar(rand() * W, rand() * H, 0.6 + rand() * 0.7, 0.35 + rand() * 0.45);
        const url = canvas.toDataURL('image/png');
        textureCache.set(key, url);
        return url;
    }

    // ---------- Partikel (funkelnde Sterne, Schnee, Funken, Blätter, Blüten) ----------
    const KINDS = {
        stars: { name: 'Funkelnde Sterne', density: 1 / 420, size: [0.35, 1.15], life: [0.4, 1.8], vx: [-4, 4], vy: [-3, 5] },
        snow: { name: 'Schneeflocken', density: 1 / 1400, size: [1.2, 3.2], life: [3, 6], vx: [-8, 8], vy: [18, 42] },
        sparks: { name: 'Aufsteigende Funken', density: 1 / 1600, size: [0.8, 2], life: [1.5, 3.5], vx: [-6, 6], vy: [-40, -15] },
        leaves: { name: 'Fallende Blätter', density: 1 / 3200, size: [3, 6], life: [3, 6], vx: [-14, 6], vy: [14, 30] },
        petals: { name: 'Blüten', density: 1 / 3200, size: [2.5, 5], life: [3, 6], vx: [-12, 12], vy: [6, 20] },
        none: { name: 'Keine', density: 0 }
    };

    const fields = new Set();
    let rafId = null;
    let lastFrame = 0;
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn => setTimeout(() => fn(Date.now()), 40));
    const caf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : clearTimeout;

    function loop(now) {
        rafId = null;
        if (fields.size === 0) return;
        // 25 Bilder/s wie im Original – schont außerdem Vorschau und Browser-Quelle
        if (now - lastFrame >= 38) {
            const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0.04);
            lastFrame = now;
            fields.forEach(f => f.step(dt));
        }
        rafId = raf(loop);
    }

    function between([a, b], r) {
        return a + (b - a) * r();
    }

    /**
     * Partikel auf einem Canvas, das eine dunkle Fläche ausfüllt.
     * @param canvas  <canvas> (wird auf die CSS-Größe des Elternelements gebracht)
     */
    function createParticleField(canvas, seed = 1) {
        const ctx = canvas.getContext('2d');
        const rand = rng(seed * 7919 + 13);
        let opts = { kind: 'stars', color: '#ffffff' };
        let particles = [];
        let w = 0;
        let h = 0;
        let lastSize = 0;

        function spawn(p, initial) {
            const k = KINDS[opts.kind] || KINDS.stars;
            p.x = rand() * w;
            p.y = rand() * h;
            if (!initial && (opts.kind === 'snow' || opts.kind === 'leaves' || opts.kind === 'petals')) p.y = -6;
            if (!initial && opts.kind === 'sparks') p.y = h + 4;
            p.r = between(k.size, rand);
            p.life = between(k.life, rand);
            p.age = initial ? rand() * p.life : 0;
            p.vx = between(k.vx, rand);
            p.vy = between(k.vy, rand);
            p.rot = rand() * Math.PI * 2;
            p.spin = (rand() - 0.5) * 3;
            p.peak = 0.45 + rand() * 0.55;
            return p;
        }

        function resize() {
            const nw = Math.round(canvas.offsetWidth);
            const nh = Math.round(canvas.offsetHeight);
            if (nw === w && nh === h) return;
            w = nw;
            h = nh;
            canvas.width = Math.max(1, w);
            canvas.height = Math.max(1, h);
            const k = KINDS[opts.kind] || KINDS.stars;
            const count = Math.min(400, Math.round(w * h * (k.density || 0)));
            particles = Array.from({ length: count }, () => spawn({}, true));
        }

        function draw() {
            ctx.clearRect(0, 0, w, h);
            const [r, g, b] = hexRgb(opts.color);
            particles.forEach(p => {
                const t = p.age / p.life;
                const fade = Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
                const a = p.peak * fade;
                if (a <= 0.01) return;
                if (opts.kind === 'leaves' || opts.kind === 'petals') {
                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.rot);
                    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
                    ctx.beginPath();
                    ctx.ellipse(0, 0, p.r, p.r * (opts.kind === 'leaves' ? 0.45 : 0.7), 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                    return;
                }
                const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3);
                glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${a})`);
                glow.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${a * 0.55})`);
                glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2);
                ctx.fill();
            });
        }

        const field = {
            setOptions(next) {
                const changed = next.kind !== opts.kind;
                opts = { ...opts, ...next };
                if (changed) {
                    w = h = 0;
                    resize();
                }
            },
            step(dt) {
                lastSize += dt;
                if (lastSize > 0.5 || !w) {
                    lastSize = 0;
                    resize();
                }
                if (!w || !h) return;
                particles.forEach(p => {
                    p.age += dt;
                    p.x += p.vx * dt + (opts.kind === 'snow' || opts.kind === 'petals' ? Math.sin(p.age * 1.7 + p.rot) * 6 * dt : 0);
                    p.y += p.vy * dt;
                    p.rot += p.spin * dt;
                    if (p.age >= p.life || p.y > h + 8 || p.y < -10 || p.x < -10 || p.x > w + 10) spawn(p, false);
                });
                draw();
            },
            destroy() {
                fields.delete(field);
                if (fields.size === 0 && rafId !== null) {
                    caf(rafId);
                    rafId = null;
                }
            }
        };
        fields.add(field);
        if (rafId === null) rafId = raf(loop);
        return field;
    }

    // ---------- Aufbau ----------

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    /** Dunkle Fläche mit Sternenhimmel + Partikeln */
    function darkSurface(className, seed) {
        const node = el('div', `fx-dark ${className}`);
        const canvas = el('canvas', 'fx-particles');
        node.appendChild(canvas);
        node._field = null;
        node._seed = seed;
        return node;
    }

    /** Partikel einer Fläche starten bzw. umstellen */
    function updateSurface(node, look) {
        if (!node._field) node._field = createParticleField(node.querySelector('.fx-particles'), node._seed);
        node._field.setOptions({ kind: look.particles || 'stars', color: look.particleColor || '#ffffff' });
    }

    function destroySurfaces(root) {
        root.querySelectorAll('.fx-dark').forEach(n => {
            if (n._field) n._field.destroy();
            n._field = null;
        });
    }

    /** CSS-Variablen des festlichen Stils am Element setzen */
    function applyLook(node, look, textureUrl) {
        const s = node.style;
        const l = look || {};
        s.setProperty('--fx-light', rgba(l.light || '#f5f6f8', l.lightOpacity === undefined ? 0.7 : l.lightOpacity));
        s.setProperty('--fx-light-edge', rgba(l.light || '#f5f6f8', Math.min(1, (l.lightOpacity === undefined ? 0.7 : l.lightOpacity) + 0.06)));
        s.setProperty('--fx-dark', l.dark || '#01052b');
        s.setProperty('--fx-text1', l.text1 || '#02042d');
        s.setProperty('--fx-text1b', mix(l.text1 || '#02042d', '#ffffff', 0.16));
        s.setProperty('--fx-text2', l.text2 || '#ffffff');
        s.setProperty('--fx-hl', l.highlight || '#eba465');
        s.setProperty('--fx-font1', fontFamily(l.font1, 'Calibri, "Segoe UI", sans-serif'));
        s.setProperty('--fx-font2', fontFamily(l.font2, 'Calibri, "Segoe UI", sans-serif'));
        s.setProperty('--fx-texture', textureUrl ? `url("${textureUrl}")` : 'none');
        node.classList.toggle('fx-upper', l.uppercase !== false);
        node.classList.toggle('fx-glow', l.glow !== false);
    }

    function fontFamily(name, fallback) {
        const clean = String(name || '').replace(/["\\;{}<>]/g, '').trim();
        return clean ? `"${clean}", ${fallback}` : fallback;
    }

    function mix(a, b, t) {
        const x = hexRgb(a);
        const y = hexRgb(b);
        const c = x.map((v, i) => Math.round(v + (y[i] - v) * t));
        return `#${c.map(v => v.toString(16).padStart(2, '0')).join('')}`;
    }

    /** Text in einzelne Zeichen zerlegen (für die Schreibmaschine), Hervorhebungen als Klasse */
    function fillChars(container, text) {
        container.replaceChildren();
        parseHighlights(text).forEach(part => {
            Array.from(part.text).forEach(ch => {
                container.appendChild(el('span', part.hl ? 'fx-ch fx-hl' : 'fx-ch', ch));
            });
        });
    }

    function fillParts(container, text) {
        container.replaceChildren(...parseHighlights(text).map(p => el('span', p.hl ? 'fx-hl' : '', p.text)));
    }

    /**
     * Sechseck-Gruppe: Sechseck mit Symbol, heller Balken (Zeile 1), dunkler Balken (Zeile 2).
     * Wird für Bauchbinde und Timer genutzt.
     */
    function buildGroup(seed = 1) {
        const group = el('div', 'fx-group');
        // Jeder Balken gleitet unter dem Sechseck hervor: außen der Rahmen (schneidet links ab), innen der Balken
        const bar1 = el('div', 'fx-bar fx-bar1');
        const slide1 = el('div', 'fx-slide');
        const shape1 = el('div', 'fx-shape fx-shape1');
        const clip1 = el('div', 'fx-clip');
        const line1 = el('div', 'fx-line1');
        clip1.appendChild(line1);
        slide1.append(shape1, clip1);
        bar1.appendChild(slide1);

        const bar2 = el('div', 'fx-bar fx-bar2');
        const slide2 = el('div', 'fx-slide');
        const shape2 = darkSurface('fx-shape fx-shape2', seed + 1);
        const line2 = el('div', 'fx-line2');
        slide2.append(shape2, line2);
        bar2.appendChild(slide2);

        const hex = darkSurface('fx-hex', seed);
        const icon = el('img', 'fx-icon');
        icon.alt = '';
        hex.appendChild(icon);

        group.append(bar1, bar2, hex);
        return group;
    }

    /**
     * Inhalt der Gruppe setzen.
     * @param opts { line1, line2, iconSrc, look, textureUrl, typewriter: Zeile 2 als Einzelzeichen }
     */
    function updateGroup(group, { line1, line2, iconSrc, look, textureUrl, typewriter = true, mirror = false }) {
        applyLook(group, look, textureUrl);
        group.classList.toggle('fx-mirror', !!mirror);
        const l1 = group.querySelector('.fx-line1');
        const l2 = group.querySelector('.fx-line2');
        if (l1.dataset.text !== (line1 || '')) {
            l1.dataset.text = line1 || '';
            fillParts(l1, line1 || '');
        }
        const key = `${typewriter}|${line2 || ''}`;
        if (l2.dataset.key !== key) {
            l2.dataset.key = key;
            if (typewriter) fillChars(l2, line2 || '');
            else fillParts(l2, line2 || '');
        }
        group.querySelector('.fx-bar1').hidden = !line1;
        group.querySelector('.fx-bar2').hidden = !line2;
        const icon = group.querySelector('.fx-icon');
        icon.hidden = !iconSrc;
        if (iconSrc && icon.getAttribute('src') !== iconSrc) icon.src = iconSrc;
        group.querySelectorAll('.fx-dark').forEach(n => updateSurface(n, look || {}));
    }

    // ---------- Animation ----------

    function anim(node, keyframes, [from, to], easing, fill = 'both') {
        if (!node || typeof node.animate !== 'function') return null;
        return node.animate(keyframes, { duration: Math.max(1, to - from), delay: from, easing, fill });
    }

    function cancelAll(group) {
        if (typeof group.getAnimations === 'function') {
            group.getAnimations({ subtree: true }).forEach(a => a.cancel());
        }
    }

    // Herausgleiten mit Bewegungsunschärfe (waagerecht, nur während der schnellen Bewegung)
    const SLIDE_IN = [
        { transform: 'translateX(-100%)', filter: 'url(#fx-motion-blur)', offset: 0 },
        { transform: 'translateX(-12%)', filter: 'url(#fx-motion-blur)', offset: 0.55 },
        { transform: 'translateX(-4%)', filter: 'none', offset: 0.7 },
        { transform: 'translateX(0)', filter: 'none', offset: 1 }
    ];
    const SLIDE_OUT = [
        { transform: 'translateX(0)', filter: 'none', offset: 0 },
        { transform: 'translateX(-6%)', filter: 'none', offset: 0.3 },
        { transform: 'translateX(-20%)', filter: 'url(#fx-motion-blur)', offset: 0.45 },
        { transform: 'translateX(-100%)', filter: 'url(#fx-motion-blur)', offset: 1 }
    ];

    /** Gespiegelte Variante: Balken gleiten nach links heraus (Sechseck rechts) */
    const mirrorFrames = frames => frames.map(k => ({ ...k, transform: k.transform.replace('translateX(-', 'translateX(') }));
    const SLIDE_IN_M = mirrorFrames(SLIDE_IN);
    const SLIDE_OUT_M = mirrorFrames(SLIDE_OUT);
    const isMirrored = group => group.classList.contains('fx-mirror');

    /** SVG-Filter für die waagerechte Bewegungsunschärfe einmal ins Dokument legen */
    function ensureFilters(doc) {
        if (!doc || doc.getElementById('fx-motion-blur')) return;
        const holder = doc.createElement('div');
        holder.setAttribute('aria-hidden', 'true');
        holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
        holder.innerHTML = '<svg width="0" height="0"><defs><filter id="fx-motion-blur" x="-20%" y="0" width="140%" height="100%">'
            + '<feGaussianBlur stdDeviation="9 0"/></filter></defs></svg>';
        (doc.body || doc.documentElement).appendChild(holder);
    }

    /** Einblenden wie im Original; instant = ohne Animation. Gibt die Dauer in ms zurück. */
    function animateIn(group, { instant = false } = {}) {
        cancelAll(group);
        if (instant) return 0;
        const t = TIMING.in;
        anim(group.querySelector('.fx-hex'), HEX_KEYFRAMES, t.hex, 'linear');
        ensureFilters(group.ownerDocument);
        const slideIn = isMirrored(group) ? SLIDE_IN_M : SLIDE_IN;
        anim(group.querySelector('.fx-bar1 .fx-slide'), slideIn, t.bar1, EASE_OUT);
        anim(group.querySelector('.fx-bar2 .fx-slide'), slideIn, t.bar2, EASE_OUT);
        anim(group.querySelector('.fx-line1'), [{ transform: 'translateY(110%)' }, { transform: 'translateY(0)' }], t.line1, EASE_OUT);
        const chars = group.querySelectorAll('.fx-line2 .fx-ch');
        if (chars.length) {
            const step = t.line2Span / chars.length;
            chars.forEach((ch, i) => {
                const from = t.line2Start + i * step;
                anim(ch, [{ opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0px)' }], [from, from + t.charFade], 'ease-out');
            });
        } else {
            anim(group.querySelector('.fx-line2'), [{ opacity: 0 }, { opacity: 1 }], [t.line2Start, t.line2Start + 300], 'ease-out');
        }
        return IN_TOTAL;
    }

    /** Ausblenden (umgekehrte Reihenfolge, etwas schneller). Gibt die Dauer in ms zurück. */
    function animateOut(group, { instant = false } = {}) {
        if (instant) return 0;
        const t = TIMING.out;
        const chars = [...group.querySelectorAll('.fx-line2 .fx-ch')];
        if (chars.length) {
            const step = t.line2Span / chars.length;
            chars.forEach((ch, i) => {
                const from = (chars.length - 1 - i) * step;
                anim(ch, [{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(6px)' }], [from, from + t.charFade], 'ease-in');
            });
        } else {
            anim(group.querySelector('.fx-line2'), [{ opacity: 1 }, { opacity: 0 }], [0, 300], 'ease-in');
        }
        anim(group.querySelector('.fx-line1'), [{ transform: 'translateY(0)' }, { transform: 'translateY(110%)' }], t.line1, EASE_IN);
        ensureFilters(group.ownerDocument);
        const slideOut = isMirrored(group) ? SLIDE_OUT_M : SLIDE_OUT;
        anim(group.querySelector('.fx-bar1 .fx-slide'), slideOut, t.bar1, EASE_IN);
        anim(group.querySelector('.fx-bar2 .fx-slide'), slideOut, t.bar2, EASE_IN);
        anim(group.querySelector('.fx-hex'), [...HEX_KEYFRAMES].reverse().map((k, i, all) => ({ ...k, offset: 1 - HEX_KEYFRAMES[all.length - 1 - i].offset })), t.hex, 'linear');
        return OUT_TOTAL;
    }

    return {
        GEO, TIMING, IN_TOTAL, OUT_TOTAL, ICONS, KINDS,
        iconUrl, parseHighlights, plainText, makeTexture, createParticleField,
        buildGroup, updateGroup, animateIn, animateOut, applyLook, darkSurface, updateSurface, destroySurfaces,
        fillParts
    };
});
