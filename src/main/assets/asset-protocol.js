// Eigenes URL-Schema lt-asset://asset/<datei> für Bilder und Schriften aus dem Asset-Speicher.
// Funktioniert in allen App-Fenstern (auch für Schriften, die CORS-Header brauchen).
const fs = require('fs');
const { protocol } = require('electron');
const { mimeOf } = require('./asset-store');

const SCHEME = 'lt-asset';

/** Muss vor app.whenReady() aufgerufen werden */
function registerSchemePrivileges() {
    protocol.registerSchemesAsPrivileged([{
        scheme: SCHEME,
        privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
    }]);
}

function registerAssetProtocol(store) {
    protocol.handle(SCHEME, async (request) => {
        const url = new URL(request.url);
        const file = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
        const filePath = store.resolveFile(file);
        if (!filePath) return new Response('Nicht gefunden', { status: 404 });
        try {
            const data = await fs.promises.readFile(filePath);
            return new Response(data, {
                headers: {
                    'Content-Type': mimeOf(file),
                    'Access-Control-Allow-Origin': '*',
                    'Cache-Control': 'no-cache'
                }
            });
        } catch (e) {
            return new Response('Nicht gefunden', { status: 404 });
        }
    });
}

module.exports = { registerSchemePrivileges, registerAssetProtocol, SCHEME };
