// Bilder, Logos und Schriften aus dem Asset-Speicher (liegt im Main-Prozess, Dateien im Benutzerordner).
const { ipcRenderer } = require('electron');
const storage = require('../storage');

const ASSET_BASE = 'lt-asset://asset/';

let assets = [];
const listeners = new Set();
const registeredFonts = new Set();
let onFontLoaded = () => {};

function url(asset) {
    return asset ? ASSET_BASE + encodeURIComponent(asset.file) : '';
}

function list(kind) {
    return kind ? assets.filter(a => a.kind === kind) : assets.slice();
}

function get(id) {
    return assets.find(a => a.id === id) || null;
}

/** Fehlermeldung aus dem Main-Prozess ohne "Error invoking remote method …" */
function cleanError(err) {
    return String(err && err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}

// Importierte Schriften im Fenster bekannt machen (für die Tafel auf dem Canvas und die Vorschau)
function registerFonts() {
    list('font').forEach(font => {
        const key = `${font.name}|${font.file}`;
        if (registeredFonts.has(key)) return;
        registeredFonts.add(key);
        new FontFace(font.name, `url("${url(font)}")`).load()
            .then(face => {
                document.fonts.add(face);
                onFontLoaded(font.name);
            })
            .catch(e => console.warn(`Schrift "${font.name}" konnte nicht geladen werden:`, e));
    });
}

/** Füllt eine Bildauswahl; der gespeicherte Wert (localStorage, Schlüssel = id) bleibt erhalten */
function fillSelect(select) {
    const kind = select.dataset.assetSelect || 'image';
    const saved = storage.get(select.id);
    const current = saved !== null ? saved : select.value;
    select.replaceChildren(new Option('– keins –', ''));
    list(kind).forEach(a => select.add(new Option(a.name, a.id)));
    select.value = list(kind).some(a => a.id === current) ? current : '';
}

function fillAllSelects() {
    document.querySelectorAll('select[data-asset-select]').forEach(fillSelect);
}

async function refresh() {
    try {
        assets = await ipcRenderer.invoke('assets-list');
    } catch (e) {
        assets = [];
    }
    registerFonts();
    fillAllSelects();
    listeners.forEach(fn => fn());
}

/**
 * Übernimmt Dateien (z.B. aus einem <input type="file">) in den Speicher.
 * @returns { added: [asset], errors: [text] }
 */
async function addFiles(files, kind) {
    const added = [];
    const errors = [];
    for (const file of Array.from(files || [])) {
        try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            added.push(await ipcRenderer.invoke('assets-add', { name: file.name, kind, bytes }));
        } catch (e) {
            errors.push(`${file.name}: ${cleanError(e)}`);
        }
    }
    await refresh();
    return { added, errors };
}

async function remove(id) {
    await ipcRenderer.invoke('assets-remove', id);
    await refresh();
}

async function exportAll() {
    return ipcRenderer.invoke('assets-export');
}

async function importAll(listToImport) {
    const errors = await ipcRenderer.invoke('assets-import', listToImport);
    await refresh();
    return errors;
}

function onChange(fn) {
    listeners.add(fn);
}

async function init({ onFontReady } = {}) {
    if (onFontReady) onFontLoaded = onFontReady;
    await refresh();
}

module.exports = { init, refresh, list, get, url, addFiles, remove, exportAll, importAll, onChange, fillAllSelects, ASSET_BASE };
