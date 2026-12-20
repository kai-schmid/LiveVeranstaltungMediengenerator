// Dauerhafte Verbindung zum ATEM, die nur mitliest: Eingangsnamen und Tally (Programm/Vorschau).
// atem-connection verbindet sich nach einem Abbruch selbstständig neu.
const { EventEmitter } = require('events');
const { Atem, Commands, listVisibleInputs } = require('atem-connection');
const { buildSnapshot } = require('./tally-state');

class AtemTally extends EventEmitter {
    constructor() {
        super();
        this.atem = null;
        this.ip = '';
        this.connected = false;
        this.tallyBySource = null;
        this.updateQueued = false;
    }

    /** Verbindet mit der angegebenen IP (eine bestehende Verbindung zu einer anderen IP wird beendet) */
    start(ip) {
        if (this.atem && this.ip === ip) return;
        this.stop();

        this.ip = ip;
        const atem = new Atem();
        this.atem = atem;

        atem.on('connected', () => {
            this.connected = true;
            this.queueUpdate();
        });
        atem.on('disconnected', () => {
            this.connected = false;
            this.tallyBySource = null;
            this.queueUpdate();
        });
        atem.on('receivedCommands', (commands) => {
            for (const cmd of commands) {
                if (cmd instanceof Commands.TallyBySourceCommand) {
                    this.tallyBySource = { ...cmd.properties };
                    this.queueUpdate();
                }
            }
        });
        atem.on('stateChanged', (state, paths) => {
            // Namen der Eingänge oder Bildmischung geändert (inkl. Keyer, Downstream-Keyer, SuperSource)
            if (paths.some(p => p.startsWith('inputs') || p.startsWith('video'))) {
                this.queueUpdate();
            }
        });
        atem.on('error', (message) => this.emit('error', message));

        atem.connect(ip).catch(err => this.emit('error', err && err.message ? err.message : String(err)));
        this.queueUpdate();
    }

    stop() {
        if (!this.atem) return;
        const atem = this.atem;
        this.atem = null;
        this.connected = false;
        this.tallyBySource = null;
        atem.removeAllListeners();
        atem.on('error', () => {});
        atem.disconnect()
            .catch(() => {})
            .finally(() => { if (typeof atem.destroy === 'function') atem.destroy().catch(() => {}); });
        this.queueUpdate();
    }

    snapshot() {
        const atem = this.atem;
        return buildSnapshot({
            connected: this.connected,
            ip: this.ip,
            atemState: atem ? atem.state : null,
            tallyBySource: this.tallyBySource,
            // Zusätzlich selbst ausgewertet (M/E 1 inkl. Keyer) – siehe tally-state.js
            computedTally: atem && atem.state
                ? () => ({ program: listVisibleInputs('program', atem.state, 0), preview: listVisibleInputs('preview', atem.state, 0) })
                : null
        });
    }

    // Mehrere Änderungen kurz hintereinander werden zu einer Aktualisierung zusammengefasst
    queueUpdate() {
        if (this.updateQueued) return;
        this.updateQueued = true;
        setImmediate(() => {
            this.updateQueued = false;
            this.emit('update', this.snapshot());
        });
    }
}

module.exports = { AtemTally };
