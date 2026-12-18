// Verbindet ATEM-Verbindung und Webserver und meldet den Zustand an die Oberfläche.
const os = require('os');
const { EventEmitter } = require('events');
const { AtemTally } = require('./atem-tally');
const { createTallyServer } = require('./tally-server');

const DEFAULT_PORT = 8090;

/** Alle IPv4-Adressen dieses Rechners im lokalen Netz (für die Links auf Handy/Tablet) */
function getLanAddresses(interfaces = os.networkInterfaces()) {
    const result = [];
    for (const [name, entries] of Object.entries(interfaces)) {
        for (const entry of entries || []) {
            const isV4 = entry.family === 'IPv4' || entry.family === 4;
            if (isV4 && !entry.internal && !entry.address.startsWith('169.254.')) {
                result.push({ name, address: entry.address });
            }
        }
    }
    return result;
}

class TallyService extends EventEmitter {
    constructor() {
        super();
        this.atemTally = new AtemTally();
        this.server = null;
        this.port = null;
        this.error = '';
        this.lastSnapshot = this.atemTally.snapshot();

        this.atemTally.on('update', (snapshot) => {
            this.lastSnapshot = snapshot;
            if (this.server) this.server.broadcast(snapshot);
            this.emitStatus();
        });
        this.atemTally.on('error', () => {});   // Verbindungsfehler: atem-connection versucht es weiter
    }

    /**
     * Startet/stoppt den Dienst passend zu den Einstellungen der Oberfläche.
     * @param config { enabled, port, ip }
     */
    async configure({ enabled, port, ip }) {
        const wantedPort = Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_PORT;

        if (!enabled) {
            await this.stop();
            return this.status();
        }

        if (this.server && this.port !== wantedPort) await this.stopServer();
        if (!this.server) {
            const server = createTallyServer({
                getSnapshot: () => this.lastSnapshot,
                onClientsChanged: () => this.emitStatus()
            });
            try {
                this.port = await server.listen(wantedPort);
                this.server = server;
                this.error = '';
            } catch (err) {
                this.error = err.message;
                this.port = null;
                this.emitStatus();
                return this.status();
            }
        }

        if (ip) this.atemTally.start(ip);
        this.emitStatus();
        return this.status();
    }

    async stopServer() {
        if (!this.server) return;
        const server = this.server;
        this.server = null;
        this.port = null;
        await server.close();
    }

    async stop() {
        this.atemTally.stop();
        await this.stopServer();
        this.error = '';
        this.emitStatus();
    }

    status() {
        const running = !!this.server;
        return {
            running,
            port: this.port,
            error: this.error,
            atemConnected: this.lastSnapshot.atem.connected,
            atemIp: this.lastSnapshot.atem.ip,
            inputCount: this.lastSnapshot.inputs.length,
            clients: running ? this.server.clientCount() : 0,
            urls: running ? getLanAddresses().map(a => `http://${a.address}:${this.port}/`) : []
        };
    }

    emitStatus() {
        this.emit('status', this.status());
    }
}

module.exports = { TallyService, getLanAddresses, DEFAULT_PORT };
