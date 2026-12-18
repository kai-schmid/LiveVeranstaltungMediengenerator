// Minimaler Ersatz für localStorage und document, damit Renderer-Module ohne Browser testbar sind.

class FakeLocalStorage {
    constructor() { this.map = new Map(); }
    getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
    setItem(key, value) { this.map.set(key, String(value)); }
    removeItem(key) { this.map.delete(key); }
    clear() { this.map.clear(); }
}

/** Installiert ein frisches localStorage und liefert es zurück */
function installLocalStorage() {
    const storage = new FakeLocalStorage();
    globalThis.localStorage = storage;
    return storage;
}

/**
 * Installiert ein document, das nur getElementById kennt.
 * @param elements { id: objekt } – die Objekte werden direkt zurückgegeben
 */
function installDocument(elements) {
    globalThis.document = { getElementById: id => elements[id] || null };
}

function uninstall() {
    delete globalThis.localStorage;
    delete globalThis.document;
}

module.exports = { installLocalStorage, installDocument, uninstall };
