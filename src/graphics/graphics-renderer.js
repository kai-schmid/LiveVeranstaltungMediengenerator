// Zeichnet alle Grafik-Ebenen (Liedtafel, Bauchbinde, Ticker, Timer, Logos, Nachricht, Bild) als HTML.
// Derselbe Code läuft im Ausgabefenster, in der Browser-Quelle (OBS/vMix) und in der Programm-Vorschau der App.
//
// Modi:
//   'fill' – nur die Einblendungen (für Key/Livestream), nie die Liedtafel
//   'key'  – wie fill, aber als Maske weiß auf schwarz
//   'tafel'– die Liedtafel, darüber nur die Einblendungen, die laut state.tafelOverlays auch dort erscheinen sollen
//
// Gearbeitet wird auf einer festen 1920x1080-Bühne, die per CSS auf die tatsächliche Größe skaliert wird.
// Der Zustand (siehe src/renderer/js/graphics/program.js) wird komplett per apply(state) übergeben;
// der Renderer findet selbst heraus, was ein-, aus- oder nur umgeblendet werden muss.
(function (root, factory) {
    const timer = root.LTTimer || (typeof require === 'function' ? require('./timer-logic') : null);
    const festive = root.LTFestive || (typeof require === 'function' ? require('./festive') : null);
    const api = factory(timer, festive);
    if (typeof module === 'object' && module && module.exports) module.exports = api;
    if (typeof window !== 'undefined') window.LTGraphics = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Timer, Festive) {
    const STAGE_W = 1920;
    const STAGE_H = 1080;
    const LAYERS = ['bg', 'bgimage', 'tafel', 'image', 'lowerthird', 'message', 'timer', 'ticker', 'logo'];
    const KEY_COLORS = { black: '#000000', green: '#00f900', blue: '#0047bb' };
    const TIMER_TICK_MS = 100;

    // ---------- kleine Hilfen ----------

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function hexToRgba(hex, alpha) {
        const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
        const n = m ? parseInt(m[1], 16) : 0;
        return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
    }

    /** Schriftname sicher als CSS-String (Anführungszeichen/Backslashes entfernen) */
    function cssFontFamily(name, fallback) {
        const clean = String(name || '').replace(/["\\;{}<>]/g, '').trim();
        return clean ? `"${clean}", ${fallback}` : fallback;
    }

    const num = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback);

    // ---------- Renderer ----------

    /**
     * @param root     Element, das die Grafik ausfüllt (bekommt die Klasse gfx-root)
     * @param options  { assetBase: URL-Präfix für Bild-/Schriftdateien, mode: 'fill' | 'key' | 'tafel' }
     */
    function createGraphicsRenderer(root, { assetBase = '', mode = 'fill' } = {}) {
        root.classList.add('gfx-root');
        if (mode === 'key') root.classList.add('gfx-key');
        if (mode === 'tafel') root.classList.add('gfx-tafel-mode');

        const stage = el('div', 'gfx-stage');
        root.appendChild(stage);
        const layers = {};
        LAYERS.forEach(name => {
            layers[name] = el('div', `gfx-layer gfx-layer-${name}`);
            stage.appendChild(layers[name]);
        });

        // Liedtafel: Kopie des Canvas-Bildes der App
        const tafelWrap = el('div', 'gfx-anim gfx-tafel-wrap');
        const tafelCanvas = el('canvas', 'gfx-tafel');
        tafelCanvas.width = STAGE_W;
        tafelCanvas.height = STAGE_H;
        tafelWrap.appendChild(tafelCanvas);
        layers.tafel.appendChild(tafelWrap);

        let state = null;
        let clockOffset = 0;            // Abweichung der eigenen Uhr zur Uhr der App
        let timerInterval = null;
        let tickerSignature = '';
        let flipInterval = null;
        const loadedFonts = new Set();

        const assetUrl = file => (file ? assetBase + encodeURIComponent(file) : '');
        const animMs = () => (state && state.theme ? num(state.theme.animMs, 500) : 500);

        // ---------- Ein-/Ausblenden ----------

        function animateIn(node) {
            node.classList.add('gfx-anim');
            void node.offsetWidth;   // Layout erzwingen, damit der Übergang startet
            node.classList.remove('gfx-out');
            node.classList.add('gfx-in');
        }

        function animateOut(node) {
            node.classList.remove('gfx-in');
            node.classList.add('gfx-out');
            setTimeout(() => node.remove(), animMs() + 80);
        }

        /** Eine Ebene mit höchstens einem Element, das beim Wechsel aus- und neu eingeblendet wird */
        function createSlot(layer) {
            let current = null;
            return {
                show(key, build, update) {
                    if (current && current.key === key) {
                        update(current.node);
                        return current.node;
                    }
                    this.hide();
                    const node = build();
                    layer.appendChild(node);
                    update(node);
                    animateIn(node);
                    if (node._fxIn) node._fxIn();
                    current = { key, node };
                    return node;
                },
                hide() {
                    if (!current) return;
                    const node = current.node;
                    current = null;
                    if (node._fxOut) {
                        // Festlicher Stil: eigene Animation, danach Partikel beenden und entfernen
                        const ms = node._fxOut();
                        setTimeout(() => {
                            if (Festive) Festive.destroySurfaces(node);
                            node.remove();
                        }, ms + 60);
                        return;
                    }
                    animateOut(node);
                },
                get node() {
                    return current ? current.node : null;
                }
            };
        }

        const slots = {
            bgimage: createSlot(layers.bgimage),
            image: createSlot(layers.image),
            lowerthird: createSlot(layers.lowerthird),
            message: createSlot(layers.message),
            timer: createSlot(layers.timer),
            ticker: createSlot(layers.ticker)
        };
        const logoNodes = new Map();

        // ---------- Größe ----------

        function fit() {
            const w = root.clientWidth;
            const h = root.clientHeight;
            if (!w || !h) return;
            const scale = Math.min(w / STAGE_W, h / STAGE_H);
            stage.style.transform = `translate(${(w - STAGE_W * scale) / 2}px, ${(h - STAGE_H * scale) / 2}px) scale(${scale})`;
            measureTicker();
        }

        let resizeObserver = null;
        if (typeof ResizeObserver === 'function') {
            resizeObserver = new ResizeObserver(fit);
            resizeObserver.observe(root);
        }

        // ---------- Design ----------

        function applyTheme(theme) {
            const t = theme || {};
            const s = root.style;
            s.setProperty('--gfx-font', cssFontFamily(t.font, 'Segoe UI, Arial, sans-serif'));
            s.setProperty('--gfx-font2', cssFontFamily(t.font2 || t.font, 'Segoe UI, Arial, sans-serif'));
            s.setProperty('--gfx-weight', String(num(t.fontWeight, 700)));
            s.setProperty('--gfx-accent', t.accent || '#0288d1');
            s.setProperty('--gfx-box', hexToRgba(t.box || '#000000', num(t.boxOpacity, 0.75)));
            s.setProperty('--gfx-box-solid', t.box || '#000000');
            s.setProperty('--gfx-text', t.text || '#ffffff');
            s.setProperty('--gfx-text2', t.text2 || '#dddddd');
            s.setProperty('--gfx-radius', `${num(t.radius, 6)}px`);
            s.setProperty('--gfx-scale', String(num(t.scale, 1)));
            s.setProperty('--gfx-mx', `${STAGE_W * num(t.margin, 5) / 100}px`);
            s.setProperty('--gfx-my', `${STAGE_H * num(t.margin, 5) / 100}px`);
            s.setProperty('--gfx-anim', `${animMs()}ms`);
            root.dataset.anim = t.animType || 'slide';
            root.classList.toggle('gfx-shadow', t.shadow !== false);
        }

        /** Design einer Einblendungsart (Stil, Animation, Logo, eigene Farben) */
        function design(key) {
            const theme = (state && state.theme) || {};
            return (theme.overlays && theme.overlays[key]) || {};
        }

        const CUSTOM_VARS = ['--gfx-accent', '--gfx-box', '--gfx-box-solid', '--gfx-text', '--gfx-text2', '--gfx-font', '--gfx-font2', '--gfx-anim'];

        /** Animation und eigene Farben/Schrift einer Einblendung am Element setzen (überschreibt die allgemeinen CSS-Variablen) */
        function styleNode(node, key) {
            const d = design(key);
            const theme = (state && state.theme) || {};
            const anim = d.anim || theme.animType || 'slide';
            node.dataset.anim = anim;
            CUSTOM_VARS.forEach(v => node.style.removeProperty(v));
            if (anim === 'none') node.style.setProperty('--gfx-anim', '0ms');
            const c = d.custom;
            if (!c) return d;
            if (c.accent) node.style.setProperty('--gfx-accent', c.accent);
            if (c.box) {
                node.style.setProperty('--gfx-box', hexToRgba(c.box, num(c.boxOpacity, 0.8)));
                node.style.setProperty('--gfx-box-solid', c.box);
            }
            if (c.text) node.style.setProperty('--gfx-text', c.text);
            if (c.text2) node.style.setProperty('--gfx-text2', c.text2);
            if (c.font) {
                const family = cssFontFamily(c.font, 'Segoe UI, Arial, sans-serif');
                node.style.setProperty('--gfx-font', family);
                node.style.setProperty('--gfx-font2', family);
            }
            return d;
        }

        /** Logo-Bild (img) auf eine Datei setzen oder verstecken */
        function setLogo(img, file) {
            img.hidden = !file;
            if (file && img.dataset.file !== file) {
                img.dataset.file = file;
                img.src = assetUrl(file);
            }
        }

        // ---------- Festlicher Stil ----------

        const isFestive = key => !!Festive && design(key).style === 'festive';

        function festiveLook() {
            return (state && state.theme && state.theme.festive) || {};
        }

        /**
         * Spiegeln (Sechseck rechts): 'on' immer, 'off' nie,
         * 'auto' (Standard) nur wenn die Einblendung rechts steht.
         */
        function festiveMirror(atRight) {
            const mode = festiveLook().mirror || 'auto';
            if (mode === 'on') return true;
            if (mode === 'off') return false;
            return !!atRight;
        }

        function festiveTexture() {
            const look = festiveLook();
            if (look.texture) return assetUrl(look.texture);
            return Festive.makeTexture({ dark: look.dark || '#01052b', dark2: look.dark2 || '#1b2a5c' });
        }

        /** Symbol fürs Sechseck: { builtin } aus der App oder { file } aus der Bibliothek */
        function iconSource(icon) {
            if (!icon) return null;
            if (icon.builtin) return Festive.iconUrl(icon.builtin) || null;
            if (icon.file) return assetUrl(icon.file);
            return null;
        }

        function festiveInstant(key) {
            const d = design(key);
            const theme = (state && state.theme) || {};
            return (d.anim || theme.animType) === 'none';
        }

        /** Sechseck-Gruppe mit eigener Ein-/Ausblend-Animation an einen Knoten hängen */
        function attachGroup(node, key, seed) {
            const group = Festive.buildGroup(seed);
            node.appendChild(group);
            node._fxIn = () => Festive.animateIn(group, { instant: festiveInstant(key) });
            node._fxOut = () => Festive.animateOut(group, { instant: festiveInstant(key) });
            return group;
        }

        function updateGroupIcon(group, icon) {
            const src = iconSource(icon);
            const img = group.querySelector('.fx-icon');
            img.classList.toggle('fx-icon-builtin', !!(icon && icon.builtin));
            return src;
        }

        /** Klassen neu setzen, dabei den Animationszustand (gfx-in) behalten */
        function setClasses(node, classes) {
            node.className = `${classes} gfx-anim${node.classList.contains('gfx-in') ? ' gfx-in' : ''}`;
        }

        function ensureFonts(fonts) {
            (fonts || []).forEach(font => {
                const id = `${font.family}|${font.file}`;
                if (loadedFonts.has(id) || typeof FontFace !== 'function') return;
                loadedFonts.add(id);
                const face = new FontFace(font.family, `url("${assetUrl(font.file)}")`);
                face.load().then(f => {
                    document.fonts.add(f);
                    tickerSignature = '';   // Breite ändert sich mit der Schrift -> Ticker neu vermessen
                    if (state) renderTicker(state.ticker);
                }).catch(() => loadedFonts.delete(id));
            });
        }

        // ---------- Hintergrund ----------

        function renderBackground(bg) {
            const b = bg || {};
            let color = 'transparent';
            if (b.mode === 'color') color = b.color || '#000000';
            else if (KEY_COLORS[b.mode]) color = KEY_COLORS[b.mode];
            layers.bg.style.background = color;

            if (b.image) {
                slots.bgimage.show(`bg|${b.image}`, () => {
                    const img = el('img', 'gfx-fullimage');
                    img.alt = '';
                    return img;
                }, (img) => {
                    if (img.dataset.file !== b.image) {
                        img.dataset.file = b.image;
                        img.src = assetUrl(b.image);
                    }
                    img.style.objectFit = b.imageFit === 'contain' ? 'contain' : 'cover';
                });
            } else {
                slots.bgimage.hide();
            }
        }

        // ---------- Liedtafel ----------

        function renderTafel(tafel) {
            const live = !!(tafel && tafel.live);
            if (live && !tafelWrap.classList.contains('gfx-in')) animateTafel(true);
            if (!live && tafelWrap.classList.contains('gfx-in')) animateTafel(false);
        }

        function animateTafel(show) {
            if (show) {
                void tafelWrap.offsetWidth;
                tafelWrap.classList.remove('gfx-out');
                tafelWrap.classList.add('gfx-in');
            } else {
                tafelWrap.classList.remove('gfx-in');
                tafelWrap.classList.add('gfx-out');
            }
        }

        /** Neues Bild der Liedtafel (Canvas, Bild oder ImageBitmap); null löscht es */
        function setTafelFrame(source) {
            const ctx = tafelCanvas.getContext('2d');
            ctx.clearRect(0, 0, STAGE_W, STAGE_H);
            if (source) ctx.drawImage(source, 0, 0, STAGE_W, STAGE_H);
        }

        // ---------- Bauchbinde ----------

        function renderLowerThird(lt) {
            if (!lt) {
                slots.lowerthird.hide();
                return;
            }
            const festive = isFestive('lowerThird');
            slots.lowerthird.show(`${lt.id}|${festive ? 'fx' : 'std'}`, () => {
                const node = el('div', 'gfx-lt');
                if (festive) {
                    attachGroup(node, 'lowerThird', 1);
                    return node;
                }
                const box = el('div', 'gfx-lt-box');
                const logo = el('img', 'gfx-lt-logo');
                logo.alt = '';
                const text = el('div', 'gfx-lt-text');
                text.append(el('div', 'gfx-lt-line1'), el('div', 'gfx-lt-line2'));
                box.append(logo, text);
                node.appendChild(box);
                return node;
            }, (node) => {
                const d = styleNode(node, 'lowerThird');
                setClasses(node, `gfx-lt gfx-lt--${d.style || 'bar'} gfx-pos-${lt.position || 'left'}`);
                node.style.setProperty('--gfx-lt-bottom', `${num(lt.bottom, 12)}%`);
                if (festive) {
                    const group = node.querySelector('.fx-group');
                    // Symbol: das des Eintrags, sonst das Logo aus dem Design
                    const icon = lt.icon || (d.logo ? { file: d.logo } : null);
                    Festive.updateGroup(group, {
                        line1: lt.line1, line2: lt.line2, iconSrc: updateGroupIcon(group, icon),
                        look: festiveLook(), textureUrl: festiveTexture(), typewriter: true,
                        mirror: festiveMirror(lt.position === 'right')
                    });
                    return;
                }
                const line1 = node.querySelector('.gfx-lt-line1');
                const line2 = node.querySelector('.gfx-lt-line2');
                setText(line1, lt.line1);
                setText(line2, lt.line2);
                line2.hidden = !lt.line2;
                const logoFile = (lt.icon && lt.icon.file) || d.logo;
                setLogo(node.querySelector('.gfx-lt-logo'), logoFile);
            });
        }

        /** Text mit *Hervorhebungen* setzen */
        function setText(node, text) {
            const value = text || '';
            if (node.dataset.text === value) return;
            node.dataset.text = value;
            if (Festive) Festive.fillParts(node, value);
            else node.textContent = value;
        }

        // ---------- Nachricht ----------

        function renderMessage(msg) {
            if (!msg) {
                slots.message.hide();
                return;
            }
            const festive = isFestive('message');
            slots.message.show(`${msg.id}|${festive ? 'fx' : 'std'}`, () => {
                const node = el('div', 'gfx-msg');
                const box = el('div', 'gfx-msg-box');
                const logo = el('img', 'gfx-msg-logo');
                logo.alt = '';
                const text = el('div', 'gfx-msg-text');
                if (festive) text.append(Festive.darkSurface('', 5), el('div', 'fx-msg-body'));
                box.append(logo, el('div', 'gfx-msg-title'), text);
                node.appendChild(box);
                if (festive) node._fxOut = () => { animateOut(node); return animMs(); };
                return node;
            }, (node) => {
                const d = styleNode(node, 'message');
                setClasses(node, `gfx-msg gfx-msg--${msg.position || 'center'} gfx-msg-style-${d.style || 'bar'}`);
                setLogo(node.querySelector('.gfx-msg-logo'), d.logo);
                node.style.setProperty('--gfx-msg-size', String(num(msg.size, 100) / 100));
                node.style.setProperty('--gfx-msg-width', `${num(msg.width, 70)}%`);
                const title = node.querySelector('.gfx-msg-title');
                setText(title, msg.title);
                title.hidden = !msg.title;
                if (festive) {
                    Festive.applyLook(node, festiveLook(), festiveTexture());
                    node.classList.toggle('fx-mirror', festiveMirror(false));
                    setText(node.querySelector('.fx-msg-body'), msg.text);
                    Festive.updateSurface(node.querySelector('.gfx-msg-text > .fx-dark'), festiveLook());
                } else {
                    setText(node.querySelector('.gfx-msg-text'), msg.text);
                }
            });
        }

        // ---------- Bild ----------

        function renderImage(image) {
            if (!image || !image.file) {
                slots.image.hide();
                return;
            }
            slots.image.show(`${image.id}|${image.file}`, () => {
                const img = el('img', 'gfx-image');
                img.alt = '';
                img.src = assetUrl(image.file);
                return img;
            }, (img) => {
                const full = image.mode !== 'window';
                const d = styleNode(img, 'image');
                setClasses(img, full ? 'gfx-image gfx-fullimage' : `gfx-image gfx-window-image gfx-img-style-${d.style || 'plain'}`);
                img.style.objectFit = image.fit === 'contain' ? 'contain' : 'cover';
                if (full) {
                    img.style.left = img.style.top = img.style.width = '';
                } else {
                    img.style.width = `${num(image.width, 40)}%`;
                    img.style.left = `${num(image.x, 50)}%`;
                    img.style.top = `${num(image.y, 50)}%`;
                }
            });
        }

        // ---------- Logos ----------

        function renderLogos(logos) {
            const wanted = new Map((logos || []).filter(l => l.file).map(l => [String(l.id), l]));
            logoNodes.forEach((node, id) => {
                if (!wanted.has(id)) {
                    animateOut(node);
                    logoNodes.delete(id);
                }
            });
            wanted.forEach((logo, id) => {
                let node = logoNodes.get(id);
                const isNew = !node;
                if (isNew) {
                    node = el('img', 'gfx-logo');
                    node.alt = '';
                    layers.logo.appendChild(node);
                    logoNodes.set(id, node);
                }
                if (node.dataset.file !== logo.file) {
                    node.dataset.file = logo.file;
                    node.src = assetUrl(logo.file);
                }
                const pos = logo.position || 'tr';
                node.className = `gfx-logo gfx-corner-${pos} gfx-anim${isNew ? '' : ' gfx-in'}`;
                node.dataset.anim = (state.theme && state.theme.animType) || 'slide';
                node.style.width = `${num(logo.size, 12)}%`;
                node.style.setProperty('--gfx-logo-opacity', String(num(logo.opacity, 100) / 100));
                if (isNew) animateIn(node);
            });
        }

        // ---------- Timer ----------

        function updateTimerText() {
            const node = slots.timer.node;
            if (!node || !state || !state.timer || !Timer) return;
            const t = state.timer;
            const value = Timer.formatTimer(t, Date.now() + clockOffset);
            const showEnd = value.finished && t.endText && t.mode !== 'countup' && t.mode !== 'clock';
            const target = node.querySelector('.fx-line2') || node.querySelector('.gfx-timer-value');
            const shown = showEnd ? t.endText : value.text;
            if (target.textContent !== shown) target.textContent = shown;
            node.classList.toggle('gfx-timer--warn', value.warn);
            node.classList.toggle('gfx-timer--done', value.finished && t.mode !== 'countup' && t.mode !== 'clock');
            node.classList.toggle('gfx-timer--endtext', !!showEnd);
        }

        function renderTimer(t) {
            if (!t) {
                slots.timer.hide();
                clearInterval(timerInterval);
                timerInterval = null;
                return;
            }
            const festive = isFestive('timer');
            slots.timer.show(`timer|${festive ? 'fx' : 'std'}`, () => {
                const node = el('div', 'gfx-timer');
                const box = el('div', 'gfx-timer-box');
                box.append(el('div', 'gfx-timer-label'), el('div', 'gfx-timer-value'));
                node.appendChild(box);
                if (festive) attachGroup(node, 'timer', 3);
                return node;
            }, (node) => {
                const d = styleNode(node, 'timer');
                setClasses(node, `gfx-timer gfx-corner-${t.position || 'c'} gfx-timer-style-${d.style || t.style || 'box'}`);
                node.style.setProperty('--gfx-timer-size', String(num(t.size, 100) / 100));
                const label = node.querySelector('.gfx-timer-label');
                label.textContent = t.label || '';
                label.hidden = !t.label;
                if (festive) {
                    const group = node.querySelector('.fx-group');
                    const icon = d.logo ? { file: d.logo } : { builtin: 'clock' };
                    const l2 = group.querySelector('.fx-line2');
                    Festive.updateGroup(group, {
                        line1: t.label, line2: l2.textContent || ' ', iconSrc: updateGroupIcon(group, icon),
                        look: festiveLook(), textureUrl: festiveTexture(), typewriter: false,
                        mirror: festiveMirror(['tr', 'r', 'br'].includes(t.position))
                    });
                }
            });
            updateTimerText();
            if (!timerInterval) timerInterval = setInterval(updateTimerText, TIMER_TICK_MS);
        }

        // ---------- Ticker ----------

        function measureTicker() {
            const node = slots.ticker.node;
            if (!node || !state || !state.ticker || state.ticker.mode === 'flip') return;
            const track = node.querySelector('.gfx-ticker-track');
            const move = node.querySelector('.gfx-ticker-move');
            const copies = move.querySelectorAll('.gfx-ticker-copy');
            const trackW = track.offsetWidth;
            if (!trackW) return;   // unsichtbar (z.B. Vorschau ausgeblendet) – später erneut
            copies.forEach(c => { c.style.minWidth = `${trackW}px`; });
            const copyW = copies[0].offsetWidth;
            const speed = Math.max(10, num(state.ticker.speed, 120));
            move.style.animationDuration = `${copyW / speed}s`;
        }

        function stopFlip() {
            clearInterval(flipInterval);
            flipInterval = null;
        }

        function renderTicker(tk) {
            if (!tk || !tk.items || tk.items.length === 0) {
                slots.ticker.hide();
                stopFlip();
                tickerSignature = '';
                return;
            }
            const festive = isFestive('ticker');
            const node = slots.ticker.show(`ticker|${festive ? 'fx' : 'std'}`, () => {
                const n = el('div', 'gfx-ticker');
                if (festive) n.appendChild(Festive.darkSurface('fx-ticker-bg', 7));
                const label = el('div', 'gfx-ticker-label');
                const logo = el('img', 'gfx-ticker-logo');
                logo.alt = '';
                label.append(logo, el('span', 'gfx-ticker-label-text'));
                const track = el('div', 'gfx-ticker-track');
                n.append(label, track);
                return n;
            }, (n) => {
                const d = styleNode(n, 'ticker');
                setClasses(n, `gfx-ticker gfx-ticker--${tk.position === 'top' ? 'top' : 'bottom'} gfx-ticker-style-${d.style || 'bar'}`);
                const label = n.querySelector('.gfx-ticker-label');
                const labelText = label.querySelector('.gfx-ticker-label-text');
                labelText.textContent = tk.label || '';
                labelText.hidden = !tk.label;
                setLogo(label.querySelector('.gfx-ticker-logo'), d.logo);
                label.hidden = !tk.label && !d.logo;
                if (festive) {
                    Festive.applyLook(n, festiveLook(), festiveTexture());
                    Festive.updateSurface(n.querySelector('.fx-ticker-bg'), festiveLook());
                    n.classList.toggle('fx-mirror', festiveMirror(false));
                }
            });

            // Stil und Schrift ändern die Breite -> dann ebenfalls neu aufbauen und vermessen
            const signature = (festive ? 'fx|' : '') + JSON.stringify([tk.items, tk.mode, tk.separator, tk.speed, tk.flipSeconds, design('ticker'), festive && festiveLook()]);
            if (signature === tickerSignature) return;
            tickerSignature = signature;
            const track = node.querySelector('.gfx-ticker-track');
            stopFlip();

            if (tk.mode === 'flip') {
                const item = el('div', 'gfx-ticker-flip');
                track.replaceChildren(item);
                let index = 0;
                const showItem = () => {
                    item.classList.remove('gfx-flip-in');
                    void item.offsetWidth;
                    item.textContent = tk.items[index % tk.items.length];
                    item.classList.add('gfx-flip-in');
                    index++;
                };
                showItem();
                if (tk.items.length > 1) flipInterval = setInterval(showItem, Math.max(2, num(tk.flipSeconds, 6)) * 1000);
                return;
            }

            const separator = tk.separator === undefined ? '   •   ' : tk.separator;
            const move = el('div', 'gfx-ticker-move');
            for (let i = 0; i < 2; i++) {
                const copy = el('div', 'gfx-ticker-copy');
                tk.items.forEach(text => {
                    copy.append(el('span', 'gfx-ticker-item', text), el('span', 'gfx-ticker-sep', separator));
                });
                move.appendChild(copy);
            }
            track.replaceChildren(move);
            measureTicker();
        }

        // ---------- Gesamtzustand ----------

        /** Was dieser Modus zeigt: Key-Ausgaben nie die Tafel, das Tafel-Fenster nur ausgewählte Einblendungen */
        function viewFor(full) {
            if (mode !== 'tafel') return { ...full, tafel: { live: false } };
            const o = full.tafelOverlays || {};
            return {
                ...full,
                background: { mode: 'transparent', image: null },
                tafel: { live: true },
                lowerThird: o.lowerThird ? full.lowerThird : null,
                ticker: o.ticker ? full.ticker : null,
                timer: o.timer ? full.timer : null,
                logos: o.logos ? full.logos : [],
                message: o.message ? full.message : null,
                image: o.image ? full.image : null
            };
        }

        function apply(full) {
            if (!full) return;
            if (Number.isFinite(full.serverNow)) clockOffset = full.serverNow - Date.now();
            const next = viewFor(full);
            state = next;
            applyTheme(next.theme);
            ensureFonts(next.fonts);
            renderBackground(next.background);
            renderTafel(next.tafel);
            renderImage(next.image);
            renderLowerThird(next.lowerThird);
            renderMessage(next.message);
            renderTimer(next.timer);
            renderTicker(next.ticker);
            renderLogos(next.logos);
        }

        function destroy() {
            clearInterval(timerInterval);
            if (Festive) Festive.destroySurfaces(root);
            stopFlip();
            if (resizeObserver) resizeObserver.disconnect();
            root.replaceChildren();
        }

        fit();
        return { apply, setTafelFrame, fit, destroy, stage, mode };
    }

    return { createGraphicsRenderer, hexToRgba, cssFontFamily, STAGE_W, STAGE_H, KEY_COLORS };
});
