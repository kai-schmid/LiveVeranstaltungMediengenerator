// Ablage für Bilder, Logos und Schriften im Benutzerordner der App (statt Base64 im localStorage).
// Jede Datei bekommt eine zufällige Kennung als Namen; die Liste steht in index.json.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const KINDS = {
    image: { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' },
    font: { ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' }
};
const MAX_BYTES = 50 * 1024 * 1024;
const ID_PATTERN = /^[a-f0-9]{16}$/;
const FILE_PATTERN = /^([a-f0-9]{16})\.([a-z0-9]{2,5})$/;

function extensionOf(name) {
    const m = /\.([a-z0-9]{2,5})$/i.exec(String(name || ''));
    return m ? m[1].toLowerCase() : '';
}

/** Lesbarer Name ohne Pfad und Endung, z.B. für die Schriftfamilie */
function baseName(name) {
    return String(name || '').replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '').trim() || 'Datei';
}

function mimeOf(file) {
    const ext = extensionOf(file);
    for (const kind of Object.values(KINDS)) {
        if (kind[ext]) return kind[ext];
    }
    return 'application/octet-stream';
}

class AssetStore {
    constructor(dir) {
        this.dir = dir;
        this.indexFile = path.join(dir, 'index.json');
        this.items = [];
        this.load();
    }

    load() {
        fs.mkdirSync(this.dir, { recursive: true });
        try {
            const data = JSON.parse(fs.readFileSync(this.indexFile, 'utf8'));
            this.items = Array.isArray(data) ? data.filter(a => a && ID_PATTERN.test(a.id) && FILE_PATTERN.test(a.file)) : [];
        } catch (e) {
            this.items = [];
        }
    }

    saveIndex() {
        const tmp = `${this.indexFile}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(this.items, null, 2));
        fs.renameSync(tmp, this.indexFile);
    }

    list() {
        return this.items.map(a => ({ ...a }));
    }

    get(id) {
        return this.items.find(a => a.id === id) || null;
    }

    /**
     * Legt eine Datei an.
     * @param { name, kind: 'image'|'font', bytes: Uint8Array|Buffer, id?: vorgegebene Kennung (Import) }
     */
    add({ name, kind, bytes, id }) {
        const allowed = KINDS[kind];
        if (!allowed) throw new Error(`Unbekannte Dateiart "${kind}".`);
        const ext = extensionOf(name);
        if (!allowed[ext]) {
            throw new Error(`Dateityp ".${ext || '?'}" wird nicht unterstützt (erlaubt: ${Object.keys(allowed).join(', ')}).`);
        }
        const buffer = Buffer.from(bytes || []);
        if (buffer.length === 0) throw new Error('Datei ist leer.');
        if (buffer.length > MAX_BYTES) throw new Error('Datei ist zu groß (max. 50 MB).');

        const assetId = id && ID_PATTERN.test(id) ? id : crypto.randomBytes(8).toString('hex');
        if (this.get(assetId)) this.remove(assetId);
        const file = `${assetId}.${ext}`;
        fs.writeFileSync(path.join(this.dir, file), buffer);
        const asset = { id: assetId, kind, name: baseName(name), file, size: buffer.length };
        this.items.push(asset);
        this.saveIndex();
        return { ...asset };
    }

    rename(id, name) {
        const asset = this.get(id);
        if (!asset) return null;
        asset.name = baseName(`${name}.x`);
        this.saveIndex();
        return { ...asset };
    }

    remove(id) {
        const asset = this.get(id);
        if (!asset) return false;
        this.items = this.items.filter(a => a.id !== id);
        try {
            fs.unlinkSync(path.join(this.dir, asset.file));
        } catch (e) {
            // Datei fehlt schon – egal
        }
        this.saveIndex();
        return true;
    }

    /** Pfad zu einer Datei aus der Liste – null bei allem anderen (kein freier Dateizugriff) */
    resolveFile(file) {
        if (!FILE_PATTERN.test(String(file || ''))) return null;
        if (!this.items.some(a => a.file === file)) return null;
        return path.join(this.dir, file);
    }

    /** Für die Sicherung: alle Dateien mit Inhalt als Base64 */
    exportAll() {
        return this.items.map(a => {
            let data = null;
            try {
                data = fs.readFileSync(path.join(this.dir, a.file)).toString('base64');
            } catch (e) {
                data = null;
            }
            return { id: a.id, kind: a.kind, name: a.name, ext: extensionOf(a.file), data };
        }).filter(a => a.data);
    }

    /** Übernimmt Dateien aus einer Sicherung (gleiche Kennung = ersetzen) */
    importAll(list) {
        const errors = [];
        (Array.isArray(list) ? list : []).forEach(a => {
            try {
                this.add({ id: a.id, kind: a.kind, name: `${a.name}.${a.ext}`, bytes: Buffer.from(String(a.data || ''), 'base64') });
            } catch (e) {
                errors.push(`${a && a.name}: ${e.message}`);
            }
        });
        return errors;
    }
}

module.exports = { AssetStore, mimeOf, extensionOf, baseName, KINDS };
