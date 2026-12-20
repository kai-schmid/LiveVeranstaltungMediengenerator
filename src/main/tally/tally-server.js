// Kleiner Webserver für die Tally-Website.
// Liefert die Seite aus und schickt jede Tally-Änderung sofort per Server-Sent Events (/events)
// an alle geöffneten Browser. Nur lesend – über die Website lässt sich am ATEM nichts verändern.
const http = require('http');
const fs = require('fs');
const path = require('path');

const WEB_ROOT = path.join(__dirname, '..', '..', 'tally-web');
const HEARTBEAT_MS = 15000;   // hält Verbindungen über Router/Proxys hinweg offen

// Nur diese Dateien werden ausgeliefert (kein freier Dateizugriff über die URL)
const STATIC_FILES = {
    '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
    '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
    '/tally.css': { file: 'tally.css', type: 'text/css; charset=utf-8' },
    '/tally.js': { file: 'tally.js', type: 'text/javascript; charset=utf-8' },
    '/manifest.webmanifest': { file: 'manifest.webmanifest', type: 'application/manifest+json; charset=utf-8' },
    '/keep-awake.mp4': { file: 'keep-awake.mp4', type: 'video/mp4' },
    '/icon.png': { file: path.join('..', 'icons', 'icon.png'), type: 'image/png' }
};

/**
 * @param getSnapshot      () => aktuelle Übersicht (wird neuen Browsern sofort geschickt)
 * @param onClientsChanged (anzahl) => void, wenn sich ein Browser verbindet oder trennt
 */
function createTallyServer({ getSnapshot, onClientsChanged = () => {}, webRoot = WEB_ROOT }) {
    const clients = new Set();
    let heartbeat = null;

    function sendEvent(res, data) {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    }

    function handleEvents(req, res) {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no'
        });
        res.write('retry: 2000\n\n');   // Browser verbindet sich nach Abbruch nach 2 s neu
        sendEvent(res, getSnapshot());
        clients.add(res);
        onClientsChanged(clients.size);
        req.on('close', () => {
            clients.delete(res);
            onClientsChanged(clients.size);
        });
    }

    // Safari (iPhone/iPad) spielt Videos nur ab, wenn der Server Teilbereiche liefern kann ("Range")
    function parseRange(header, size) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(header || '');
        if (!match || (match[1] === '' && match[2] === '')) return null;
        let start;
        let end;
        if (match[1] === '') {          // "bytes=-500": die letzten 500 Bytes
            start = Math.max(0, size - Number(match[2]));
            end = size - 1;
        } else {
            start = Number(match[1]);
            end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
        }
        return start <= end && start < size ? { start, end } : 'invalid';
    }

    function handleStatic(entry, req, res) {
        fs.readFile(path.join(webRoot, entry.file), (err, content) => {
            if (err) {
                res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Datei fehlt');
                return;
            }
            const headers = { 'Content-Type': entry.type, 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' };
            const range = parseRange(req.headers.range, content.length);
            if (range === 'invalid') {
                res.writeHead(416, { 'Content-Range': `bytes */${content.length}` });
                res.end();
                return;
            }
            if (range) {
                res.writeHead(206, {
                    ...headers,
                    'Content-Range': `bytes ${range.start}-${range.end}/${content.length}`,
                    'Content-Length': range.end - range.start + 1
                });
                res.end(content.subarray(range.start, range.end + 1));
                return;
            }
            res.writeHead(200, { ...headers, 'Content-Length': content.length });
            res.end(content);
        });
    }

    const server = http.createServer((req, res) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.writeHead(405, { Allow: 'GET' });
            res.end();
            return;
        }
        const pathname = new URL(req.url, 'http://localhost').pathname;

        if (pathname === '/events') return handleEvents(req, res);
        if (pathname === '/state.json') {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
            res.end(JSON.stringify(getSnapshot()));
            return;
        }
        const entry = STATIC_FILES[pathname];
        if (entry) return handleStatic(entry, req, res);

        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Nicht gefunden');
    });

    return {
        /** Startet den Server; Fehler wie "Port belegt" werden als verständliche Meldung geworfen */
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
                    heartbeat = setInterval(() => clients.forEach(res => res.write(': ping\n\n')), HEARTBEAT_MS);
                    resolve(server.address().port);
                };
                server.once('error', onError);
                server.once('listening', onListening);
                server.listen(port, host);
            });
        },

        broadcast(snapshot) {
            const message = `data: ${JSON.stringify(snapshot)}\n\n`;   // einmal serialisieren, nicht je Gerät
            clients.forEach(res => res.write(message));
        },

        clientCount() {
            return clients.size;
        },

        close() {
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

module.exports = { createTallyServer };
