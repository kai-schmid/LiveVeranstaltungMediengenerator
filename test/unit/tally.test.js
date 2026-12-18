const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { buildSnapshot, buildInputList } = require('../../src/main/tally/tally-state');
const { createTallyServer } = require('../../src/main/tally/tally-server');
const { TallyService, getLanAddresses } = require('../../src/main/tally/tally-service');
const { describeStatus, qrDataUrl } = require('../../src/renderer/js/tally');
const { PNG } = require('pngjs');
const jsQR = require('jsqr');

// ---------- Beispiel-Zustand eines ATEM ----------

const EXTERNAL = 0;
const atemState = {
    info: { productIdentifier: 'ATEM Constellation HD' },
    inputs: {
        3: { inputId: 3, shortName: 'CAM3', longName: 'Kanzel', internalPortType: EXTERNAL },
        1: { inputId: 1, shortName: 'CAM1', longName: 'Altar', internalPortType: EXTERNAL },
        2: { inputId: 2, shortName: 'CAM2', longName: 'Orgel', internalPortType: EXTERNAL },
        1000: { inputId: 1000, shortName: 'BLK', longName: 'Black', internalPortType: 1 },
        3010: { inputId: 3010, shortName: 'MP1', longName: 'Media Player 1', internalPortType: 4 }
    }
};
const tallyBySource = { 1: { program: true, preview: false }, 2: { program: false, preview: true } };

describe('Tally-Übersicht aus dem ATEM-Zustand', () => {
    test('nur echte Eingänge, nach Nummer sortiert', () => {
        const list = buildInputList(atemState, tallyBySource);
        assert.deepEqual(list.map(i => i.id), [1, 2, 3]);
    });

    test('Programm und Vorschau kommen aus dem Tally des ATEM', () => {
        const [cam1, cam2, cam3] = buildInputList(atemState, tallyBySource);
        assert.deepEqual([cam1.program, cam1.preview], [true, false]);
        assert.deepEqual([cam2.program, cam2.preview], [false, true]);
        assert.deepEqual([cam3.program, cam3.preview], [false, false]);
    });

    test('ohne Tally-Befehl wird aus dem Bildmischer-Zustand nachgebildet', () => {
        const list = buildInputList(atemState, null, () => ({ program: [3], preview: [1] }));
        assert.equal(list.find(i => i.id === 3).program, true);
        assert.equal(list.find(i => i.id === 1).preview, true);
    });

    test('Fehler im Nachbilden führt nicht zum Absturz', () => {
        const list = buildInputList(atemState, null, () => { throw new Error('kaputt'); });
        assert.ok(list.every(i => !i.program && !i.preview));
    });

    test('fehlende Namen werden ersetzt', () => {
        const list = buildInputList({ inputs: { 5: { inputId: 5, shortName: '', longName: '', internalPortType: EXTERNAL } } }, null);
        assert.deepEqual(list[0], { id: 5, shortName: '5', longName: 'Eingang 5', program: false, preview: false });
    });

    test('ohne ATEM-Zustand gibt es keine Eingänge', () => {
        assert.deepEqual(buildInputList(null, null), []);
    });

    test('Snapshot enthält Verbindung, Modell und Eingänge', () => {
        const snap = buildSnapshot({ connected: true, ip: '10.0.0.5', atemState, tallyBySource });
        assert.deepEqual(snap.atem, { connected: true, ip: '10.0.0.5', model: 'ATEM Constellation HD' });
        assert.equal(snap.inputs.length, 3);
        assert.equal(typeof snap.updatedAt, 'number');
    });

    test('ohne Verbindung wird nie ein veraltetes Rot/Grün gemeldet', () => {
        const snap = buildSnapshot({ connected: false, ip: '10.0.0.5', atemState, tallyBySource });
        assert.equal(snap.inputs.length, 3, 'Eingänge bleiben sichtbar');
        assert.ok(snap.inputs.every(i => !i.program && !i.preview));
    });
});

// ---------- Webserver ----------

function get(port, path, method = 'GET') {
    return new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', port, path, method }, res => {
            let body = '';
            res.setEncoding('utf8');
            res.on('data', chunk => { body += chunk; });
            res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'] || '', body }));
        });
        req.on('error', reject);
        req.end();
    });
}

/** Öffnet /events und sammelt die ersten n Datenpakete */
function readEvents(port, count, onOpen = () => {}) {
    return new Promise((resolve, reject) => {
        const events = [];
        const req = http.get({ host: '127.0.0.1', port, path: '/events' }, res => {
            assert.match(res.headers['content-type'], /text\/event-stream/);
            let buffer = '';
            res.setEncoding('utf8');
            res.on('data', chunk => {
                buffer += chunk;
                let idx;
                while ((idx = buffer.indexOf('\n\n')) >= 0) {
                    const block = buffer.slice(0, idx);
                    buffer = buffer.slice(idx + 2);
                    const data = block.split('\n').filter(l => l.startsWith('data: ')).map(l => l.slice(6)).join('\n');
                    if (data) events.push(JSON.parse(data));
                    if (events.length === 1) onOpen();
                    if (events.length >= count) {
                        req.destroy();
                        resolve(events);
                        return;
                    }
                }
            });
        });
        req.on('error', err => { if (events.length < count) reject(err); });
    });
}

describe('Tally-Webserver', () => {
    let server;
    let port;
    let snapshot = buildSnapshot({ connected: true, ip: '10.0.0.5', atemState, tallyBySource });

    before(async () => {
        server = createTallyServer({ getSnapshot: () => snapshot });
        port = await server.listen(0, '127.0.0.1');
    });
    after(() => server.close());

    test('liefert die Website aus', async () => {
        const res = await get(port, '/');
        assert.equal(res.status, 200);
        assert.match(res.type, /text\/html/);
        assert.match(res.body, /<title>Tally<\/title>/);
    });

    test('liefert Skript, Stil, Icon und Wach-Video', async () => {
        for (const [path, type] of [['/tally.js', /javascript/], ['/tally.css', /css/], ['/icon.png', /png/], ['/keep-awake.mp4', /video\/mp4/], ['/manifest.webmanifest', /manifest/]]) {
            const res = await get(port, path);
            assert.equal(res.status, 200, path);
            assert.match(res.type, type, path);
        }
    });

    test('/state.json enthält die aktuelle Übersicht', async () => {
        const res = await get(port, '/state.json');
        assert.equal(res.status, 200);
        assert.deepEqual(JSON.parse(res.body).inputs.map(i => i.id), [1, 2, 3]);
    });

    test('unbekannte Pfade und Dateizugriffe außerhalb werden abgelehnt', async () => {
        assert.equal((await get(port, '/gibtsnicht')).status, 404);
        assert.equal((await get(port, '/../../package.json')).status, 404);
        assert.equal((await get(port, '/%2e%2e/%2e%2e/main.js')).status, 404);
    });

    test('nur lesender Zugriff', async () => {
        assert.equal((await get(port, '/state.json', 'POST')).status, 405);
    });

    test('neue Browser bekommen sofort den Zustand, Änderungen kommen live hinterher', async () => {
        const changed = buildSnapshot({ connected: true, ip: '10.0.0.5', atemState, tallyBySource: { 3: { program: true, preview: false } } });
        const events = await readEvents(port, 2, () => setImmediate(() => server.broadcast(changed)));
        assert.equal(events[0].inputs.find(i => i.id === 1).program, true);
        assert.equal(events[1].inputs.find(i => i.id === 3).program, true);
        assert.equal(events[1].inputs.find(i => i.id === 1).program, false);
    });

    test('belegter Port ergibt eine verständliche Meldung', async () => {
        const second = createTallyServer({ getSnapshot: () => snapshot });
        await assert.rejects(second.listen(port, '127.0.0.1'), /bereits belegt/);
        await second.close();
    });
});

describe('Tally-Dienst', () => {
    test('startet ohne ATEM-IP, meldet Adressen und stoppt wieder', async () => {
        const service = new TallyService();
        const port = 20000 + Math.floor(Math.random() * 20000);
        const status = await service.configure({ enabled: true, port, ip: '' });
        try {
            assert.equal(status.running, true);
            assert.equal(status.port, port);
            assert.equal(status.atemConnected, false);
            assert.ok(status.urls.every(u => u.endsWith(`:${port}/`)));
            assert.equal((await get(port, '/state.json')).status, 200);
        } finally {
            await service.configure({ enabled: false });
        }
        assert.equal(service.status().running, false);
        await assert.rejects(get(port, '/'));
    });

    test('Adressliste: nur IPv4 im lokalen Netz', () => {
        const list = getLanAddresses({
            Ethernet: [
                { family: 'IPv4', address: '192.168.1.20', internal: false },
                { family: 'IPv6', address: 'fe80::1', internal: false }
            ],
            Loopback: [{ family: 'IPv4', address: '127.0.0.1', internal: true }],
            WLAN: [{ family: 4, address: '10.0.0.7', internal: false }, { family: 'IPv4', address: '169.254.3.4', internal: false }]
        });
        assert.deepEqual(list.map(a => a.address), ['192.168.1.20', '10.0.0.7']);
    });
});

describe('QR-Code der Tally-Adresse', () => {
    /** Liest den QR-Code wieder ein – so wie es eine Kamera-App tun würde */
    async function decode(url) {
        const dataUrl = await qrDataUrl(url);
        assert.match(dataUrl, /^data:image\/png;base64,/);
        const png = PNG.sync.read(Buffer.from(dataUrl.split(',')[1], 'base64'));
        const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
        assert.ok(result, 'QR-Code muss lesbar sein');
        return { text: result.data, width: png.width };
    }

    test('enthält genau die Adresse und ist lesbar', async () => {
        const { text } = await decode('http://192.168.1.50:8090/');
        assert.equal(text, 'http://192.168.1.50:8090/');
    });

    test('funktioniert auch mit gemerktem Eingang in der Adresse', async () => {
        const { text } = await decode('http://10.0.0.7:8095/#/eingang/12');
        assert.equal(text, 'http://10.0.0.7:8095/#/eingang/12');
    });

    test('ist groß genug für eine scharfe Anzeige', async () => {
        const { width } = await decode('http://192.168.1.50:8090/');
        assert.ok(width >= 500);
    });
});

describe('Statuszeile in der App', () => {
    test('aus', () => {
        assert.match(describeStatus({}, false).text, /^Aus/);
    });
    test('Fehler wird rot angezeigt', () => {
        assert.equal(describeStatus({ error: 'Port 8090 ist bereits belegt' }, true).cls, 'error');
    });
    test('ohne ATEM-IP wird darauf hingewiesen', () => {
        const s = describeStatus({ running: true, port: 8090, atemIp: '', clients: 0 }, true);
        assert.equal(s.cls, 'warn');
        assert.match(s.text, /IP-Adresse/);
    });
    test('verbunden: grün mit Anzahl Eingänge und Geräte', () => {
        const s = describeStatus({ running: true, port: 8090, atemIp: '10.0.0.5', atemConnected: true, inputCount: 8, clients: 1 }, true);
        assert.equal(s.cls, 'ok');
        assert.match(s.text, /8 Eingänge/);
        assert.match(s.text, /1 Gerät verbunden/);
    });
});
