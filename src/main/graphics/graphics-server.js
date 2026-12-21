// Webserver für die Browser-Quelle (OBS, vMix, Browser im Vollbild …).
//   /            Einblendungen (Fill, ohne Liedtafel, transparenter Hintergrund möglich)
//   /?mode=key   Key-Signal der Einblendungen (weiß auf schwarz)
//   /?mode=tafel Liedtafel mit den dafür ausgewählten Einblendungen
//   /events      Zustand & neue Liedtafel-Bilder per Server-Sent Events
//   /tafel.png   aktuelles Bild der Liedtafel
//   /assets/…    Bilder & Schriften aus dem Asset-Speicher
// Nur lesend – über den Server lässt sich in der App nichts verändern.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { mimeOf } = require('../assets/asset-store');

const WEB_ROOT = path.join(__dirname, '..', '..', 'graphics');
const HEARTBEAT_MS = 15000;

const STATIC_FILES = {
    '/': { file: 'output.html', type: 'text/html; charset=utf-8' },
    '/output.html': { file: 'output.html', type: 'text/html; charset=utf-8' },
    '/graphics.css': { file: 'graphics.css', type: 'text/css; charset=utf-8' },
    '/graphics-renderer.js': { file: 'graphics-renderer.js', type: 'text/javascript; charset=utf-8' },
    '/timer-logic.js': { file: 'timer-logic.js', type: 'text/javascript; charset=utf-8' },
    '/festive.js': { file: 'festive.js', type: 'text/javascript; charset=utf-8' },
    '/output-client.js': { file: 'output-client.js', type: 'text/javascript; charset=utf-8' }
};

/**
 * @param hub              GraphicsHub
 * @param resolveAsset     (dateiname) => Pfad | null
 * @param onClientsChanged (anzahl) => void
 */
function createGraphicsServer({ hub, resolveAsset, onClientsChanged = () => {}, webRoot = WEB_ROOT }) {
    const clients = new Set();
    let heartbeat = null;

    const message = data => `data: ${JSON.stringify(data)}\n\n`;
    const broadcastRaw = text => clients.forEach(res => res.write(text));

    const onState = (state) => broadcastRaw(message({ type: 'state', state }));
    const onTafel = (png, version) => broadcastRaw(message({ type: 'tafel', version }));
    hub.on('state', onState);
    hub.on('tafel', onTafel);

    function handleEvents(req, res) {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
            'Access-Control-Allow-Origin': '*'
        });
        res.write('retry: 2000\n\n');
        const state = hub.stampedState();
        if (state) res.write(message({ type: 'state', state }));
        res.write(message({ type: 'tafel', version: hub.tafelPng ? hub.tafelVersion : 0 }));
        clients.add(res);
        onClientsChanged(clients.size);
        req.on('close', () => {
            clients.delete(res);
            onClientsChanged(clients.size);
        });
    }

    function sendFile(res, filePath, type, extraHeaders = {}) {
        fs.readFile(filePath, (err, content) => {
            if (err) {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Nicht gefunden');
                return;
            }
            res.writeHead(200, { 'Content-Type': type, 'Content-Length': content.length, 'Cache-Control': 'no-cache', ...extraHeaders });
            res.end(content);
        });
    }

    const server = http.createServer((req, res) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.writeHead(405, { Allow: 'GET' });
            res.end();
            return;
        }
        let pathname;
        try {
            pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        } catch (e) {
            res.writeHead(400);
            res.end();
            return;
        }

        if (pathname === '/events') return handleEvents(req, res);
        if (pathname === '/state.json') {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
            res.end(JSON.stringify(hub.stampedState()));
            return;
        }
        if (pathname === '/tafel.png') {
            if (!hub.tafelPng) {
                res.writeHead(404);
                res.end();
                return;
            }
            res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': hub.tafelPng.length, 'Cache-Control': 'no-store' });
            res.end(hub.tafelPng);
            return;
        }
        if (pathname.startsWith('/assets/')) {
            const file = pathname.slice('/assets/'.length);
            const filePath = resolveAsset(file);
            if (!filePath) {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Nicht gefunden');
                return;
            }
            // SVGs dürfen keine Skripte ausführen, falls jemand die Datei direkt öffnet
            return sendFile(res, filePath, mimeOf(file), {
                'Access-Control-Allow-Origin': '*',
                'Content-Security-Policy': "script-src 'none'"
            });
        }
        const entry = STATIC_FILES[pathname];
        if (entry) return sendFile(res, path.join(webRoot, entry.file), entry.type);

        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Nicht gefunden');
    });

    return {
        listen(port, host = '0.0.0.0') {
            return new Promise((resolve, reject) => {
                const onError = (err) => {
                    server.off('listening', onListening);
                    if (err.code === 'EADDRINUSE') reject(new Error(`Port ${port} ist bereits belegt – bitte einen anderen Port wählen.`));
                    else if (err.code === 'EACCES') reject(new Error(`Port ${port} darf nicht verwendet werden – bitte einen Port über 1024 wählen.`));
                    else reject(err);
                };
                const onListening = () => {
                    server.off('error', onError);
                    heartbeat = setInterval(() => broadcastRaw(': ping\n\n'), HEARTBEAT_MS);
                    resolve(server.address().port);
                };
                server.once('error', onError);
                server.once('listening', onListening);
                server.listen(port, host);
            });
        },

        clientCount() {
            return clients.size;
        },

        close() {
            hub.off('state', onState);
            hub.off('tafel', onTafel);
            clearInterval(heartbeat);
            clients.forEach(res => res.end());
            clients.clear();
            return new Promise(resolve => {
                if (!server.listening) return resolve();
                server.close(() => resolve());
                if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
            });
        }
    };
}

module.exports = { createGraphicsServer, STATIC_FILES };
