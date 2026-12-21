// Export/Import aller Einstellungen, der Liederliste, der Grafik-Einträge und aller Bilder/Schriften als JSON-Datei.
//
// Dateiformat:
// {
//   "format": "atem-liedertafel-settings",
//   "formatVersion": 2,            <- bei inkompatiblen Änderungen erhöhen (1 = ohne Grafiken/Assets, weiter lesbar)
//   "appVersion": "1.0.0",
//   "exportedAt": "2026-11-15T10:00:00.000Z",
//   "settings": { "<element-id>": "<wert>", ... },
//   "songs": [ { "nr": "104", "color": "transparent", "str": "1-3" }, ... ],
//   "images": { "background": "data:image/png;base64,..." | null, "texture": ... | null },
//   "graphics": { lowerThirds, tickerItems, messages, logos, themes, timerRuntime },   (ab Version 2)
//   "songCatalog": { "<nr>": { nr, title } },                                          (ab Version 2)
//   "assets": [ { id, kind: "image"|"font", name, ext, data: "<base64>" } ]             (ab Version 2)
// }
const settings = require('./settings');
const songs = require('./songs');
const imageStore = require('./images');
const graphicsData = require('./graphics/data');
const assets = require('./graphics/assets');
const catalog = require('./song-catalog');
const { runMigrations } = require('./migrations');
const { showStatus } = require('./status');
const { version: APP_VERSION } = require('../../../package.json');

const FORMAT = 'atem-liedertafel-settings';
const FORMAT_VERSION = 2;
const IMAGE_KEYS = ['background', 'texture'];
const ASSET_ID = /^[a-f0-9]{16}$/;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

let onImported = () => {};

async function buildBackup() {
    return {
        format: FORMAT,
        formatVersion: FORMAT_VERSION,
        appVersion: APP_VERSION,
        exportedAt: new Date().toISOString(),
        settings: settings.exportValues(),
        songs: songs.exportSongs(),
        images: {
            background: imageStore.dataUrls.background,
            texture: imageStore.dataUrls.texture
        },
        graphics: graphicsData.exportData(),
        songCatalog: catalog.exportCatalog(),
        assets: await assets.exportAll()
    };
}

function downloadJson(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportBackup() {
    try {
        downloadJson(await buildBackup(), `Liedertafel-Einstellungen_${new Date().toISOString().slice(0, 10)}.json`);
        showStatus('success', '✔ Einstellungen inkl. Grafiken, Bilder & Schriften exportiert.');
    } catch (e) {
        showStatus('error', '✖ Export fehlgeschlagen: ' + e.message);
    }
}

function validateAssets(list) {
    if (list === undefined) return;
    if (!Array.isArray(list)) throw new Error('Ungültige Liste der Bilder/Schriften.');
    list.forEach((a, i) => {
        const ok = a && typeof a === 'object'
            && ASSET_ID.test(String(a.id))
            && (a.kind === 'image' || a.kind === 'font')
            && typeof a.name === 'string'
            && /^[a-z0-9]{2,5}$/.test(String(a.ext))
            && typeof a.data === 'string' && BASE64.test(a.data);
        if (!ok) throw new Error(`Ungültige Bild-/Schriftdaten (Eintrag ${i + 1}).`);
    });
}

function validate(data) {
    if (!data || typeof data !== 'object' || data.format !== FORMAT) {
        throw new Error('Keine Liedertafel-Einstellungsdatei.');
    }
    if (!Number.isInteger(data.formatVersion) || data.formatVersion < 1) {
        throw new Error('Datei hat keine gültige Versionsnummer.');
    }
    if (data.formatVersion > FORMAT_VERSION) {
        throw new Error(`Datei hat Format-Version ${data.formatVersion}, diese App kann nur bis Version ${FORMAT_VERSION} lesen. Bitte App aktualisieren.`);
    }
    // Bilder vorab prüfen, damit ein fehlerhafter Import nichts halb übernimmt
    const imgs = data.images || {};
    for (const key of IMAGE_KEYS) {
        if (key in imgs && imgs[key] !== null && !imageStore.isImageDataUrl(imgs[key])) {
            throw new Error(`Ungültige Bilddaten für "${key}".`);
        }
    }
    if (data.graphics !== undefined && (data.graphics === null || typeof data.graphics !== 'object')) {
        throw new Error('Ungültige Grafik-Daten.');
    }
    if (data.songCatalog !== undefined && (data.songCatalog === null || typeof data.songCatalog !== 'object')) {
        throw new Error('Ungültiges Liedverzeichnis.');
    }
    validateAssets(data.assets);
    // Version 1 hat einfach keine Grafiken/Assets – die fehlenden Teile bleiben unverändert
    return data;
}

// Fehlende Teile in der Datei lassen den aktuellen Stand unverändert
async function applyBackup(data) {
    // Zuerst Bilder & Schriften, damit gespeicherte Bild-Auswahlen in den Einstellungen ihre Option finden
    const assetErrors = Array.isArray(data.assets) ? await assets.importAll(data.assets) : [];

    if (data.settings && typeof data.settings === 'object') settings.importValues(data.settings);
    runMigrations();
    settings.reload();

    assets.fillAllSelects();

    if (data.songCatalog) catalog.setCatalog(data.songCatalog);
    if (Array.isArray(data.songs)) songs.importSongs(data.songs);
    if (data.graphics) graphicsData.importData(data.graphics);

    const notStored = [];
    if (data.images && typeof data.images === 'object') {
        for (const key of IMAGE_KEYS) {
            if (!(key in data.images)) continue;
            const stored = await imageStore.setImage(key, data.images[key]);
            if (!stored) notStored.push(key === 'background' ? 'Hintergrund' : 'Holz-Textur');
        }
    }

    onImported();
    return { notStored, assetErrors };
}

async function importBackup(file) {
    try {
        let data;
        try {
            data = JSON.parse(await file.text());
        } catch (e) {
            throw new Error('Datei ist kein gültiges JSON.');
        }
        const { notStored, assetErrors } = await applyBackup(validate(data));
        if (assetErrors.length) {
            showStatus('error', `✖ Importiert, aber nicht alle Dateien übernommen: ${assetErrors.join(' · ')}`);
        } else if (notStored.length) {
            showStatus('info', `✔ Importiert – Bild (${notStored.join(', ')}) zu groß zum dauerhaften Speichern, bleibt nur bis zum Neustart.`);
        } else {
            showStatus('success', `✔ Einstellungen importiert (Format-Version ${data.formatVersion}, exportiert mit App ${data.appVersion || '?'}).`);
        }
    } catch (err) {
        showStatus('error', '✖ Import fehlgeschlagen: ' + err.message);
    }
}

function init({ onImported: callback }) {
    onImported = callback;
    const input = document.getElementById('backupInput');

    document.getElementById('exportBackupBtn').addEventListener('click', exportBackup);
    document.getElementById('importBackupBtn').addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
        const file = input.files[0];
        input.value = '';   // gleiche Datei erneut wählbar
        if (file) await importBackup(file);
    });
}

module.exports = { init, validate, buildBackup, applyBackup, FORMAT, FORMAT_VERSION };
