const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const F = require('../../src/graphics/festive');
const { resolveIcon } = require('../../src/renderer/js/graphics/program');

describe('Festlicher Stil: Hervorhebungen', () => {
    test('*Sternchen* markieren den hervorgehobenen Teil', () => {
        assert.deepEqual(F.parseHighlights('O du fröhliche - *EG 44, 1-3*'), [
            { text: 'O du fröhliche - ', hl: false },
            { text: 'EG 44, 1-3', hl: true }
        ]);
        assert.deepEqual(F.parseHighlights('Schön, dass Sie diesen *Gottesdienst* mit uns feiern.').map(p => p.hl), [false, true, false]);
    });

    test('ohne oder mit unvollständigen Sternchen bleibt der Text unverändert', () => {
        assert.deepEqual(F.parseHighlights('Pfarrer'), [{ text: 'Pfarrer', hl: false }]);
        assert.equal(F.plainText('5 * 3 = 15'), '5 * 3 = 15');
        assert.equal(F.plainText(''), '');
    });
});

describe('Festlicher Stil: Symbole und Zeitablauf', () => {
    test('jedes Symbol ist ein gültiges SVG als data-URL', () => {
        Object.keys(F.ICONS).forEach(key => {
            const url = F.iconUrl(key);
            assert.match(url, /^data:image\/svg\+xml;charset=utf-8,/);
            assert.match(decodeURIComponent(url), /<svg [^>]*viewBox="0 0 100 100"[^>]*>.*<\/svg>$/s);
        });
        assert.equal(F.iconUrl('gibt-es-nicht'), '');
    });

    test('Zeitablauf wie im Original: Zeile 2 kommt nach Sechseck, Balken und Zeile 1', () => {
        const t = F.TIMING.in;
        assert.ok(t.hex[1] <= t.bar1[1] && t.bar1[0] < t.bar2[0] && t.bar2[1] <= t.line1[1]);
        assert.ok(t.line1[1] <= t.line2Start, 'Schreibmaschine startet nach Zeile 1');
        assert.equal(F.IN_TOTAL, t.line2Start + t.line2Span + t.charFade);
        assert.ok(F.OUT_TOTAL > F.TIMING.out.hex[1] && F.OUT_TOTAL < 1500);
    });
});

describe('Symbol-Auswahl', () => {
    const fileOf = id => (id === 'logo1' ? 'aaaaaaaaaaaaaaaa.png' : null);
    test('löst eingebaute Symbole, Bibliotheksbilder, "kein Symbol" und Standard auf', () => {
        assert.deepEqual(resolveIcon('note', fileOf), { builtin: 'note' });
        assert.deepEqual(resolveIcon('asset:logo1', fileOf), { file: 'aaaaaaaaaaaaaaaa.png' });
        assert.deepEqual(resolveIcon('none', fileOf), { none: true });
        assert.equal(resolveIcon('', fileOf), null);
        assert.equal(resolveIcon('asset:fehlt', fileOf), null, 'gelöschtes Bild -> Standard');
        assert.equal(resolveIcon('<script>', fileOf), null, 'unbekannte Werte werden verworfen');
    });
});
