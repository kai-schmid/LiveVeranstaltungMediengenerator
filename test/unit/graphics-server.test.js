const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { GraphicsHub } = require('../../src/main/graphics/graphics-hub');
const { createGraphicsServer } = require('../../src/main/graphics/graphics-server');

function get(port, pathname, { stream = false } = {}) {
    return new Promise((resolve, reject) => {
        const req = http.get({ host: '127.0.0.1', port, path: pathname }, (res) => {
            if (stream) return resolve({ res, req });
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
        });
        req.on('error', reject);
    });
}

/** Liest Server-Sent Events, bis `count` Nachrichten da sind */
function readEvents(res, count) {
    return new Promise((resolve) => {
        const events = [];
        let buffer = '';
        res.on('data', (chunk) => {
            buffer += chunk.toString();
            let index;
            while ((index = buffer.indexOf('\n\n')) >= 0) {
                const block = buffer.slice(0, index);
                buffer = buffer.slice(index + 2);
                const line = block.split('\n').find(l => l.startsWith('data: '));
                if (line) events.push(JSON.parse(line.slice(6)));
                if (events.length >= count) resolve(events);
            }
        });
    });
}

describe('Grafik-Webserver (Browser-Quelle)', () => {
    let hub;
    let server;
    let port;
    let assetDir;
    const ASSET = 'abcdefabcdefabcd.png';

    before(async () => {
        assetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lt-gfx-'));
        fs.writeFileSync(path.join(assetDir, ASSET), 'png-bytes');
        hub = new GraphicsHub();
        server = createGraphicsServer({
            hub,
            resolveAsset: file => (file === ASSET ? path.join(assetDir, ASSET) : null)
        });
        port = await server.listen(0, '127.0.0.1');
    });

    after(async () => {
        await server.close();
        fs.rmSync(assetDir, { recursive: true, force: true });
    });

    test('liefert die Ausgabeseite und ihre Skripte', async () => {
        const page = await get(port, '/');
        assert.equal(page.status, 200);
        assert.match(page.headers['content-type'], /text\/html/);
        assert.match(page.body.toString(), /output-client\.js/);
        for (const file of ['/graphics.css', '/graphics-renderer.js', '/timer-logic.js', '/output-client.js']) {
            assert.equal((await get(port, file)).status, 200, file);
        }
    });

    test('unbekannte Pfade und fremde Dateien gibt es nicht', async () => {
        assert.equal((await get(port, '/main.js')).status, 404);
        assert.equal((await get(port, '/assets/../../main.js')).status, 404);
        assert.equal((await get(port, '/assets/%2e%2e%2fmain.js')).status, 404);
        assert.equal((await get(port, '/tafel.png')).status, 404, 'ohne Bild noch kein PNG');
    });

    test('liefert Assets mit Typ und ohne Skriptausführung', async () => {
        const res = await get(port, `/assets/${ASSET}`);
        assert.equal(res.status, 200);
        assert.equal(res.headers['content-type'], 'image/png');
        assert.match(res.headers['content-security-policy'], /script-src 'none'/);
        assert.equal(res.body.toString(), 'png-bytes');
    });

    test('Zustand mit Uhrzeit der App', async () => {
        hub.setState({ tafel: { live: true } });
        const res = await get(port, '/state.json');
        const state = JSON.parse(res.body.toString());
        assert.equal(state.tafel.live, true);
        assert.equal(typeof state.serverNow, 'number');
    });

    test('Events: aktueller Stand beim Verbinden, danach Änderungen und neue Liedtafel-Bilder', async () => {
        hub.setState({ step: 1 });
        const { res, req } = await get(port, '/events', { stream: true });
        assert.match(res.headers['content-type'], /text\/event-stream/);
        const first = readEvents(res, 2);
        const initial = await first;
        assert.deepEqual(initial.map(e => e.type), ['state', 'tafel']);
        assert.equal(initial[0].state.step, 1);
        assert.equal(initial[1].version, 0);

        const next = readEvents(res, 2);
        hub.setState({ step: 2 });
        hub.setTafelFrame(Buffer.from('png'));
        const updates = await next;
        assert.equal(updates[0].state.step, 2);
        assert.deepEqual(updates[1], { type: 'tafel', version: 1 });
        assert.equal(server.clientCount(), 1);

        const png = await get(port, '/tafel.png');
        assert.equal(png.status, 200);
        assert.equal(png.body.toString(), 'png');
        req.destroy();
    });
});
