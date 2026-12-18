const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fake = require('../helpers/fake-browser');
const { runMigrations } = require('../../src/renderer/js/migrations');
const { applyEnables } = require('../../src/renderer/js/settings');

describe('Migration alter Einstellungen', () => {
    let storage;
    beforeEach(() => { storage = fake.installLocalStorage(); });
    afterEach(() => fake.uninstall());

    test('übernimmt gemeinsame Bild-Einstellungen für die Holz-Textur', () => {
        storage.setItem('bgMode', 'cover');
        storage.setItem('bgBrightness', '80');
        runMigrations();
        assert.equal(storage.getItem('texMode'), 'cover');
        assert.equal(storage.getItem('texBrightness'), '80');
    });

    test('überschreibt keine vorhandenen Textur-Einstellungen', () => {
        storage.setItem('bgMode', 'cover');
        storage.setItem('texMode', 'tile');
        runMigrations();
        assert.equal(storage.getItem('texMode'), 'tile');
    });

    test('alte Checkbox "eigene Randfarbe" wird zu "Rand & Leisten: Eigene Farben"', () => {
        storage.setItem('useCustomBorder', 'true');
        runMigrations();
        assert.equal(storage.getItem('borderMode'), 'custom');
    });

    test('eine schon gewählte Rand-Variante bleibt erhalten', () => {
        storage.setItem('useCustomBorder', 'true');
        storage.setItem('borderMode', 'texture');
        runMigrations();
        assert.equal(storage.getItem('borderMode'), 'texture');
    });

    test('ohne alte Werte passiert nichts', () => {
        runMigrations();
        assert.equal(storage.map.size, 0);
    });
});

describe('data-enables (Regler schaltet zugehörige Option ein)', () => {
    afterEach(() => fake.uninstall());

    const control = enables => ({ dataset: { enables } });

    test('hakt eine Checkbox an', () => {
        const box = { checked: false };
        fake.installDocument({ useCustomTextColor: box });
        applyEnables(control('useCustomTextColor'));
        assert.equal(box.checked, true);
    });

    test('setzt eine Auswahl auf den angegebenen Wert', () => {
        const select = { value: 'style' };
        fake.installDocument({ borderMode: select });
        applyEnables(control('borderMode=texture'));
        assert.equal(select.value, 'texture');
    });

    test('bei mehreren erlaubten Werten bleibt ein passender Wert erhalten', () => {
        const select = { value: 'texture' };
        fake.installDocument({ borderMode: select });
        applyEnables(control('borderMode=custom|texture'));
        assert.equal(select.value, 'texture');
    });

    test('bei mehreren erlaubten Werten wird sonst der erste gesetzt', () => {
        const select = { value: 'wood' };
        fake.installDocument({ borderMode: select });
        applyEnables(control('borderMode=custom|texture'));
        assert.equal(select.value, 'custom');
    });

    test('Elemente ohne data-enables bleiben folgenlos', () => {
        fake.installDocument({});
        assert.doesNotThrow(() => applyEnables({ dataset: {} }));
    });
});
