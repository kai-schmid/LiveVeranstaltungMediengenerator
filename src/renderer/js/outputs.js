// Ausgaben:
//   Liedtafel-Fenster – die Tafel (z.B. TV im Raum), auf Wunsch mit ausgewählten Einblendungen
//   Fill-/Key-Fenster – nur die Einblendungen (Key für den Livestream)
//   Webserver         – dasselbe als Browser-Quelle für OBS/vMix
// Die Fenster selbst verwaltet der Main-Prozess; hier werden Einstellungen und das Bild der Liedtafel geschickt.
const { ipcRenderer } = require('electron');
const storage = require('./storage');
const settings = require('./settings');
const tally = require('./tally');
const { showStatus } = require('./status');

const CHROMA_GREEN = '#00f900';   // muss zu KEY_COLORS.green in graphics-renderer.js passen

const AUTO_OPTION_LABEL = 'Automatisch (2. Monitor bevorzugt)';
const DEFAULT_PORT = 8091;
const el = id => document.getElementById(id);

// Rolle -> Bedienelemente (das Liedtafel-Fenster nutzt die Schlüssel der früheren Vollbild-Vorschau)
const ROLES = {
    tafel: { checkbox: 'enableFullscreenPreview', monitor: 'previewMonitor' },
    fill: { checkbox: 'enableFillOutput', monitor: 'fillMonitor' },
    key: { checkbox: 'enableKeyOutput', monitor: 'keyMonitor' }
};

let canvas = null;
let serverStatus = { running: false, clients: 0 };

function windowEnabled(role) {
    return el(ROLES[role].checkbox).checked;
}

/** Wird das Bild der Liedtafel gerade irgendwo gebraucht? (Fill/Key zeigen keine Tafel) */
function wantsFrames() {
    return windowEnabled('tafel') || serverStatus.running;
}

/** Rote Punkte im Menü: Liedtafel-Fenster offen bzw. Key-Ausgabe aktiv */
function updateDots() {
    const set = (key, on) => {
        const dot = document.querySelector(`.live-dot[data-live="${key}"]`);
        if (dot) dot.classList.toggle('on', on);
    };
    set('tafelwindow', windowEnabled('tafel'));
    set('output', windowEnabled('fill') || windowEnabled('key') || serverStatus.running);
}

// ---------- Bild der Liedtafel ----------

// Das PNG eines Full-HD-Bildes zu erzeugen dauert deutlich länger als das Zeichnen selbst.
// Daher wird asynchron kodiert und höchstens ein Bild gleichzeitig verarbeitet; Änderungen, die
// währenddessen kommen (z.B. beim Ziehen eines Reglers), werden zu einem Folgebild zusammengefasst.
let encoding = false;
let pending = false;

function encodeAndSend() {
    encoding = true;
    canvas.toBlob(async (blob) => {
        try {
            if (blob && wantsFrames()) {
                ipcRenderer.send('update-preview-image', new Uint8Array(await blob.arrayBuffer()));
            }
        } catch (e) {
            console.warn('Bild der Liedtafel konnte nicht übertragen werden:', e);
        } finally {
            encoding = false;
            if (pending) {
                pending = false;
                pushFrame();
            }
        }
    }, 'image/png');
}

/** Nach jedem Zeichnen der Tafel und wenn eine Ausgabe dazukommt */
function pushFrame() {
    if (!canvas || !wantsFrames()) return;
    if (encoding) pending = true;
    else encodeAndSend();
}

// ---------- Fenster ----------

function fillMonitorSelect(select, displays) {
    const selected = storage.get(select.id) || 'auto';
    select.replaceChildren(new Option(AUTO_OPTION_LABEL, 'auto'));
    displays.forEach(d => select.add(new Option(d.label, d.id, false, String(d.id) === String(selected))));
}

function applyWindow(role) {
    const { checkbox, monitor } = ROLES[role];
    storage.set(checkbox, el(checkbox).checked);
    storage.set(monitor, el(monitor).value);
    ipcRenderer.send('output-set', { role, enable: el(checkbox).checked, displayId: el(monitor).value });
    // Neues Fenster bekommt Zustand & letztes Bild vom Main-Prozess; ein frisches Bild schadet nicht
    if (role === 'tafel' && el(checkbox).checked) setTimeout(pushFrame, 300);
    updateDots();
}

function toggleTafelWindow() {
    const box = el(ROLES.tafel.checkbox);
    box.checked = !box.checked;
    applyWindow('tafel');
}

// ---------- Browser-Quelle ----------

function readServerConfig() {
    const port = parseInt(el('gfxServerPort').value, 10);
    return { enabled: el('gfxServerEnabled').checked, port: Number.isInteger(port) ? port : DEFAULT_PORT };
}

function urlButton(url, title) {
    return Object.assign(document.createElement('button'), {
        type: 'button',
        className: 'tally-url',
        textContent: url,
        title: 'Klicken für QR-Code',
        onclick: () => tally.openQr(url, title)
    });
}

function showServerStatus(status) {
    const wasRunning = serverStatus.running;
    serverStatus = status;
    const line = el('gfxServerStatus');
    if (!el('gfxServerEnabled').checked) {
        line.className = 'tally-status';
        line.textContent = 'Aus – Grafiken lassen sich als Browser-Quelle in OBS/vMix oder in einem Browser anzeigen.';
    } else if (status.error) {
        line.className = 'tally-status error';
        line.textContent = `✖ ${status.error}`;
    } else if (status.running) {
        line.className = 'tally-status ok';
        line.textContent = `✔ Läuft auf Port ${status.port} – ${status.clients === 1 ? '1 Quelle' : `${status.clients} Quellen`} verbunden.`;
    } else {
        line.className = 'tally-status';
        line.textContent = 'Startet…';
    }
    el('gfxOpenBtn').disabled = !status.running;
    el('gfxOpenKeyBtn').disabled = !status.running;
    const urls = status.running ? status.urls : [];
    el('gfxServerUrls').replaceChildren(...urls.flatMap(url => [
        urlButton(url, '🌐 Einblendungen (Fill)'),
        urlButton(`${url}?mode=key`, '🔲 Einblendungen (Key)'),
        urlButton(`${url}?mode=tafel`, '🎵 Liedtafel')
    ]));
    if (status.running && !wasRunning) pushFrame();
    updateDots();
}

async function applyServer() {
    try {
        showServerStatus(await ipcRenderer.invoke('graphics-server-configure', readServerConfig()));
    } catch (e) {
        showServerStatus({ running: false, error: e.message, urls: [] });
    }
}

// ---------- Start ----------

// ---------- Chroma-Grün ----------

/** Knopf leuchtet, solange der Key-Hintergrund auf Chroma-Grün steht */
function updateChromaButton() {
    el('chromaGreenBtn').classList.toggle('active', el('bgKeyMode').value === 'green');
}

async function setChromaGreen() {
    settings.setValue(el('bgKeyMode'), 'green');   // speichert und aktualisiert alle Ausgaben
    updateChromaButton();
    if (!el('chromaApplyAtem').checked) return;

    // Zusätzlich den Upstream-Keyer am ATEM auf Chroma mit derselben Farbe stellen
    const button = el('chromaGreenBtn');
    button.disabled = true;
    showStatus('info', 'Stelle den Upstream-Key am ATEM ein…');
    try {
        const message = await ipcRenderer.invoke('atem-set-chroma', {
            ip: el('atemIp').value.trim(),
            keyer: parseInt(el('atemKeyer').value, 10) || 0,
            color: CHROMA_GREEN
        });
        showStatus('success', `✔ ${message}`);
    } catch (e) {
        const text = String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
        showStatus('error', `✖ Hintergrund ist grün, aber der ATEM wurde nicht eingestellt: ${text}`);
    } finally {
        button.disabled = false;
    }
}

/** @param canvas Canvas der Liedtafel */
async function init({ canvas: tafelCanvas }) {
    canvas = tafelCanvas;

    Object.entries(ROLES).forEach(([role, { checkbox, monitor }]) => {
        el(checkbox).addEventListener('change', () => applyWindow(role));
        el(monitor).addEventListener('change', () => applyWindow(role));
    });
    el('toggleFullscreenBtn').addEventListener('click', toggleTafelWindow);
    el('chromaGreenBtn').addEventListener('click', setChromaGreen);
    el('bgKeyMode').addEventListener('input', updateChromaButton);
    updateChromaButton();

    ipcRenderer.on('displays-updated', (e, displays) => {
        Object.values(ROLES).forEach(({ monitor }) => fillMonitorSelect(el(monitor), displays));
    });
    // Fenster per ESC/Doppelklick geschlossen -> Haken synchronisieren
    ipcRenderer.on('output-closed', (e, role) => {
        if (!ROLES[role]) return;
        el(ROLES[role].checkbox).checked = false;
        storage.set(ROLES[role].checkbox, false);
        updateDots();
    });

    el('gfxServerEnabled').addEventListener('change', applyServer);
    el('gfxServerPort').addEventListener('change', applyServer);
    el('gfxOpenBtn').addEventListener('click', () => ipcRenderer.invoke('graphics-open-page', 'fill'));
    el('gfxOpenKeyBtn').addEventListener('click', () => ipcRenderer.invoke('graphics-open-page', 'key'));
    ipcRenderer.on('graphics-server-status', (e, status) => showServerStatus(status));

    try {
        const displays = await ipcRenderer.invoke('get-displays');
        Object.values(ROLES).forEach(({ monitor }) => fillMonitorSelect(el(monitor), displays));
    } catch (e) {
        // ohne Monitorliste bleibt "Automatisch" verfügbar
    }

    // Zuletzt aktive Ausgaben wiederherstellen
    Object.entries(ROLES).forEach(([role, { checkbox }]) => {
        el(checkbox).checked = storage.get(checkbox) === 'true';
        if (el(checkbox).checked) applyWindow(role);
    });
    updateDots();
    await applyServer();
}

module.exports = { init, pushFrame, wantsFrames };
