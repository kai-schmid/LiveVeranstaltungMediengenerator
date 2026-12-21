// Startet/stoppt den Webserver der Browser-Quelle und meldet seinen Zustand an die Oberfläche.
const { EventEmitter } = require('events');
const { createGraphicsServer } = require('./graphics-server');
const { getLanAddresses } = require('../tally/tally-service');

const DEFAULT_PORT = 8091;

class GraphicsService extends EventEmitter {
    constructor({ hub, resolveAsset }) {
        super();
        this.hub = hub;
        this.resolveAsset = resolveAsset;
        this.server = null;
        this.port = null;
        this.error = '';
    }

    /** @param config { enabled, port } */
    async configure({ enabled, port }) {
        const wantedPort = Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_PORT;
        if (!enabled) {
            await this.stop();
            return this.status();
        }
        if (this.server && this.port !== wantedPort) await this.stopServer();
        if (!this.server) {
            const server = createGraphicsServer({
                hub: this.hub,
                resolveAsset: this.resolveAsset,
                onClientsChanged: () => this.emitStatus()
            });
            try {
                this.port = await server.listen(wantedPort);
                this.server = server;
                this.error = '';
            } catch (err) {
                await server.close();
                this.error = err.message;
                this.port = null;
            }
        }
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
            clients: running ? this.server.clientCount() : 0,
            urls: running ? getLanAddresses().map(a => `http://${a.address}:${this.port}/`) : []
        };
    }

    emitStatus() {
        this.emit('status', this.status());
    }
}

module.exports = { GraphicsService, DEFAULT_PORT };
