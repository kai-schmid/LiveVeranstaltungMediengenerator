// Einträge der Grafik-Seiten (Bauchbinden, Ticker-Meldungen, Nachrichten, Logos, Design-Vorlagen, Timer-Laufzustand).
// Die Einträge werden gespeichert; was gerade eingeblendet ist ("live"), bewusst nicht –
// nach einem Neustart ist nichts überraschend auf Sendung (außer Logos und Liedtafel, die man dauerhaft zeigt).
const storage = require('../storage');

const STORAGE_KEY = 'graphicsData';

let counter = 0;
function uid() {
    counter = (counter + 1) % 1296;
    return Date.now().toString(36) + counter.toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 6);
}

function defaults() {
    return {
        lowerThirds: [
            { id: uid(), line1: 'Max Mustermann', line2: 'Pfarrer' },
            { id: uid(), line1: 'Herzlich willkommen', line2: 'zum Gottesdienst' }
        ],
        tickerItems: [
            { id: uid(), text: 'Herzlich willkommen zum Gottesdienst!', enabled: true },
            { id: uid(), text: 'Im Anschluss laden wir herzlich zum Kirchenkaffee ein.', enabled: true }
        ],
        messages: [
            { id: uid(), title: 'Herzlich willkommen', text: 'Schön, dass Sie heute dabei sind!' },
            { id: uid(), title: 'Kollekte', text: 'Die heutige Kollekte ist bestimmt für …' }
        ],
        logos: [],          // { id, assetId, position, size, opacity, visible }
        themes: [],         // { id, name, values: { <element-id>: wert } }
        timerRuntime: { running: false, startedAt: 0, accumulatedMs: 0 }
    };
}

const arrayOr = (value, fallback) => (Array.isArray(value) ? value : fallback);
const str = v => String(v ?? '');

/** Bringt geladene/importierte Daten in eine sichere Form (fehlende Teile = Standard) */
function sanitize(raw) {
    const d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    const withId = item => (item && typeof item === 'object' ? { ...item, id: str(item.id) || uid() } : null);
    return {
        lowerThirds: arrayOr(raw.lowerThirds, d.lowerThirds).map(withId).filter(Boolean)
            .map(i => ({ id: i.id, line1: str(i.line1), line2: str(i.line2), icon: str(i.icon) })),
        tickerItems: arrayOr(raw.tickerItems, d.tickerItems).map(withId).filter(Boolean)
            .map(i => ({ id: i.id, text: str(i.text), enabled: i.enabled !== false })),
        messages: arrayOr(raw.messages, d.messages).map(withId).filter(Boolean)
            .map(i => ({ id: i.id, title: str(i.title), text: str(i.text) })),
        logos: arrayOr(raw.logos, []).map(withId).filter(Boolean)
            .map(i => ({
                id: i.id,
                assetId: str(i.assetId),
                position: str(i.position) || 'tr',
                size: Number(i.size) || 12,
                opacity: Number.isFinite(Number(i.opacity)) ? Number(i.opacity) : 100,
                visible: !!i.visible
            })),
        themes: arrayOr(raw.themes, []).filter(t => t && typeof t === 'object' && t.values && typeof t.values === 'object')
            .map(t => ({ id: str(t.id) || uid(), name: str(t.name) || 'Design', values: { ...t.values } })),
        timerRuntime: {
            running: !!(raw.timerRuntime && raw.timerRuntime.running),
            startedAt: Number(raw.timerRuntime && raw.timerRuntime.startedAt) || 0,
            accumulatedMs: Number(raw.timerRuntime && raw.timerRuntime.accumulatedMs) || 0
        }
    };
}

let data = defaults();
const live = { lowerThird: null, ticker: false, timer: false, message: null, image: null };
const listeners = new Set();

function load() {
    data = sanitize(storage.getJson(STORAGE_KEY, null));
}

function save() {
    storage.set(STORAGE_KEY, JSON.stringify(data));
}

/** Nach jeder Änderung: speichern und alle Ansichten/Ausgaben aktualisieren */
function changed() {
    save();
    listeners.forEach(fn => fn());
}

/** Nur der Live-Zustand hat sich geändert (nichts zu speichern) */
function liveChanged() {
    listeners.forEach(fn => fn());
}

function onChange(fn) {
    listeners.add(fn);
}

function get() {
    return data;
}

/** Alles Vorübergehende ausblenden (Logos und Liedtafel bleiben) */
function hideAll() {
    live.lowerThird = null;
    live.ticker = false;
    live.timer = false;
    live.message = null;
    live.image = null;
    liveChanged();
}

function exportData() {
    return JSON.parse(JSON.stringify(data));
}

function importData(raw) {
    data = sanitize(raw);
    hideAll();
    changed();
}

function moveItem(list, id, delta) {
    const index = list.findIndex(i => i.id === id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= list.length) return false;
    const [item] = list.splice(index, 1);
    list.splice(target, 0, item);
    return true;
}

module.exports = { load, save, changed, liveChanged, onChange, get, live, hideAll, exportData, importData, sanitize, uid, moveItem };
