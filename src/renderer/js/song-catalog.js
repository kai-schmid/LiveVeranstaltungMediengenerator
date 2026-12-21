// Liedverzeichnis: Nummer -> Titel, z.B. aus einer CSV mit dem Gesangbuch-Inhaltsverzeichnis.
// Beim Eintippen einer Liednummer wird der Titel automatisch ergänzt.
const storage = require('./storage');

const STORAGE_KEY = 'songCatalog';

/** Vergleichsschlüssel: "EG 104", "eg104" und " 104 " passen jeweils zueinander */
function normalizeNumber(nr) {
    return String(nr || '').toLowerCase().replace(/\s+/g, '');
}

function unquote(text) {
    const t = text.trim();
    return t.length >= 2 && t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1).replace(/""/g, '"').trim() : t;
}

/**
 * Liest Zeilen "Nummer;Titel" (auch Komma oder Tab als Trenner, Titel darf Kommas enthalten,
 * wenn er in Anführungszeichen steht oder ";"/Tab trennt). Kopfzeilen wie "Nr;Titel" werden übersprungen.
 * @returns { [normalisierteNummer]: { nr, title } }
 */
function parseCatalogCsv(text) {
    const result = {};
    String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).forEach(line => {
        if (!line.trim()) return;
        const sep = line.includes(';') ? ';' : line.includes('\t') ? '\t' : ',';
        const index = line.indexOf(sep);
        if (index < 0) return;
        const nr = unquote(line.slice(0, index));
        const title = unquote(line.slice(index + 1)).replace(new RegExp(`\\${sep}+$`), '').trim();
        if (!nr || !title || !/\d/.test(nr)) return;   // Kopfzeile oder unvollständig
        result[normalizeNumber(nr)] = { nr, title };
    });
    return result;
}

let catalog = {};

function load() {
    const saved = storage.getJson(STORAGE_KEY, {});
    catalog = saved && typeof saved === 'object' ? saved : {};
}

function setCatalog(next) {
    catalog = next || {};
    return storage.set(STORAGE_KEY, JSON.stringify(catalog));
}

function lookup(nr) {
    const entry = catalog[normalizeNumber(nr)];
    return entry ? entry.title : '';
}

function size() {
    return Object.keys(catalog).length;
}

function exportCatalog() {
    return { ...catalog };
}

module.exports = { parseCatalogCsv, normalizeNumber, load, setCatalog, lookup, size, exportCatalog };
