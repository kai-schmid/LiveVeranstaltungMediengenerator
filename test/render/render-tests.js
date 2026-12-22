// Render-Tests: zeichnen die Tafel auf ein echtes Canvas und prüfen einzelne Pixel.
// Läuft im unsichtbaren Electron-Fenster (siehe runner.js).
const { ipcRenderer } = require('electron');
const assert = require('assert/strict');
const { renderTafel, boardRect, songRows, BASE_WIDTH } = require('../../src/renderer/js/render/tafel');
const { withHorizontalGrain } = require('../../src/renderer/js/render/grain-direction');

// ---------- Mini-Testrahmen ----------

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const log = line => ipcRenderer.send('render-tests-log', line);

async function runAll() {
    let passed = 0;
    let failed = 0;
    for (const t of tests) {
        const start = performance.now();
        try {
            await t.fn();
            passed++;
            log(`✔ ${t.name} (${Math.round(performance.now() - start)} ms)`);
        } catch (err) {
            failed++;
            log(`✖ ${t.name}\n    ${String(err.stack || err).split('\n').slice(0, 4).join('\n    ')}`);
        }
    }
    ipcRenderer.send('render-tests-done', { passed, failed });
}

// ---------- Hilfen ----------

function layer(overrides = {}) {
    return { mode: 'tile', scale: 0.5, brightness: 100, tintColor: '#000000', tintAlpha: 0, seamless: false, ...overrides };
}

function makeConfig({ board = {}, text = {}, master = {}, resolution = [1920, 1080], background = {} } = {}) {
    return {
        width: resolution[0],
        height: resolution[1],
        background: layer({ mode: 'cover', ...background }),
        texture: layer(),
        master: { brightness: 100, tintColor: '#000000', tintAlpha: 0, ...master },
        board: {
            style: 'spruce', opacity: 1, scale: 1, widthFactor: 1, heightFactor: 1, posX: 0.5, posY: 0.5,
            borderMode: 'style', customBorder: { outer: '#8b5a2b', inner: '#4a2e14' },
            frameTint: 0.5, topDivider: true,
            ...board
        },
        text: {
            strophenSize: 95, showPrefix: true, mode: 'plain', cardColor: '#f4f1e8',
            cardHeight: 0.65, cardGap: 11, customColors: null,
            ...text
        }
    };
}

const SONGS = [
    { nr: '104', color: '#1565C0', str: '1-3' },
    { nr: '241', color: 'transparent', str: '' }
];
const NO_IMAGES = { background: null, texture: null };

function render(cfg, songs = SONGS, images = NO_IMAGES) {
    const canvas = document.createElement('canvas');
    renderTafel(canvas, cfg, songs, images);
    return canvas;
}

function pixel(canvas, x, y) {
    const [r, g, b, a] = canvas.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data;
    return { r, g, b, a };
}

/** Durchschnittsfarbe eines Bereichs */
function average(canvas, x, y, w, h) {
    const d = canvas.getContext('2d').getImageData(Math.round(x), Math.round(y), Math.round(w), Math.round(h)).data;
    const sum = { r: 0, g: 0, b: 0, a: 0 };
    for (let i = 0; i < d.length; i += 4) {
        sum.r += d[i]; sum.g += d[i + 1]; sum.b += d[i + 2]; sum.a += d[i + 3];
    }
    const n = d.length / 4;
    return { r: sum.r / n, g: sum.g / n, b: sum.b / n, a: sum.a / n };
}

const brightness = c => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
const colorDistance = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) + Math.abs(a.a - b.a);

function solidCanvas(color, w = 64, h = 64) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    return c;
}

/** Streifenmuster: vertical = true -> Fasern laufen senkrecht */
function stripedCanvas(vertical, w = 200, h = 120) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const len = vertical ? w : h;
    for (let i = 0; i < len; i++) {
        const v = 150 + 60 * Math.sin(i * 0.6);
        ctx.fillStyle = `rgb(${v + 40}, ${v}, ${v - 50})`;
        if (vertical) ctx.fillRect(i, 0, 1, h); else ctx.fillRect(0, i, w, 1);
    }
    return c;
}

const rectFor = cfg => boardRect(cfg, (cfg.width / BASE_WIDTH) * cfg.board.scale);

// ---------- Tests: Grundaufbau ----------

test('Bildgröße folgt der gewählten Auflösung', () => {
    assert.equal(render(makeConfig()).width, 1920);
    const hd = render(makeConfig({ resolution: [1280, 720] }));
    assert.equal(hd.width, 1280);
    assert.equal(hd.height, 720);
});

test('Tafel liegt an der berechneten Position, außerhalb bleibt das Bild leer', () => {
    const cfg = makeConfig();
    const canvas = render(cfg);
    const r = rectFor(cfg);
    assert.equal(pixel(canvas, 5, 5).a, 0, 'Ecke ohne Hintergrund muss transparent sein');
    assert.equal(pixel(canvas, r.x + r.w / 2, r.y + r.h - 60).a, 255, 'Tafelfläche muss deckend sein');
});

test('Tafel-Deckkraft 0 % zeichnet keine Tafel', () => {
    const canvas = render(makeConfig({ board: { opacity: 0 } }), []);
    assert.equal(average(canvas, 0, 0, 1920, 1080).a, 0);
});

test('Hintergrundbild füllt das ganze Bild', () => {
    const canvas = render(makeConfig(), SONGS, { background: solidCanvas('#ff0000'), texture: null });
    const corner = pixel(canvas, 5, 5);
    assert.ok(corner.r > 240 && corner.g < 15 && corner.b < 15, `Ecke sollte rot sein, ist ${JSON.stringify(corner)}`);
});

test('Liednummern werden gezeichnet', () => {
    const cfg = makeConfig();
    const r = rectFor(cfg);
    const row = songRows(r, 1, 1)[0];
    const area = [r.x + 180, row.y + 20, 250, row.h - 40];
    const withText = average(render(cfg, [{ nr: '888', color: 'transparent', str: '' }]), ...area);
    const empty = average(render(cfg, []), ...area);
    assert.ok(colorDistance(withText, empty) > 20, 'Bereich der Nummer muss sich durch den Text ändern');
});

test('Liedtitel erscheint nur, wenn eingeschaltet, rechts neben den Strophen', () => {
    const songs = [{ nr: '104', color: 'transparent', str: '1', title: 'Lobe den Herren, den mächtigen König der Ehren' }];
    const off = makeConfig({ board: { style: 'dark' } });
    const on = makeConfig({ board: { style: 'dark' }, text: { showTitles: true, titleSize: 60 } });
    const r = rectFor(on);
    const rows = songRows(r, 1, 1);
    // Bereich rechts der Strophen in der ersten Zeile
    const area = [r.x + 900, rows[0].y + rows[0].h * 0.25, 500, rows[0].h * 0.5];
    const without = average(render(off, songs), ...area);
    const withTitle = average(render(on, songs), ...area);
    assert.ok(colorDistance(without, withTitle) > 10, 'Titel muss den Bereich verändern');
    // Rechts neben der Tafel bleibt alles frei (Titel wird gekürzt)
    assert.equal(pixel(render(on, songs), r.x + r.w + 5, rows[0].y + rows[0].h / 2).a, 0);
});

test('unbekannte Schrift fällt auf Arial zurück und bricht nichts', () => {
    const canvas = render(makeConfig({ text: { font: 'Gibt "es" nicht;' } }));
    assert.equal(canvas.width, 1920);
});

test('alle Tafel-Stile, Text-Darstellungen und Rand-Varianten zeichnen ohne Fehler', () => {
    const borderModes = ['style', 'custom', 'wood', 'texture'];
    const songs = [{ nr: 'EG 104', color: '#C62828', str: '1, 2-5' }, { nr: '7', color: 'transparent', str: '' }];
    let i = 0;
    for (const style of ['spruce', 'wood', 'dark']) {
        for (const mode of ['plain', 'cards', 'digitCards']) {
            // Rand-Varianten reihum verteilen: jede kommt bei mehreren Stilen vor, ohne 36 Bilder zu zeichnen
            const borderMode = borderModes[i++ % borderModes.length];
            const canvas = render(makeConfig({ resolution: [960, 540], board: { style, borderMode }, text: { mode } }), songs);
            assert.equal(pixel(canvas, 480, 400).a, 255, `${style}/${mode}/${borderMode}: Tafel fehlt`);
        }
    }
});

// ---------- Tests: Breite, Höhe, Seitenverhältnis ----------

test('schmale Tafel: Bereich neben der Tafel bleibt frei', () => {
    const cfg = makeConfig({ board: { widthFactor: 0.5 } });
    const canvas = render(cfg);
    const r = rectFor(cfg);
    assert.equal(r.w, 800);
    // Mit Abstand messen, damit der weiche Schlagschatten der Tafel nicht mitzählt
    assert.equal(pixel(canvas, r.x - 80, 540).a, 0, 'links neben der Tafel muss frei sein');
    assert.equal(pixel(canvas, r.x + r.w + 80, 540).a, 0, 'rechts neben der Tafel muss frei sein');
    assert.equal(pixel(canvas, r.x + r.w / 2, r.y + r.h - 60).a, 255);
});

test('niedrige Tafel: oberhalb und unterhalb bleibt frei', () => {
    const cfg = makeConfig({ board: { heightFactor: 0.5 } });
    const canvas = render(cfg);
    const r = rectFor(cfg);
    // Unterhalb mit Abstand messen: dort liegt zunächst noch der Schlagschatten der Tafel
    assert.equal(pixel(canvas, 960, r.y - 30).a, 0);
    assert.equal(pixel(canvas, 960, r.y + r.h + 80).a, 0);
});

// ---------- Tests: Leiste über der ersten Reihe ----------

function topDividerArea(cfg) {
    const r = rectFor(cfg);
    const firstRow = songRows(r, 1, SONGS.length)[0];
    // Leiste reicht von -5 bis +4 Basis-Pixel um die Oberkante der ersten Reihe
    return [r.x + r.w * 0.6, firstRow.y - 5, r.w * 0.2, 9];
}

test('Leiste über der ersten Reihe lässt sich abschalten', () => {
    for (const mode of ['plain', 'cards', 'digitCards']) {
        const on = makeConfig({ text: { mode }, board: { topDivider: true } });
        const off = makeConfig({ text: { mode }, board: { topDivider: false } });
        const area = topDividerArea(on);
        const diff = colorDistance(average(render(on), ...area), average(render(off), ...area));
        assert.ok(diff > 15, `Modus ${mode}: Leiste an/aus muss sichtbar sein (Unterschied ${diff.toFixed(1)})`);
    }
});

test('ohne Lieder wird keine obere Leiste gezeichnet', () => {
    const on = render(makeConfig({ board: { topDivider: true } }), []);
    const off = render(makeConfig({ board: { topDivider: false } }), []);
    assert.equal(colorDistance(average(on, 0, 0, 1920, 1080), average(off, 0, 0, 1920, 1080)), 0);
});

// ---------- Tests: Rahmen aus Holz-Textur ----------

function frameSample(cfg) {
    const r = rectFor(cfg);
    return [r.x + 4, r.y + r.h / 2 - 50, 12, 100];   // linke Rahmenleiste
}

test('Holz-Textur-Rahmen lässt sich mit der Außenrand-Farbe einfärben', () => {
    const plain = makeConfig({ board: { borderMode: 'texture', frameTint: 0, customBorder: { outer: '#ff0000', inner: '#000000' } } });
    const tinted = makeConfig({ board: { borderMode: 'texture', frameTint: 1, customBorder: { outer: '#ff0000', inner: '#000000' } } });
    const a = average(render(plain), ...frameSample(plain));
    const b = average(render(tinted), ...frameSample(tinted));
    const redness = c => c.r - (c.g + c.b) / 2;
    assert.ok(redness(b) > redness(a) + 20, `Rahmen sollte röter werden: vorher ${redness(a).toFixed(0)}, nachher ${redness(b).toFixed(0)}`);
});

test('Rand-Tönung verändert die Tafelfläche nicht', () => {
    const a = makeConfig({ board: { borderMode: 'texture', frameTint: 0 } });
    const b = makeConfig({ board: { borderMode: 'texture', frameTint: 1, customBorder: { outer: '#0000ff', inner: '#4a2e14' } } });
    const r = rectFor(a);
    const center = [r.x + r.w * 0.7, r.y + r.h * 0.45, 100, 40];
    assert.ok(colorDistance(average(render(a, []), ...center), average(render(b, []), ...center)) < 1);
});

test('Holz-Textur-Rahmen unterscheidet sich vom einfarbigen Rahmen', () => {
    const solid = makeConfig({ board: { borderMode: 'style' } });
    const textured = makeConfig({ board: { borderMode: 'texture', frameTint: 0 } });
    const diff = colorDistance(average(render(solid), ...frameSample(solid)), average(render(textured), ...frameSample(textured)));
    assert.ok(diff > 10, `Unterschied nur ${diff.toFixed(1)}`);
});

// ---------- Tests: Faserrichtung ----------

test('Foto mit senkrechter Maserung wird für den Rahmen gedreht', () => {
    const img = stripedCanvas(true, 200, 120);
    const result = withHorizontalGrain(img);
    assert.notEqual(result, img);
    assert.equal(result.width, 120);
    assert.equal(result.height, 200);
});

test('Foto mit waagerechter Maserung bleibt unverändert', () => {
    const img = stripedCanvas(false);
    assert.equal(withHorizontalGrain(img), img);
});

test('Ergebnis der Faser-Erkennung wird zwischengespeichert', () => {
    const img = stripedCanvas(true);
    assert.equal(withHorizontalGrain(img), withHorizontalGrain(img));
});

// ---------- Tests: Master-Ebene ----------

test('Master-Helligkeit dunkelt die Tafel ab', () => {
    const normal = makeConfig();
    const dark = makeConfig({ master: { brightness: 50 } });
    const r = rectFor(normal);
    const area = [r.x + r.w * 0.7, r.y + r.h * 0.45, 100, 40];
    assert.ok(brightness(average(render(dark, []), ...area)) < brightness(average(render(normal, []), ...area)) * 0.7);
});

runAll();
