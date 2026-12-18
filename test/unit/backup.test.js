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

    test('null bei einem Bild bedeutet "entfernen" und ist erlaubt', () => {
        assert.doesNotThrow(() => validate(backup({ images: { background: null, texture: null } })));
    });
});
