// Hält den aktuellen Grafik-Zustand und das letzte Bild der Liedtafel und verteilt beides
// an alle Ausgaben (Fenster und Browser-Quellen).
const { EventEmitter } = require('events');

class GraphicsHub extends EventEmitter {
    constructor() {
        super();
        this.state = null;
        this.tafelPng = null;
        this.tafelVersion = 0;
    }

    /** Zustand mit Uhrzeit der App – Anzeigen auf anderen Rechnern gleichen damit ihre Uhr ab (Timer) */
    stampedState() {
        return this.state ? { ...this.state, serverNow: Date.now() } : null;
    }

    setState(state) {
        if (!state || typeof state !== 'object') return;
        this.state = state;
        this.emit('state', this.stampedState());
    }

    setTafelFrame(png) {
        if (!png || !png.length) return;
        this.tafelPng = Buffer.from(png);
        this.tafelVersion++;
        this.emit('tafel', this.tafelPng, this.tafelVersion);
    }
}

module.exports = { GraphicsHub };
