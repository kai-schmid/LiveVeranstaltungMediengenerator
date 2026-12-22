// Einstellungen und Statusanzeige der Tally-Licht-Website (der Server läuft im Main-Prozess).
// Ein Klick auf eine Adresse zeigt sie als QR-Code zum Abscannen mit Handy/Tablet.
const { ipcRenderer, clipboard } = require('electron');
const QRCode = require('qrcode');

const DEFAULT_PORT = 8090;
const QR_SIZE_PX = 520;   // doppelte Anzeigegröße -> scharf auf hochauflösenden Bildschirmen
const el = id => document.getElementById(id);

/** QR-Code als PNG-Data-URL (schwarz auf weiß, mit Ruhezone, damit jede Kamera-App ihn erkennt) */
function qrDataUrl(text) {
    return QRCode.toDataURL(text, {
        width: QR_SIZE_PX,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#ffffff' }
    });
}

// ---------- QR-Dialog ----------

let qrUrl = null;

async function openQr(url, title = '📱 Tally-Licht auf Handy/Tablet öffnen') {
    qrUrl = url;
    el('qrTitle').textContent = title;
    el('qrUrl').textContent = url;
    el('qrCopyBtn').textContent = '📋 Adresse kopieren';
    el('qrImage').src = await qrDataUrl(url);
    el('qrModal').classList.add('show');
    el('qrCloseBtn').focus();
}

function closeQr() {
    qrUrl = null;
    el('qrModal').classList.remove('show');
}

function initQrDialog() {
    const modal = el('qrModal');
    el('qrCloseBtn').addEventListener('click', closeQr);
    modal.addEventListener('mousedown', (e) => {
        if (e.target === modal) closeQr();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('show')) closeQr();
    });
    el('qrCopyBtn').addEventListener('click', () => {
        if (!qrUrl) return;
        clipboard.writeText(qrUrl);
        el('qrCopyBtn').textContent = '✔ Kopiert';
    });
}

function readConfig() {
    const port = parseInt(el('tallyPort').value, 10);
    return {
        enabled: el('tallyEnabled').checked,
        port: Number.isInteger(port) ? port : DEFAULT_PORT,
        ip: el('atemIp').value.trim()
    };
}

/** Text und Farbe der Statuszeile */
function describeStatus(status, enabled) {
    if (!enabled) return { cls: '', text: 'Aus – Handys/Tablets im selben Netz können die Seite als Tally-Licht nutzen.' };
    if (status.error) return { cls: 'error', text: `✖ ${status.error}` };
    if (!status.running) return { cls: '', text: 'Startet…' };

    const devices = status.clients === 1 ? '1 Gerät verbunden' : `${status.clients} Geräte verbunden`;
    if (!status.atemIp) return { cls: 'warn', text: `Läuft auf Port ${status.port} – bitte ATEM IP-Adresse eintragen. ${devices}.` };
    if (!status.atemConnected) return { cls: 'warn', text: `Läuft auf Port ${status.port} – verbinde mit ATEM ${status.atemIp}… ${devices}.` };
    return { cls: 'ok', text: `✔ Läuft – ATEM ${status.atemIp} verbunden, ${status.inputCount} Eingänge. ${devices}.` };
}

function showStatus(status) {
    const { cls, text } = describeStatus(status, el('tallyEnabled').checked);
    const line = el('tallyStatus');
    line.className = `tally-status ${cls}`;
    line.textContent = text;

    el('tallyOpenBtn').disabled = !status.running;
    const urls = status.running ? status.urls : [];
    el('tallyUrls').replaceChildren(...urls.map(url => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'tally-url';
        button.textContent = url;
        button.title = 'Klicken für QR-Code zum Scannen mit Handy/Tablet';
        button.addEventListener('click', () => openQr(url));
        return button;
    }));

    // Adresse gilt nicht mehr (Server aus, Port geändert)? Dann QR-Code nicht weiter anzeigen
    if (qrUrl && !urls.includes(qrUrl)) closeQr();
}

async function apply() {
    try {
        showStatus(await ipcRenderer.invoke('tally-configure', readConfig()));
    } catch (e) {
        showStatus({ running: false, error: e.message, urls: [] });
    }
}

function init() {
    // "change" statt "input": erst reagieren, wenn die Eingabe fertig ist (z.B. IP vollständig getippt)
    el('tallyEnabled').addEventListener('change', apply);
    el('tallyPort').addEventListener('change', apply);
    el('atemIp').addEventListener('change', apply);
    el('tallyOpenBtn').addEventListener('click', () => ipcRenderer.invoke('tally-open-page'));
    initQrDialog();

    ipcRenderer.on('tally-status', (event, status) => showStatus(status));
    apply();
}

module.exports = { init, apply, describeStatus, qrDataUrl, openQr };
