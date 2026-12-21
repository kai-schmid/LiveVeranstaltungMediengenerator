// Randlose Vollbild-Ausgabefenster:
//   "tafel" – die Liedtafel (z.B. für einen TV im Raum), auf Wunsch mit ausgewählten Einblendungen
//   "fill"  – nur die Einblendungen, ohne Liedtafel (Key/Livestream)
//   "key"   – Maske der Einblendungen weiß auf schwarz (Linear-Key am ATEM-Downstream-Keyer)
const path = require('path');
const { BrowserWindow } = require('electron');
const { findTargetDisplay } = require('../displays');

const OUTPUT_PAGE = path.join(__dirname, '..', '..', 'graphics', 'output.html');
const ICON = path.join(__dirname, '..', '..', 'icons', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const TITLES = {
    tafel: 'Liedertafel – Liedtafel-Fenster',
    fill: 'Liedertafel – Einblendungen (Fill)',
    key: 'Liedertafel – Einblendungen (Key)'
};

class OutputWindows {
    /** @param hub GraphicsHub, aus dem Zustand und Liedtafel-Bild kommen */
    constructor(hub) {
        this.hub = hub;
        this.windows = { tafel: null, fill: null, key: null };
        this.closedCallback = () => {};

        hub.on('state', (state) => this.sendAll('graphics-state', state));
        // Das Bild der Liedtafel braucht nur das Liedtafel-Fenster
        hub.on('tafel', (png) => {
            if (this.isOpen('tafel')) this.windows.tafel.webContents.send('tafel-frame', png);
        });
    }

    isOpen(role) {
        const win = this.windows[role];
        return !!win && !win.isDestroyed();
    }

    sendAll(channel, payload) {
        Object.keys(this.windows).forEach(role => {
            if (this.isOpen(role)) this.windows[role].webContents.send(channel, payload);
        });
    }

    sendCurrent(role, win) {
        const state = this.hub.stampedState();
        if (state) win.webContents.send('graphics-state', state);
        if (role === 'tafel' && this.hub.tafelPng) win.webContents.send('tafel-frame', this.hub.tafelPng);
    }

    open(role, displayId) {
        if (!TITLES[role]) return;
        const { bounds } = findTargetDisplay(displayId);

        // Bereits offen: nur auf den neuen Monitor verschieben
        if (this.isOpen(role)) {
            const win = this.windows[role];
            win.setFullScreen(false);
            win.setBounds(bounds);
            win.setFullScreen(true);
            return;
        }

        const win = new BrowserWindow({
            ...bounds,
            fullscreen: true,
            frame: false,
            autoHideMenuBar: true,
            backgroundColor: '#000000',
            title: TITLES[role],
            icon: ICON,
            webPreferences: {
                nodeIntegration: true,
                contextIsolation: false,
                backgroundThrottling: false   // Ticker & Timer laufen weiter, auch wenn das Fenster verdeckt ist
            }
        });
        this.windows[role] = win;

        win.loadFile(OUTPUT_PAGE, { query: { mode: role, transport: 'ipc' } });
        win.webContents.on('did-finish-load', () => this.sendCurrent(role, win));
        win.on('closed', () => {
            this.windows[role] = null;
            this.closedCallback(role);
        });
    }

    close(role) {
        if (this.isOpen(role)) this.windows[role].close();
    }

    closeAll() {
        Object.keys(this.windows).forEach(role => this.close(role));
    }

    onClosed(callback) {
        this.closedCallback = callback;
    }
}

module.exports = { OutputWindows };
