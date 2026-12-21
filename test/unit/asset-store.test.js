const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { AssetStore, baseName } = require('../../src/main/assets/asset-store');

const PNG = Buffer.from('89504e470d0a1a0a', 'hex');

describe('Asset-Speicher', () => {
    let dir;
    beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lt-assets-')); });
    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    test('legt Bilder und Schriften an und findet sie nach Neustart wieder', () => {
        const store = new AssetStore(dir);
        const img = store.add({ name: 'C:\\Bilder\\Logo Gemeinde.PNG', kind: 'image', bytes: PNG });
        const font = store.add({ name: 'Hausschrift.woff2', kind: 'font', bytes: Buffer.from('wOF2') });
        assert.match(img.id, /^[a-f0-9]{16}$/);
        assert.equal(img.name, 'Logo Gemeinde');
        assert.equal(img.file, `${img.id}.png`);
        assert.equal(font.kind, 'font');

        const reopened = new AssetStore(dir);
        assert.deepEqual(reopened.list().map(a => a.name), ['Logo Gemeinde', 'Hausschrift']);
        assert.deepEqual(fs.readFileSync(reopened.resolveFile(img.file)), PNG);
    });

    test('lehnt falsche Dateitypen, leere und unbekannte Arten ab', () => {
        const store = new AssetStore(dir);
        assert.throws(() => store.add({ name: 'virus.exe', kind: 'image', bytes: PNG }), /nicht unterstützt/);
        assert.throws(() => store.add({ name: 'bild.png', kind: 'font', bytes: PNG }), /nicht unterstützt/);
        assert.throws(() => store.add({ name: 'bild.png', kind: 'video', bytes: PNG }), /Unbekannte/);
        assert.throws(() => store.add({ name: 'leer.png', kind: 'image', bytes: Buffer.alloc(0) }), /leer/);
    });

    test('gibt nur Dateien aus der Liste heraus (kein Pfad-Trick)', () => {
        const store = new AssetStore(dir);
        const img = store.add({ name: 'a.png', kind: 'image', bytes: PNG });
        assert.ok(store.resolveFile(img.file));
        assert.equal(store.resolveFile('../index.json'), null);
        assert.equal(store.resolveFile('index.json'), null);
        assert.equal(store.resolveFile('0000000000000000.png'), null);
        assert.equal(store.resolveFile(`${img.file}/../../x`), null);
    });

    test('Löschen entfernt Eintrag und Datei', () => {
        const store = new AssetStore(dir);
        const img = store.add({ name: 'a.png', kind: 'image', bytes: PNG });
        assert.equal(store.remove(img.id), true);
        assert.equal(store.list().length, 0);
        assert.equal(fs.existsSync(path.join(dir, img.file)), false);
        assert.equal(store.remove(img.id), false);
    });

    test('Export und Import behalten die Kennungen', () => {
        const source = new AssetStore(dir);
        const img = source.add({ name: 'a.png', kind: 'image', bytes: PNG });
        const exported = source.exportAll();
        assert.deepEqual(exported.map(a => [a.id, a.ext, a.data]), [[img.id, 'png', PNG.toString('base64')]]);

        const otherDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lt-assets-'));
        try {
            const target = new AssetStore(otherDir);
            assert.deepEqual(target.importAll([...exported, { id: 'x', kind: 'image', name: 'b', ext: 'exe', data: 'AA==' }]).length, 1);
            assert.equal(target.get(img.id).name, 'a');
            // erneuter Import ersetzt statt zu verdoppeln
            target.importAll(exported);
            assert.equal(target.list().length, 1);
        } finally {
            fs.rmSync(otherDir, { recursive: true, force: true });
        }
    });

    test('Dateinamen werden zu lesbaren Namen', () => {
        assert.equal(baseName('/x/y/Mein Logo.final.svg'), 'Mein Logo.final');
        assert.equal(baseName(''), 'Datei');
    });
});
