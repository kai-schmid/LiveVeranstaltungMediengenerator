// Browser-Tests der Tally-Website: echter Webserver mit simuliertem ATEM-Zustand,
// die Seite läuft in einem unsichtbaren Electron-Fenster wie in einem normalen Browser (ohne Node).
const { BrowserWindow } = require('electron');
const assert = require('assert/strict');
const { createTallyServer } = require('../../src/main/tally/tally-server');
const { buildSnapshot } = require('../../src/main/tally/tally-state');

const EXTERNAL = 0;
const atemState = {
    info: { productIdentifier: 'ATEM Test' },
    inputs: {
        1: { inputId: 1, shortName: 'CAM1', longName: 'Altar', internalPortType: EXTERNAL },
        2: { inputId: 2, shortName: 'CAM2', longName: 'Kanzel', internalPortType: EXTERNAL },
        3: { inputId: 3, shortName: 'CAM3', longName: 'Orgel', internalPortType: EXTERNAL }
    }
};
const snap = (tally, connected = true) => buildSnapshot({ connected, ip: '10.0.0.5', atemState, tallyBySource: tally });

const wait = ms => new Promise(r => setTimeout(r, ms));

/** Wartet, bis die Bedingung im Browser wahr ist (oder bricht nach timeout ab) */
async function waitFor(win, expression, timeout = 5000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
        if (await win.webContents.executeJavaScript(`Boolean(${expression})`)) return;
        await wait(50);
    }
    throw new Error(`Zeitüberschreitung beim Warten auf: ${expression}`);
}

const js = (win, expression) => win.webContents.executeJavaScript(expression);

async function runTallyWebTests(log) {
    let current = snap({ 1: { program: true, preview: false }, 2: { program: false, preview: true } });
    const server = createTallyServer({ getSnapshot: () => current });
    const port = await server.listen(0, '127.0.0.1');
    const win = new BrowserWindow({ show: false, width: 900, height: 600, webPreferences: { contextIsolation: true, nodeIntegration: false } });
    const base = `http://127.0.0.1:${port}/`;

    const push = (next) => { current = next; server.broadcast(next); };
    const tileClass = id => js(win, `document.querySelector('.input-tile[data-id="${id}"]').className`);

    const tests = [
        ['Übersicht zeigt alle Eingänge mit Namen', async () => {
            await win.loadURL(base);
            await waitFor(win, `document.querySelectorAll('.input-tile').length === 3`);
            assert.deepEqual(await js(win, `[...document.querySelectorAll('.input-tile .long')].map(e => e.textContent)`), ['Altar', 'Kanzel', 'Orgel']);
            assert.match(await js(win, `document.getElementById('connection').textContent`), /ATEM Test · verbunden/);
        }],
        ['Programm ist rot, Vorschau grün, Rest frei', async () => {
            assert.match(await tileClass(1), /program/);
            assert.match(await tileClass(2), /preview/);
            assert.doesNotMatch(await tileClass(3), /program|preview/);
        }],
        ['Umschalten am ATEM erscheint sofort auf der Seite', async () => {
            push(snap({ 3: { program: true, preview: false }, 1: { program: false, preview: true } }));
            await waitFor(win, `document.querySelector('.input-tile[data-id="3"]').classList.contains('program')`);
            assert.match(await tileClass(1), /preview/);
            assert.doesNotMatch(await tileClass(2), /program|preview/);
        }],
        ['Antippen öffnet den Eingang im Vollbild mit Adresse zum Merken', async () => {
            await js(win, `document.querySelector('.input-tile[data-id="3"]').click()`);
            await waitFor(win, `!document.getElementById('light').hidden`);
            assert.equal(await js(win, `location.hash`), '#/eingang/3');
            assert.equal(await js(win, `document.getElementById('lightName').textContent`), 'Orgel');
            assert.match(await js(win, `document.getElementById('light').className`), /program/);
            assert.equal(await js(win, `document.getElementById('lightState').textContent`), 'Programm');
            assert.equal(await js(win, `document.getElementById('overview').hidden`), true);
        }],
        ['Vollbild-Farbe folgt dem Tally', async () => {
            push(snap({ 3: { program: false, preview: true } }));
            await waitFor(win, `document.getElementById('light').classList.contains('preview')`);
            push(snap({}));
            await waitFor(win, `document.getElementById('light').classList.contains('idle')`);
        }],
        ['ATEM getrennt: kein Rot/Grün, sondern deutlicher Hinweis', async () => {
            push(snap({ 3: { program: true, preview: false } }, false));
            await waitFor(win, `document.getElementById('light').classList.contains('offline')`);
            assert.equal(await js(win, `document.getElementById('lightWarning').textContent`), 'ATEM nicht verbunden');
            push(snap({ 3: { program: true, preview: false } }));
            await waitFor(win, `document.getElementById('light').classList.contains('program')`);
            assert.equal(await js(win, `document.getElementById('lightWarning').hidden`), true);
        }],
        ['Bildschirm-wach-Video läuft im Vollbild', async () => {
            await waitFor(win, `!document.getElementById('keepAwake').paused`);
        }],
        ['Wach-Video ist groß genug, damit der Browser den Bildschirm anlässt, aber verdeckt', async () => {
            // Chrome: stummes Video hält nur wach, wenn > 75 % sichtbar und > 20 % der Fensterfläche
            const r = await js(win, `(() => {
                const v = document.getElementById('keepAwake').getBoundingClientRect();
                const w = Math.min(v.right, innerWidth) - Math.max(v.left, 0);
                const h = Math.min(v.bottom, innerHeight) - Math.max(v.top, 0);
                const visible = Math.max(0, w) * Math.max(0, h);
                const cx = innerWidth / 2, cy = innerHeight / 2;
                return { ofVideo: visible / (v.width * v.height), ofWindow: visible / (innerWidth * innerHeight),
                         onTop: document.elementFromPoint(cx, cy).id || document.elementFromPoint(cx, cy).className };
            })()`);
            assert.ok(r.ofVideo > 0.75, `nur ${r.ofVideo} des Videos sichtbar`);
            assert.ok(r.ofWindow > 0.2, `Video bedeckt nur ${r.ofWindow} des Fensters`);
            assert.notEqual(r.onTop, 'keepAwake', 'Video darf das Tally-Licht nicht verdecken');
            assert.match(await js(win, `getComputedStyle(document.getElementById('light')).backgroundColor`), /rgb\(224, 27, 27\)|rgb\(18, 166, 43\)|rgb\(42, 42, 42\)/);
        }],
        ['Zurück-Knopf führt zur Übersicht und stoppt das Wach-Video', async () => {
            await js(win, `document.getElementById('backBtn').click()`);
            await waitFor(win, `!document.getElementById('overview').hidden`);
            assert.equal(await js(win, `document.getElementById('light').hidden`), true);
            assert.equal(await js(win, `location.hash`), '');
            assert.equal(await js(win, `document.getElementById('keepAwake').paused`), true);
            assert.equal(await js(win, `document.getElementById('keepAwake').hidden`), true);
        }],
        ['Gemerkte Adresse öffnet direkt den Eingang (mit Hinweis zum Antippen)', async () => {
            await win.loadURL(`${base}#/eingang/2`);
            await waitFor(win, `document.getElementById('lightName').textContent === 'Kanzel'`);
            assert.equal(await js(win, `document.getElementById('tapToStart').hidden`), false);
        }],
        ['Unbekannter Eingang wird gemeldet', async () => {
            await win.loadURL(`${base}#/eingang/99`);
            await waitFor(win, `document.getElementById('lightWarning').textContent === 'Eingang nicht vorhanden'`);
        }],
        ['App beendet: Seite zeigt "Keine Verbindung"', async () => {
            await win.loadURL(`${base}#/eingang/1`);
            await waitFor(win, `document.getElementById('lightName').textContent === 'Altar'`);
            await server.close();
            await waitFor(win, `document.getElementById('lightWarning').textContent === 'Keine Verbindung zur Liedertafel'`);
            assert.match(await js(win, `document.getElementById('light').className`), /offline/);
        }]
    ];

    let passed = 0;
    let failed = 0;
    for (const [name, fn] of tests) {
        const start = Date.now();
        try {
            await fn();
            passed++;
            log(`✔ Tally-Website: ${name} (${Date.now() - start} ms)`);
        } catch (err) {
            failed++;
            log(`✖ Tally-Website: ${name}\n    ${String(err.stack || err).split('\n').slice(0, 4).join('\n    ')}`);
        }
    }
    win.destroy();
    await server.close();
    return { passed, failed };
}

module.exports = { runTallyWebTests };
