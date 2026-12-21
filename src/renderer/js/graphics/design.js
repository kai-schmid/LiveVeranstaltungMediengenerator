// Seite "Design": Vorlagen (eingebaut + eigene), Schriften (importiert + installiert), Farben & Form.
// Ein Design ist einfach die Menge der th…-Einstellungen; Vorlagen setzen diese Werte.
const data = require('./data');
const assets = require('./assets');
const settings = require('../settings');
const { h } = require('./ui');
const { showStatus } = require('../status');

const el = id => document.getElementById(id);

// Einstellungen, die zu einem Design gehören (Element-IDs)
const { OVERLAY_DESIGN } = require('../config');

const BASE_IDS = [
    'thFont', 'thFont2', 'thFontWeight', 'thAccent', 'thBox', 'thBoxOpacity', 'thText', 'thText2',
    'thRadius', 'thScale', 'thMargin', 'thShadow', 'thAnimType', 'thAnimMs'
];

/** IDs des Designs einer Einblendungsart (Stil, Animation, Logo, eigene Farben) */
function overlayIds({ prefix, logo, text }) {
    const names = ['Style', 'Anim', 'Custom', 'Accent', 'Box', 'BoxOpacity'];
    if (logo) names.push('Logo');
    if (text) names.push('Text', 'Text2', 'Font');
    return names.map(n => `th${prefix}${n}`);
}

const THEME_IDS = [...BASE_IDS, ...Object.values(OVERLAY_DESIGN).flatMap(overlayIds)];

/** Stile je Einblendungsart für eine Vorlage; eigene Farben je Art werden zurückgesetzt */
function overlayStyles(lt, tk, tm, ms, img) {
    const values = { thLtStyle: lt, thTkStyle: tk, thTmStyle: tm, thMsStyle: ms, thImgStyle: img };
    Object.values(OVERLAY_DESIGN).forEach(({ prefix }) => {
        values[`th${prefix}Anim`] = '';
        values[`th${prefix}Custom`] = 'false';
    });
    return values;
}

const BUILTIN_THEMES = [
    {
        id: 'builtin:blue', name: 'Standard (Blau)',
        values: { thFont: 'Segoe UI', thFont2: 'Segoe UI', thFontWeight: '700', thAccent: '#0288d1', thBox: '#101820', thBoxOpacity: '80', thText: '#ffffff', thText2: '#d6e4ee', thRadius: '6', thShadow: 'true', thAnimType: 'slide', thAnimMs: '500', ...overlayStyles('bar', 'bar', 'box', 'bar', 'shadow') }
    },
    {
        id: 'builtin:church', name: 'Kirche (Bordeaux & Gold)',
        values: { thFont: 'Georgia', thFont2: 'Georgia', thFontWeight: '700', thAccent: '#c9a227', thBox: '#4a0e1c', thBoxOpacity: '90', thText: '#fff8e7', thText2: '#f0d98a', thRadius: '2', thShadow: 'true', thAnimType: 'fade', thAnimMs: '700', ...overlayStyles('split', 'bar', 'split', 'split', 'frame') }
    },
    {
        id: 'builtin:light', name: 'Hell & schlicht',
        values: { thFont: 'Segoe UI', thFont2: 'Segoe UI', thFontWeight: '600', thAccent: '#2e7d32', thBox: '#ffffff', thBoxOpacity: '92', thText: '#1b1b1b', thText2: '#4a4a4a', thRadius: '12', thShadow: 'true', thAnimType: 'slide', thAnimMs: '450', ...overlayStyles('bar', 'float', 'boxonly', 'box', 'shadow') }
    },
    {
        id: 'builtin:minimal', name: 'Minimal (nur Text)',
        values: { thFont: 'Segoe UI', thFont2: 'Segoe UI', thFontWeight: '700', thAccent: '#ffffff', thBox: '#000000', thBoxOpacity: '0', thText: '#ffffff', thText2: '#eeeeee', thRadius: '0', thShadow: 'true', thAnimType: 'wipe', thAnimMs: '600', ...overlayStyles('line', 'plain', 'line', 'line', 'plain') }
    }
];

// Gängige Schriften, die auf den meisten Windows-Rechnern vorhanden sind
const COMMON_FONTS = [
    'Arial', 'Arial Black', 'Bahnschrift', 'Calibri', 'Cambria', 'Candara', 'Century Gothic', 'Comic Sans MS',
    'Consolas', 'Constantia', 'Corbel', 'Franklin Gothic Medium', 'Garamond', 'Georgia', 'Impact',
    'Lucida Sans Unicode', 'Palatino Linotype', 'Segoe Print', 'Segoe Script', 'Segoe UI', 'Tahoma',
    'Times New Roman', 'Trebuchet MS', 'Verdana'
];

let systemFonts = [];

// ---------- Vorlagen ----------

function allThemes() {
    return [...BUILTIN_THEMES, ...data.get().themes];
}

function currentValues() {
    const values = {};
    THEME_IDS.forEach(id => {
        const node = el(id);
        values[id] = node.type === 'checkbox' ? String(node.checked) : node.value;
    });
    return values;
}

// Die Haken "Eigene Farben" zuletzt setzen: das Ändern einer Farbe hakt sie sonst automatisch an (data-enables)
const APPLY_ORDER = [...THEME_IDS.filter(id => !id.endsWith('Custom')), ...THEME_IDS.filter(id => id.endsWith('Custom'))];

function applyValues(values) {
    APPLY_ORDER.forEach(id => {
        if (Object.prototype.hasOwnProperty.call(values, id)) settings.setValue(el(id), values[id]);
    });
}

function fillPresetSelect(selectedId) {
    const select = el('themePreset');
    const keep = selectedId || select.value;
    select.replaceChildren();
    const builtin = document.createElement('optgroup');
    builtin.label = 'Eingebaut';
    BUILTIN_THEMES.forEach(t => builtin.appendChild(new Option(t.name, t.id)));
    select.appendChild(builtin);
    if (data.get().themes.length) {
        const own = document.createElement('optgroup');
        own.label = 'Eigene';
        data.get().themes.forEach(t => own.appendChild(new Option(t.name, t.id)));
        select.appendChild(own);
    }
    if (allThemes().some(t => t.id === keep)) select.value = keep;
    el('themeDeleteBtn').disabled = select.value.startsWith('builtin:');
}

function saveTheme() {
    const name = el('themeName').value.trim();
    if (!name) {
        showStatus('error', '✖ Bitte einen Namen für das Design eingeben.');
        el('themeName').focus();
        return;
    }
    const themes = data.get().themes;
    const existing = themes.find(t => t.name.toLowerCase() === name.toLowerCase());
    if (existing) {
        existing.values = currentValues();
    } else {
        themes.push({ id: data.uid(), name, values: currentValues() });
    }
    data.changed();
    fillPresetSelect((existing || themes[themes.length - 1]).id);
    el('themeName').value = '';
    showStatus('success', `✔ Design „${name}“ gespeichert.`);
}

function loadTheme() {
    const theme = allThemes().find(t => t.id === el('themePreset').value);
    if (!theme) return;
    applyValues(theme.values);
    showStatus('success', `✔ Design „${theme.name}“ geladen.`);
}

function deleteTheme() {
    const id = el('themePreset').value;
    const theme = data.get().themes.find(t => t.id === id);
    if (!theme || !confirm(`Design „${theme.name}“ löschen?`)) return;
    data.get().themes = data.get().themes.filter(t => t.id !== id);
    data.changed();
    fillPresetSelect();
}

function exportTheme() {
    const payload = { format: 'liedertafel-design', formatVersion: 1, values: currentValues() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.download = 'Liedertafel-Design.json';
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function importTheme(file) {
    try {
        const payload = JSON.parse(await file.text());
        if (!payload || payload.format !== 'liedertafel-design' || typeof payload.values !== 'object') {
            throw new Error('Keine Liedertafel-Design-Datei.');
        }
        const values = {};
        THEME_IDS.forEach(id => {
            if (payload.values[id] !== undefined) values[id] = String(payload.values[id]);
        });
        applyValues(values);
        showStatus('success', '✔ Design übernommen. Zum Behalten unter einem Namen speichern.');
    } catch (e) {
        showStatus('error', `✖ Design-Import fehlgeschlagen: ${e.message}`);
    }
}

// ---------- Schriften ----------

function fillFontList() {
    const imported = assets.list('font').map(a => a.name);
    const names = [...new Set([...imported, ...COMMON_FONTS, ...systemFonts])].sort((a, b) => a.localeCompare(b, 'de'));
    el('fontList').replaceChildren(...names.map(name => new Option(name, name)));

    el('fontList-chips').replaceChildren(...assets.list('font').map(font => h('span', { class: 'chip', title: `${font.name} (importiert)` },
        h('span', { textContent: font.name, style: `font-family: "${font.name.replace(/"/g, '')}"` }),
        h('button', {
            textContent: '✕',
            title: 'Schrift löschen',
            onClick: async () => {
                if (!confirm(`Schrift „${font.name}“ löschen?`)) return;
                await assets.remove(font.id);
            }
        })
    )));
}

/** Installierte Schriften abfragen – braucht einen Klick des Benutzers (Vorgabe des Browsers) */
async function loadSystemFonts() {
    if (typeof window.queryLocalFonts !== 'function') {
        showStatus('error', '✖ Die Liste installierter Schriften ist hier nicht verfügbar – Schriftnamen lassen sich aber direkt eintippen.');
        return;
    }
    try {
        const fonts = await window.queryLocalFonts();
        systemFonts = [...new Set(fonts.map(f => f.family))];
        fillFontList();
        showStatus('success', `✔ ${systemFonts.length} installierte Schriften gefunden – in den Schriftfeldern auswählbar.`);
    } catch (e) {
        showStatus('error', `✖ Schriften konnten nicht gelesen werden: ${e.message}`);
    }
}

async function addFonts(files) {
    const { added, errors } = await assets.addFiles(files, 'font');
    if (errors.length) showStatus('error', `✖ ${errors.join(' · ')}`);
    else if (added.length) showStatus('success', `✔ Schrift ${added.map(a => `„${a.name}“`).join(', ')} importiert – jetzt in den Schriftfeldern wählbar.`);
}

function init() {
    fillPresetSelect();
    el('themePreset').addEventListener('change', () => fillPresetSelect());
    el('themeLoadBtn').addEventListener('click', loadTheme);
    el('themeSaveBtn').addEventListener('click', saveTheme);
    el('themeName').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveTheme(); });
    el('themeDeleteBtn').addEventListener('click', deleteTheme);
    el('themeExportBtn').addEventListener('click', exportTheme);
    const themeInput = el('themeInput');
    el('themeImportBtn').addEventListener('click', () => themeInput.click());
    themeInput.addEventListener('change', async () => {
        const file = themeInput.files[0];
        themeInput.value = '';
        if (file) await importTheme(file);
    });

    const fontInput = el('fontInput');
    el('fontAddBtn').addEventListener('click', () => fontInput.click());
    fontInput.addEventListener('change', async () => {
        const files = [...fontInput.files];
        fontInput.value = '';
        if (files.length) await addFonts(files);
    });
    el('fontSystemBtn').addEventListener('click', loadSystemFonts);

    assets.onChange(fillFontList);
    data.onChange(() => fillPresetSelect());
    fillFontList();
}

module.exports = { init, THEME_IDS, BUILTIN_THEMES };
