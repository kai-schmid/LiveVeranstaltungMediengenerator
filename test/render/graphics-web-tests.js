// Browser-Tests der Grafik-Ausgabe: echter Webserver, die Seite läuft in einem unsichtbaren Electron-Fenster
// wie in OBS/vMix (ohne Node). Geprüft werden Ebenen, Timer, Ticker, Key-Modus und das Liedtafel-Bild.
const { BrowserWindow } = require('electron');
const assert = require('assert/strict');
const { PNG } = require('pngjs');
const { GraphicsHub } = require('../../src/main/graphics/graphics-hub');
const { createGraphicsServer } = require('../../src/main/graphics/graphics-server');

const wait = ms => new Promise(r => setTimeout(r, ms));

async function waitFor(win, expression, timeout = 5000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
        if (await win.webContents.executeJavaScript(`Boolean(${expression})`)) return;
        await wait(50);
    }
    throw new Error(`Zeitüberschreitung beim Warten auf: ${expression}`);
}

const js = (win, expression) => win.webContents.executeJavaScript(expression);

/** Einfarbiges PNG (klein – wird von der Ausgabe auf 1920x1080 gestreckt) */
function solidPng(r, g, b) {
    const png = new PNG({ width: 16, height: 9 });
    for (let i = 0; i < png.data.length; i += 4) {
        png.data[i] = r;
        png.data[i + 1] = g;
        png.data[i + 2] = b;
        png.data[i + 3] = 255;
    }
    return PNG.sync.write(png);
}

function baseState(overrides = {}) {
    return {
        theme: { font: 'Arial', font2: 'Arial', fontWeight: 700, accent: '#0288d1', box: '#000000', boxOpacity: 0.8, text: '#ffffff', text2: '#dddddd', radius: 6, scale: 1, margin: 5, animMs: 0, animType: 'fade', shadow: true, overlays: {} },
        background: { mode: 'transparent', color: '#000000', image: null, imageFit: 'cover' },
        tafelOverlays: { lowerThird: false, ticker: false, timer: false, logos: false, message: false, image: false },
        lowerThird: null,
        ticker: null,
        timer: null,
        message: null,
        image: null,
        logos: [],
        fonts: [],
        ...overrides
    };
}

async function runGraphicsWebTests(log) {
    const hub = new GraphicsHub();
    const server = createGraphicsServer({ hub, resolveAsset: () => null });
    const port = await server.listen(0, '127.0.0.1');
    const base = `http://127.0.0.1:${port}/`;
    const win = new BrowserWindow({ show: false, width: 960, height: 540, webPreferences: { contextIsolation: true, nodeIntegration: false } });
    const keyWin = new BrowserWindow({ show: false, width: 960, height: 540, webPreferences: { contextIsolation: true, nodeIntegration: false } });
    const tafelWin = new BrowserWindow({ show: false, width: 960, height: 540, webPreferences: { contextIsolation: true, nodeIntegration: false } });

    const tests = [
        ['Bauchbinde wird mit beiden Zeilen ein- und wieder ausgeblendet', async () => {
            hub.setState(baseState());
            await win.loadURL(base);
            await waitFor(win, `document.querySelector('.gfx-stage')`);
            hub.setState(baseState({ lowerThird: { id: 'a', line1: 'Max Mustermann', line2: 'Pfarrer', position: 'right', bottom: 12 } }));
            await waitFor(win, `document.querySelector('.gfx-lt.gfx-in')`);
            assert.equal(await js(win, `document.querySelector('.gfx-lt-line1').textContent`), 'Max Mustermann');
            assert.equal(await js(win, `document.querySelector('.gfx-lt-line2').textContent`), 'Pfarrer');
            assert.equal(await js(win, `document.querySelector('.gfx-lt').classList.contains('gfx-pos-right')`), true);

            hub.setState(baseState());
            await waitFor(win, `!document.querySelector('.gfx-lt')`);
        }],
        ['Text einer eingeblendeten Bauchbinde ändert sich ohne neues Einblenden', async () => {
            hub.setState(baseState({ lowerThird: { id: 'a', line1: 'Alt', line2: '', position: 'left', bottom: 12 } }));
            await waitFor(win, `document.querySelector('.gfx-lt.gfx-in')`);
            await js(win, `window.__ltNode = document.querySelector('.gfx-lt'); true`);
            hub.setState(baseState({ lowerThird: { id: 'a', line1: 'Neu', line2: '', position: 'left', bottom: 12 } }));
            await waitFor(win, `document.querySelector('.gfx-lt-line1').textContent === 'Neu'`);
            assert.equal(await js(win, `document.querySelector('.gfx-lt') === window.__ltNode`), true);
            assert.equal(await js(win, `document.querySelector('.gfx-lt-line2').hidden`), true, 'leere Zeile 2 ist ausgeblendet');
        }],
        ['Timer rechnet mit der Uhr der App (auch bei abweichender Uhr des Anzeigegeräts)', async () => {
            // App-Uhr läuft 10 Minuten vor: startedAt und serverNow stammen beide von dort
            const appNow = Date.now() + 10 * 60 * 1000;
            hub.stampedState = () => ({ ...hub.state, serverNow: appNow });
            hub.setState(baseState({
                timer: { mode: 'countdown', durationMs: 120000, running: true, startedAt: appNow - 30000, accumulatedMs: 0, label: 'Beginn', endText: '', warnSeconds: 0, position: 'c', size: 100, style: 'box' }
            }));
            await waitFor(win, `document.querySelector('.gfx-timer-value')?.textContent === '1:30'`);
            assert.equal(await js(win, `document.querySelector('.gfx-timer-label').textContent`), 'Beginn');
            delete hub.stampedState;
        }],
        ['Timer zeigt bei 0 den Endtext', async () => {
            hub.setState(baseState({
                timer: { mode: 'countdown', durationMs: 1000, running: true, startedAt: Date.now() - 5000, accumulatedMs: 0, label: '', endText: 'Es geht los!', warnSeconds: 0, position: 'c', size: 100, style: 'box' }
            }));
            await waitFor(win, `document.querySelector('.gfx-timer-value')?.textContent === 'Es geht los!'`);
        }],
        ['Ticker läuft als Laufschrift mit allen Meldungen', async () => {
            hub.setState(baseState({ ticker: { items: ['Eins', 'Zwei'], label: 'Aktuell', mode: 'scroll', speed: 100, flipSeconds: 6, position: 'bottom', separator: ' • ' } }));
            await waitFor(win, `document.querySelector('.gfx-ticker-move')`);
            const texts = await js(win, `[...document.querySelectorAll('.gfx-ticker-copy')].map(c => [...c.querySelectorAll('.gfx-ticker-item')].map(i => i.textContent).join('|'))`);
            assert.deepEqual(texts, ['Eins|Zwei', 'Eins|Zwei'], 'zwei Kopien für nahtloses Laufen');
            const duration = await js(win, `parseFloat(document.querySelector('.gfx-ticker-move').style.animationDuration)`);
            assert.ok(duration > 1, `Laufzeit ${duration}s`);
            assert.equal(await js(win, `document.querySelector('.gfx-ticker-label').textContent`), 'Aktuell');
        }],
        ['Ticker im Wechsel-Modus zeigt eine Meldung nach der anderen', async () => {
            hub.setState(baseState({ ticker: { items: ['Erste', 'Zweite'], label: '', mode: 'flip', speed: 100, flipSeconds: 2, position: 'top', separator: ' • ' } }));
            await waitFor(win, `document.querySelector('.gfx-ticker-flip')?.textContent === 'Erste'`);
            assert.equal(await js(win, `document.querySelector('.gfx-ticker').classList.contains('gfx-ticker--top')`), true);
            assert.equal(await js(win, `document.querySelector('.gfx-ticker-label').hidden`), true);
        }],
        ['Logos, Nachricht und Chroma-Hintergrund', async () => {
            hub.setState(baseState({
                background: { mode: 'green', color: '#000000', image: null, imageFit: 'cover' },
                logos: [{ id: 'l1', file: 'abcdefabcdefabcd.png', position: 'br', size: 10, opacity: 50 }],
                message: { id: 'm', title: 'Kollekte', text: 'Zeile 1\nZeile 2', position: 'top', size: 100, width: 60 }
            }));
            await waitFor(win, `document.querySelector('.gfx-logo.gfx-corner-br')`);
            assert.match(await js(win, `document.querySelector('.gfx-logo').src`), /assets\/abcdefabcdefabcd\.png$/);
            assert.equal(await js(win, `document.querySelector('.gfx-msg-title').textContent`), 'Kollekte');
            assert.equal(await js(win, `getComputedStyle(document.querySelector('.gfx-layer-bg')).backgroundColor`), 'rgb(0, 249, 0)');

            hub.setState(baseState());
            await waitFor(win, `!document.querySelector('.gfx-logo') && !document.querySelector('.gfx-msg')`);
            assert.equal(await js(win, `getComputedStyle(document.querySelector('.gfx-layer-bg')).backgroundColor`), 'rgba(0, 0, 0, 0)');
        }],
        ['Key-/Fill-Ausgabe zeigt nie die Liedtafel', async () => {
            hub.setTafelFrame(solidPng(255, 0, 0));
            hub.setState(baseState({ tafelOverlays: { lowerThird: true, ticker: true, timer: true, logos: true, message: true, image: true } }));
            await wait(300);
            assert.equal(await js(win, `document.querySelector('.gfx-tafel-wrap').classList.contains('gfx-in')`), false);
        }],
        ['Liedtafel (mode=tafel): Bild kommt über den Webserver an, Einblendungen nur wie ausgewählt', async () => {
            const lt = { id: 't', line1: 'Auch auf der Tafel', line2: '', position: 'left', bottom: 12 };
            const ticker = { items: ['Nur Key'], label: '', mode: 'scroll', speed: 100, flipSeconds: 6, position: 'bottom', separator: ' • ' };
            hub.setTafelFrame(solidPng(255, 0, 0));
            hub.setState(baseState({
                background: { mode: 'green', color: '#000000', image: null, imageFit: 'cover' },
                lowerThird: lt,
                ticker,
                tafelOverlays: { lowerThird: true, ticker: false, timer: false, logos: false, message: false, image: false }
            }));
            await tafelWin.loadURL(`${base}?mode=tafel`);
            await waitFor(tafelWin, `document.querySelector('.gfx-tafel-wrap.gfx-in')`);
            await waitFor(tafelWin, `document.querySelector('.gfx-tafel').getContext('2d').getImageData(960, 540, 1, 1).data[0] === 255`);
            const pixel = await js(tafelWin, `[...document.querySelector('.gfx-tafel').getContext('2d').getImageData(960, 540, 1, 1).data]`);
            assert.deepEqual(pixel, [255, 0, 0, 255]);
            await waitFor(tafelWin, `document.querySelector('.gfx-lt-line1')?.textContent === 'Auch auf der Tafel'`);
            assert.equal(await js(tafelWin, `!!document.querySelector('.gfx-ticker')`), false, 'Ticker ist nur für den Key gewählt');
            assert.equal(await js(tafelWin, `getComputedStyle(document.querySelector('.gfx-layer-bg')).backgroundColor`), 'rgba(0, 0, 0, 0)', 'Chroma-Farbe nicht auf der Tafel');
            // Die Key-Ausgabe zeigt gleichzeitig beides
            await waitFor(win, `document.querySelector('.gfx-ticker') && document.querySelector('.gfx-lt')`);

            hub.setState(baseState({ lowerThird: lt, tafelOverlays: { lowerThird: false, ticker: false, timer: false, logos: false, message: false, image: false } }));
            await waitFor(tafelWin, `!document.querySelector('.gfx-lt')`);
            assert.equal(await js(tafelWin, `document.querySelector('.gfx-tafel-wrap').classList.contains('gfx-in')`), true, 'Tafel bleibt stehen');
        }],
        ['Design je Einblendungsart: Stil, Animation, eigene Farben und Logos', async () => {
            const overlays = {
                lowerThird: { style: 'split', anim: 'wipe', logo: null, custom: null },
                ticker: { style: 'float', anim: '', logo: 'abcdefabcdefabcd.png', custom: { accent: '#ff0000', box: '#00ff00', boxOpacity: 1, text: '#0000ff', text2: '#0000ff', font: 'Georgia' } },
                timer: { style: 'line', anim: 'none', logo: null, custom: null },
                message: { style: 'split', anim: 'slide', logo: 'abcdefabcdefabcd.png', custom: null },
                image: { style: 'frame', anim: '', logo: null, custom: null }
            };
            hub.setState(baseState({
                theme: { ...baseState().theme, accent: '#0288d1', overlays },
                lowerThird: { id: 'd', line1: 'Stil', line2: '', position: 'left', bottom: 12 },
                ticker: { items: ['Eins'], label: '', mode: 'scroll', speed: 100, flipSeconds: 6, position: 'bottom', separator: ' • ' },
                timer: { mode: 'countdown', durationMs: 60000, running: false, startedAt: 0, accumulatedMs: 0, label: '', endText: '', warnSeconds: 0, position: 'c', size: 100 },
                message: { id: 'm2', title: 'Titel', text: 'Text', position: 'center', size: 100, width: 60 },
                image: { id: 'i', file: 'abcdefabcdefabcd.png', mode: 'window', fit: 'contain', x: 50, y: 50, width: 30 }
            }));
            await waitFor(win, `document.querySelector('.gfx-ticker.gfx-in') && document.querySelector('.gfx-msg.gfx-in') && document.querySelectorAll('.gfx-lt').length === 1`);
            const q = (sel, expr) => js(win, `(() => { const n = document.querySelector('${sel}'); return ${expr}; })()`);
            assert.equal(await q('.gfx-lt', `n.classList.contains('gfx-lt--split') + '|' + n.dataset.anim`), 'true|wipe');
            assert.equal(await q('.gfx-ticker', `n.classList.contains('gfx-ticker-style-float') + '|' + n.dataset.anim`), 'true|fade', 'ohne eigene Animation gilt die allgemeine');
            assert.equal(await q('.gfx-timer', `n.classList.contains('gfx-timer-style-line') + '|' + n.dataset.anim`), 'true|none');
            assert.equal(await q('.gfx-msg', `n.classList.contains('gfx-msg-style-split') + '|' + n.dataset.anim`), 'true|slide');
            assert.equal(await q('.gfx-image', `n.classList.contains('gfx-img-style-frame')`), true);
            // Eigene Farben gelten nur für den Ticker
            assert.equal(await q('.gfx-ticker', `getComputedStyle(n).backgroundColor`), 'rgb(0, 255, 0)');
            assert.equal(await q('.gfx-ticker-item', `getComputedStyle(n).color`), 'rgb(0, 0, 255)');
            assert.match(await q('.gfx-ticker-item', `getComputedStyle(n).fontFamily`), /Georgia/);
            assert.equal(await q('.gfx-msg-title', `getComputedStyle(n).backgroundColor`), 'rgb(2, 136, 209)', 'Nachricht nutzt weiter die allgemeine Akzentfarbe');
            assert.equal(await q('.gfx-lt-line1', `getComputedStyle(n).color`), 'rgb(255, 255, 255)');
            // Logos im Ticker-Feld und über der Nachricht
            assert.equal(await q('.gfx-ticker-label', `!n.hidden && !n.querySelector('.gfx-ticker-logo').hidden`), true);
            assert.equal(await q('.gfx-msg-logo', `!n.hidden && /abcdefabcdefabcd/.test(n.src)`), true);
            assert.equal(await q('.gfx-lt-logo', `n.hidden`), true);

            hub.setState(baseState());
            await waitFor(win, `!document.querySelector('.gfx-ticker') && !document.querySelector('.gfx-msg') && !document.querySelector('.gfx-image')`);
        }],
        ['Festlicher Stil: Sechseck, Schreibmaschine, Hervorhebung, Symbol und Ausblenden', async () => {
            const festive = { dark: '#00032a', dark2: '#14214a', light: '#f5f6f8', lightOpacity: 0.7, text1: '#02042d', text2: '#ffffff', highlight: '#eba465', particles: 'stars', particleColor: '#ffffff', uppercase: true, glow: true };
            const theme = { ...baseState().theme, animType: 'slide', overlays: { lowerThird: { style: 'festive', anim: '', logo: null, custom: null }, timer: { style: 'festive', anim: '', logo: null, custom: null } }, festive };
            const lt = { id: 'fx', line1: 'Sing-Team', line2: 'O du fröhliche - *EG 44*', position: 'left', bottom: 4, icon: { builtin: 'note' } };
            hub.setState(baseState({ theme, lowerThird: lt }));
            await waitFor(win, `document.querySelector('.gfx-lt--festive .fx-hex')`);
            const q = (expr) => js(win, `(() => { const n = document.querySelector('.gfx-lt--festive'); return ${expr}; })()`);
            assert.equal(await q(`n.querySelectorAll('.fx-line2 .fx-ch').length`), 'O du fröhliche - EG 44'.length, 'ein Zeichen je Buchstabe');
            assert.equal(await q(`[...n.querySelectorAll('.fx-line2 .fx-hl')].map(c => c.textContent).join('')`), 'EG 44');
            assert.equal(await q(`n.querySelector('.fx-line1').textContent`), 'Sing-Team');
            assert.match(await q(`n.querySelector('.fx-icon').src`), /^data:image\/svg\+xml/);
            assert.equal(await q(`getComputedStyle(n.querySelector('.fx-line2')).textTransform`), 'uppercase');
            // Zeile 2 ist nach dem Einblenden (~1,5 s) vollständig sichtbar
            await waitFor(win, `[...document.querySelectorAll('.gfx-lt--festive .fx-ch')].every(c => getComputedStyle(c).opacity === '1')`, 4000);
            // Timer im festlichen Stil: Zeit steht in Zeile 2, Uhr-Symbol im Sechseck
            hub.setState(baseState({ theme, lowerThird: lt, timer: { mode: 'countdown', durationMs: 90000, running: false, startedAt: 0, accumulatedMs: 0, label: 'Beginn', endText: '', warnSeconds: 0, position: 'tr', size: 100 } }));
            await waitFor(win, `document.querySelector('.gfx-timer-style-festive .fx-line2')?.textContent === '1:30'`);
            // Automatisch gespiegelt: Timer oben rechts ja, Bauchbinde links nein
            assert.equal(await js(win, `document.querySelector('.gfx-timer .fx-group').classList.contains('fx-mirror')`), true);
            assert.equal(await q(`n.querySelector('.fx-group').classList.contains('fx-mirror')`), false);
            // Ausblenden: eigene Animation, danach ist alles entfernt
            hub.setState(baseState({ theme }));
            await wait(300);
            assert.equal(await js(win, `!!document.querySelector('.gfx-lt--festive')`), true, 'bleibt während der Ausblend-Animation stehen');
            await waitFor(win, `!document.querySelector('.gfx-lt--festive') && !document.querySelector('.gfx-timer')`, 3000);
        }],
        ['Festlicher Stil gespiegelt: Sechseck rechts, abschaltbar', async () => {
            const festive = { dark: '#00032a', dark2: '#14214a', light: '#f5f6f8', lightOpacity: 0.7, text1: '#02042d', text2: '#ffffff', highlight: '#eba465', particles: 'none', uppercase: true, glow: true, mirror: 'auto' };
            const theme = { ...baseState().theme, overlays: { lowerThird: { style: 'festive', anim: '', logo: null, custom: null } }, festive };
            const lt = { id: 'fxm', line1: 'Predigt', line2: 'Pastor Muster', position: 'right', bottom: 4, icon: { builtin: 'bible' } };
            hub.setState(baseState({ theme, lowerThird: lt }));
            await waitFor(win, `document.querySelector('.gfx-lt--festive .fx-group.fx-mirror')`);
            await wait(1600);
            const geo = await js(win, `(() => {
                const g = document.querySelector('.gfx-lt--festive .fx-group');
                const hex = g.querySelector('.fx-hex').getBoundingClientRect();
                const bar = g.querySelector('.fx-bar2').getBoundingClientRect();
                return { hexLeft: hex.left, barRight: bar.right, barLeft: bar.left };
            })()`);
            assert.ok(geo.hexLeft > geo.barLeft, 'Sechseck rechts vom Balkenanfang');
            assert.ok(geo.barRight > geo.hexLeft, 'Balken laufen unter dem Sechseck aus');
            // "Nie": auch rechts nicht gespiegelt
            hub.setState(baseState({ theme: { ...theme, festive: { ...festive, mirror: 'off' } }, lowerThird: lt }));
            await waitFor(win, `!document.querySelector('.gfx-lt--festive .fx-group').classList.contains('fx-mirror')`);
            hub.setState(baseState({ theme }));
            await waitFor(win, `!document.querySelector('.gfx-lt--festive')`, 3000);
        }],
        ['Key-Ausgabe: Grafik weiß auf schwarz, Hintergrundfarbe entfällt', async () => {
            hub.setState(baseState({
                background: { mode: 'green', color: '#000000', image: null, imageFit: 'cover' },
                lowerThird: { id: 'k', line1: 'Key', line2: '', position: 'left', bottom: 12 }
            }));
            await keyWin.loadURL(`${base}?mode=key`);
            await waitFor(keyWin, `document.querySelector('.gfx-lt.gfx-in')`);
            assert.equal(await js(keyWin, `document.querySelector('.gfx-root').classList.contains('gfx-key')`), true);
            assert.match(await js(keyWin, `getComputedStyle(document.querySelector('.gfx-stage')).filter`), /brightness\(0\) invert\(1\)/);
            assert.equal(await js(keyWin, `getComputedStyle(document.querySelector('.gfx-layer-bg')).display`), 'none');
            assert.equal(await js(keyWin, `getComputedStyle(document.querySelector('.gfx-root')).backgroundColor`), 'rgb(0, 0, 0)');
        }]
    ];

    let passed = 0;
    let failed = 0;
    try {
        for (const [name, fn] of tests) {
            const start = Date.now();
            try {
                await fn();
                passed++;
                log(`✔ Grafik-Ausgabe: ${name} (${Date.now() - start} ms)`);
            } catch (err) {
                failed++;
                log(`✖ Grafik-Ausgabe: ${name}\n    ${String(err.stack || err).split('\n').slice(0, 4).join('\n    ')}`);
            }
        }
    } finally {
        win.destroy();
        keyWin.destroy();
        tafelWin.destroy();
        await server.close();
    }
    return { passed, failed };
}

module.exports = { runGraphicsWebTests };
