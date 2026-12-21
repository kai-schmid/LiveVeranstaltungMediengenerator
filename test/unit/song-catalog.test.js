const { test, describe, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { installLocalStorage, uninstall } = require('../helpers/fake-browser');
const catalog = require('../../src/renderer/js/song-catalog');

describe('Liedverzeichnis (CSV)', () => {
    beforeEach(() => installLocalStorage());
    after(() => uninstall());

    test('liest Semikolon, Tab und Komma; überspringt Kopfzeile und Leerzeilen', () => {
        const parsed = catalog.parseCatalogCsv('\uFEFFNr;Titel\r\n104;Lobe den Herren\n\n241\tGroßer Gott\n312,"Nun danket, alle Gott"\nkaputt\n');
        assert.deepEqual(Object.values(parsed).map(e => [e.nr, e.title]), [
            ['104', 'Lobe den Herren'],
            ['241', 'Großer Gott'],
            ['312', 'Nun danket, alle Gott']
        ]);
    });

    test('ignoriert überzählige Trennzeichen am Zeilenende (Excel-Export)', () => {
        const parsed = catalog.parseCatalogCsv('EG 316;Lobe den Herren;;;');
        assert.equal(parsed[catalog.normalizeNumber('EG 316')].title, 'Lobe den Herren');
    });

    test('Nummern werden unabhängig von Leerzeichen und Groß-/Kleinschreibung gefunden', () => {
        catalog.setCatalog(catalog.parseCatalogCsv('EG 316;Lobe den Herren'));
        assert.equal(catalog.lookup('eg316'), 'Lobe den Herren');
        assert.equal(catalog.lookup(' EG  316 '), 'Lobe den Herren');
        assert.equal(catalog.lookup('317'), '');
    });

    test('bleibt nach dem Neuladen erhalten', () => {
        catalog.setCatalog(catalog.parseCatalogCsv('1;Eins\n2;Zwei'));
        catalog.setCatalog({});
        catalog.setCatalog(catalog.parseCatalogCsv('1;Eins\n2;Zwei'));
        catalog.load();
        assert.equal(catalog.size(), 2);
        assert.equal(catalog.lookup('2'), 'Zwei');
    });
});
