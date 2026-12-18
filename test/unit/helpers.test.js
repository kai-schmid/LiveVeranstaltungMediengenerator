const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { formatNumber, parseDecimal } = require('../../src/renderer/js/format');
const { shade, luminance, hexToRgb, rgbToHex } = require('../../src/renderer/js/render/color');
const { formatRatio } = require('../../src/renderer/js/board-ratio');
const { splitIntoCardTokens } = require('../../src/renderer/js/render/song-text');

describe('Zahlenformat', () => {
    test('formatNumber nutzt deutsches Komma und höchstens zwei Nachkommastellen', () => {
        assert.equal(formatNumber(47.5), '47,5');
        assert.equal(formatNumber('33.3333'), '33,33');
        assert.equal(formatNumber(100), '100');
    });

    test('parseDecimal akzeptiert Komma und Punkt', () => {
        assert.equal(parseDecimal('47,5'), 47.5);
        assert.equal(parseDecimal(' 47.5 '), 47.5);
        assert.ok(Number.isNaN(parseDecimal('abc')));
    });
});

describe('Farben', () => {
    test('hexToRgb und rgbToHex sind umkehrbar', () => {
        assert.deepEqual(hexToRgb('#8b5a2b'), { r: 139, g: 90, b: 43 });
        assert.equal(rgbToHex({ r: 139, g: 90, b: 43 }), '#8b5a2b');
    });

    test('rgbToHex begrenzt auf 0..255', () => {
        assert.equal(rgbToHex({ r: -20, g: 300, b: 127.6 }), '#00ff80');
    });

    test('shade dunkelt ab und hellt auf', () => {
        assert.equal(shade('#808080', -1), '#000000');
        assert.equal(shade('#808080', 1), '#ffffff');
        assert.equal(shade('#808080', 0), '#808080');
        assert.ok(luminance(shade('#c49b66', -0.3)) < luminance('#c49b66'));
    });

    test('luminance unterscheidet hell und dunkel', () => {
        assert.equal(luminance('#000000'), 0);
        assert.ok(Math.abs(luminance('#ffffff') - 255) < 1e-9);
        assert.ok(luminance('#ffe082') > 128);
        assert.ok(luminance('#1f1209') < 128);
    });
});

describe('Seitenverhältnis-Anzeige', () => {
    test('zeigt gängige Verhältnisse als a:b', () => {
        assert.equal(formatRatio(16 / 9), '16:9');
        assert.equal(formatRatio(4 / 3), '4:3');
        assert.equal(formatRatio(1), '1:1');
        assert.equal(formatRatio(16 / 9 * 0.75), '4:3');   // Breite 75 %, Höhe 100 %
    });

    test('zeigt sonstige Verhältnisse als Dezimalzahl mit Komma', () => {
        assert.equal(formatRatio(2.96), '2,96:1');
        assert.equal(formatRatio(0.8), '0,80:1');
    });
});

describe('Zerlegung für Ziffern-Karten', () => {
    test('Wörter bleiben zusammen, Ziffern und Zeichen werden einzeln', () => {
        assert.deepEqual(splitIntoCardTokens('Str. 1, 2-5'), ['Str.', ' ', '1', ',', ' ', '2', '-', '5']);
    });

    test('mehrstellige Liednummern werden in Ziffern zerlegt', () => {
        assert.deepEqual(splitIntoCardTokens('104'), ['1', '0', '4']);
    });

    test('Umlaute gehören zum Wort', () => {
        assert.deepEqual(splitIntoCardTokens('Strophe Ä'), ['Strophe', ' ', 'Ä']);
    });

    test('leerer Text ergibt keine Karten', () => {
        assert.deepEqual(splitIntoCardTokens(''), []);
    });
});
