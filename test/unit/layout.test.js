const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { boardRect, songRows, horizontalScale, BASE_WIDTH } = require('../../src/renderer/js/render/tafel');

function cfg(board = {}, width = 1920, height = 1080) {
    return {
        width,
        height,
        board: { scale: 1, widthFactor: 1, heightFactor: 1, posX: 0.5, posY: 0.5, ...board }
    };
}
const scaleFor = c => (c.width / BASE_WIDTH) * c.board.scale;

describe('Tafel-Größe und Position', () => {
    test('Standard: 1600×900 mittig in 1080p', () => {
        const c = cfg();
        assert.deepEqual(boardRect(c, scaleFor(c)), { x: 160, y: 90, w: 1600, h: 900 });
    });

    test('720p skaliert alles proportional', () => {
        const c = cfg({}, 1280, 720);
        const r = boardRect(c, scaleFor(c));
        assert.ok(Math.abs(r.w - 1600 * 2 / 3) < 1e-9);
        assert.ok(Math.abs(r.h - 600) < 1e-9);
    });

    test('Breite und Höhe ändern das Seitenverhältnis', () => {
        const c = cfg({ widthFactor: 0.75, heightFactor: 1 });
        const r = boardRect(c, scaleFor(c));
        assert.equal(r.w, 1200);
        assert.equal(r.h, 900);
        assert.ok(Math.abs(r.w / r.h - 4 / 3) < 1e-9);
    });

    test('Tafel-Größe wirkt zusätzlich zu Breite und Höhe', () => {
        const c = cfg({ scale: 0.5, widthFactor: 1.2, heightFactor: 0.5 });
        const r = boardRect(c, scaleFor(c));
        assert.equal(r.w, 960);
        assert.equal(r.h, 225);
    });

    test('Position 0 % / 100 % setzt die Tafel bündig an den Rand', () => {
        const c = cfg({ scale: 0.5, posX: 0, posY: 1 });
        const r = boardRect(c, scaleFor(c));
        assert.equal(r.x, 0);
        assert.equal(r.y + r.h, 1080);
    });
});

describe('Zeilen-Raster', () => {
    const rect = { x: 160, y: 90, w: 1600, h: 900 };

    test('mindestens vier Zeilen, auch bei weniger Liedern', () => {
        const rows = songRows(rect, 1, 2);
        assert.equal(rows.length, 2);
        assert.equal(rows[0].h, (900 - 80) / 4);
        assert.equal(rows[0].y, 90 + 40);
        assert.equal(rows[1].y, rows[0].y + rows[0].h);
    });

    test('bei mehr Liedern werden die Zeilen schmaler und füllen die Tafel', () => {
        const rows = songRows(rect, 1, 6);
        assert.equal(rows.length, 6);
        const last = rows[rows.length - 1];
        assert.ok(Math.abs(last.y + last.h - (90 + 900 - 40)) < 1e-9);
    });

    test('ohne Lieder keine Zeilen', () => {
        assert.deepEqual(songRows(rect, 1, 0), []);
    });
});

describe('Horizontale Abstände bei schmaler Tafel', () => {
    test('schmale Tafel rückt Marker, Nummer und Strophen zusammen', () => {
        assert.equal(horizontalScale(cfg({ widthFactor: 0.5 }), 1), 0.5);
    });

    test('breite Tafel behält die normalen Abstände', () => {
        assert.equal(horizontalScale(cfg({ widthFactor: 1.2 }), 1), 1);
    });
});
