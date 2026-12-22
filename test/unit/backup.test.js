const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { validate, FORMAT, FORMAT_VERSION } = require('../../src/renderer/js/backup');

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

function backup(overrides = {}) {
    return {
        format: FORMAT,
        formatVersion: FORMAT_VERSION,
        appVersion: '0.1.0',
        settings: { boardStyle: 'spruce' },
        songs: [{ nr: '104', color: 'transparent', str: '1-3' }],
        images: { background: PNG, texture: null },
        ...overrides
    };
}

describe('Backup-Prüfung (Import)', () => {
    test('akzeptiert eine gültige Sicherung unverändert', () => {
        const data = backup();
        assert.equal(validate(data), data);
    });

    test('akzeptiert Sicherungen ohne Bilder, Lieder oder Einstellungen', () => {
        assert.doesNotThrow(() => validate({ format: FORMAT, formatVersion: 1 }));
    });

    test('lehnt fremde Dateien ab', () => {
        assert.throws(() => validate(null), /Keine Liedertafel/);
        assert.throws(() => validate('text'), /Keine Liedertafel/);
        assert.throws(() => validate({ format: 'etwas-anderes', formatVersion: 1 }), /Keine Liedertafel/);
    });

    test('lehnt ungültige Versionsnummern ab', () => {
        assert.throws(() => validate(backup({ formatVersion: 0 })), /Versionsnummer/);
        assert.throws(() => validate(backup({ formatVersion: '1' })), /Versionsnummer/);
        assert.throws(() => validate(backup({ formatVersion: 1.5 })), /Versionsnummer/);
    });

    test('lehnt Sicherungen aus einer neueren App ab und nennt den Grund', () => {
        assert.throws(() => validate(backup({ formatVersion: FORMAT_VERSION + 1 })), /App aktualisieren/);
    });

    test('lehnt ungültige Bilddaten ab, bevor etwas übernommen wird', () => {
        assert.throws(() => validate(backup({ images: { background: 'http://example.com/bild.png' } })), /background/);
        assert.throws(() => validate(backup({ images: { texture: 'data:text/html;base64,PGgxPg==' } })), /texture/);
        assert.throws(() => validate(backup({ images: { texture: 42 } })), /texture/);
    });

    test('Sicherungen der Version 1 (ohne Grafiken) bleiben lesbar', () => {
        assert.equal(FORMAT_VERSION, 2);
        assert.doesNotThrow(() => validate(backup({ formatVersion: 1 })));
    });

    test('akzeptiert Grafiken, Liedverzeichnis und Bilder/Schriften', () => {
        assert.doesNotThrow(() => validate(backup({
            graphics: { lowerThirds: [] },
            songCatalog: { 104: { nr: '104', title: 'Lobe den Herren' } },
            assets: [
                { id: 'abcdefabcdefabcd', kind: 'image', name: 'Logo', ext: 'png', data: 'iVBORw0KGgo=' },
                { id: '0123456789abcdef', kind: 'font', name: 'Schrift', ext: 'woff2', data: '' }
            ]
        })));
    });

    test('lehnt ungültige Bilder/Schriften ab, bevor etwas übernommen wird', () => {
        const asset = { id: 'abcdefabcdefabcd', kind: 'image', name: 'Logo', ext: 'png', data: 'iVBORw0KGgo=' };
        assert.throws(() => validate(backup({ assets: 'x' })), /Ungültige Liste/);
        assert.throws(() => validate(backup({ assets: [{ ...asset, id: '../x' }] })), /Eintrag 1/);
        assert.throws(() => validate(backup({ assets: [asset, { ...asset, kind: 'video' }] })), /Eintrag 2/);
        assert.throws(() => validate(backup({ assets: [{ ...asset, ext: '../png' }] })), /Eintrag 1/);
        assert.throws(() => validate(backup({ assets: [{ ...asset, data: '<script>' }] })), /Eintrag 1/);
        assert.throws(() => validate(backup({ graphics: 'kaputt' })), /Grafik/);
        assert.throws(() => validate(backup({ songCatalog: null })), /Liedverzeichnis/);
    });

    test('null bei einem Bild bedeutet "entfernen" und ist erlaubt', () => {
        assert.doesNotThrow(() => validate(backup({ images: { background: null, texture: null } })));
    });
});
