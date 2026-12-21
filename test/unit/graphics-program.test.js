const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { buildProgramState, fillTemplate, songLowerThird, songKey, liveSummary, onTafelSummary, SEPARATORS } = require('../../src/renderer/js/graphics/program');
const graphicsData = require('../../src/renderer/js/graphics/data');

function cfg(overrides = {}) {
    return {
        theme: { font: 'Georgia', font2: 'Arial', fontWeight: 700, accent: '#c9a227', box: '#000000', boxOpacity: 0.8, text: '#fff', text2: '#ddd', radius: 6, scale: 1, margin: 5, animMs: 500, animType: 'slide', shadow: true,
            overlays: {
                lowerThird: { style: 'bar', anim: '', logoId: 'logo1', custom: null },
                ticker: { style: 'float', anim: 'wipe', logoId: 'fehlt', custom: null },
                timer: { style: 'split', anim: '', logoId: '', custom: { accent: '#ff0000', box: '#000000', boxOpacity: 0.5, text: '#fff', text2: '#eee', font: 'Georgia' } },
                message: { style: 'line', anim: '', logoId: 'font1', custom: null },
                image: { style: 'frame', anim: 'none', logoId: '', custom: null }
            },
            festive: { dark: '#00032a', dark2: '#14214a', textureId: 'logo1', particles: 'stars', uppercase: true }
        },
        background: { mode: 'green', color: '#00ff00', imageId: 'bg1', imageFit: 'cover' },
        tafelOverlays: { lowerThird: true, ticker: false, timer: false, logos: true, message: false, image: false },
        lowerThird: { position: 'left', bottom: 12, autoHide: 0, songLine1: '{titel}', songLine2: 'Lied {nr} · Strophe {str}', songIcon: 'note' },
        ticker: { label: 'Aktuell', mode: 'scroll', speed: 120, flipSeconds: 6, position: 'bottom', separator: 'plus' },
        timer: { mode: 'countdown', durationMs: 60000, target: '10:00', label: 'Beginn', endText: '', warnSeconds: 10, position: 'c', size: 100, style: 'box', showSeconds: true },
        message: { position: 'center', size: 100, width: 70 },
        image: { mode: 'fullscreen', fit: 'cover', x: 50, y: 50, width: 40 },
        ...overrides
    };
}

const ASSETS = [
    { id: 'logo1', kind: 'image', name: 'Logo', file: 'aaaaaaaaaaaaaaaa.png' },
    { id: 'bg1', kind: 'image', name: 'Hintergrund', file: 'bbbbbbbbbbbbbbbb.jpg' },
    { id: 'font1', kind: 'font', name: 'Hausschrift', file: 'cccccccccccccccc.woff2' }
];

function data() {
    return {
        lowerThirds: [{ id: 'lt1', line1: 'Max', line2: 'Pfarrer', icon: 'asset:logo1' }],
        tickerItems: [
            { id: 't1', text: 'Eins', enabled: true },
            { id: 't2', text: 'Aus', enabled: false },
            { id: 't3', text: '   ', enabled: true },
            { id: 't4', text: 'Zwei', enabled: true }
        ],
        messages: [{ id: 'm1', title: 'Hallo', text: 'Text' }],
        logos: [
            { id: 'l1', assetId: 'logo1', position: 'tr', size: 10, opacity: 80, visible: true },
            { id: 'l2', assetId: 'logo1', position: 'tl', size: 10, opacity: 80, visible: false },
            { id: 'l3', assetId: 'fehlt', position: 'tl', size: 10, opacity: 80, visible: true }
        ],
        themes: [],
        timerRuntime: { running: true, startedAt: 1000, accumulatedMs: 0 }
    };
}

const NOTHING_LIVE = { lowerThird: null, ticker: false, timer: false, message: null, image: null };

describe('Vorlagen für Lied-Bauchbinden', () => {
    test('füllt Platzhalter', () => {
        assert.equal(fillTemplate('Lied {nr} · Strophe {str}', { nr: '104', str: '1-3' }), 'Lied 104 · Strophe 1-3');
    });

    test('Teile mit leerem Platzhalter fallen weg', () => {
        assert.equal(fillTemplate('Lied {nr} · Strophe {str}', { nr: '104', str: '' }), 'Lied 104');
        assert.equal(fillTemplate('{titel}', { titel: '' }), '');
    });

    test('ohne Titel rutscht Zeile 2 nach oben', () => {
        const lines = songLowerThird({ nr: '104', title: '', str: '1-3' }, cfg().lowerThird);
        assert.deepEqual(lines, { line1: 'Lied 104 · Strophe 1-3', line2: '' });
    });

    test('mit Titel', () => {
        const lines = songLowerThird({ nr: 'EG 316', title: 'Lobe den Herren', str: '1, 2' }, cfg().lowerThird);
        assert.deepEqual(lines, { line1: 'Lobe den Herren', line2: 'Lied EG 316 · Strophe 1, 2' });
    });
});

describe('Programm-Zustand', () => {
    test('ohne Live-Einträge sind nur Hintergrund und sichtbare Logos zu sehen', () => {
        const state = buildProgramState({ cfg: cfg(), data: data(), live: NOTHING_LIVE, assets: ASSETS });
        assert.equal(state.lowerThird, null);
        assert.equal(state.ticker, null);
        assert.equal(state.timer, null);
        assert.equal(state.message, null);
        assert.equal(state.image, null);
        assert.equal('tafel' in state, false, 'die Liedtafel gehört nicht zum Zustand der Einblendungen');
        assert.deepEqual(state.background, { mode: 'green', color: '#00ff00', image: 'bbbbbbbbbbbbbbbb.jpg', imageFit: 'cover' });
        assert.deepEqual(state.logos.map(l => l.id), ['l1'], 'unsichtbare und fehlende Logos fehlen');
        const o = state.theme.overlays;
        assert.equal(o.lowerThird.logo, 'aaaaaaaaaaaaaaaa.png');
        assert.equal(o.ticker.logo, null, 'unbekanntes Logo fällt weg');
        assert.equal(o.message.logo, null, 'eine Schrift ist kein Logo');
        assert.equal('logoId' in o.lowerThird, false);
        assert.deepEqual([o.ticker.style, o.ticker.anim, o.timer.style, o.image.anim], ['float', 'wipe', 'split', 'none']);
        assert.equal(o.timer.custom.accent, '#ff0000', 'eigene Farben je Art bleiben erhalten');
        assert.equal(state.theme.festive.texture, 'aaaaaaaaaaaaaaaa.png', 'eigenes Himmelsbild wird zur Datei');
        assert.equal('textureId' in state.theme.festive, false);
        assert.deepEqual(state.fonts, [{ family: 'Hausschrift', file: 'cccccccccccccccc.woff2' }]);
    });

    test('Bauchbinde aus der Liste und aus einem Lied', () => {
        const fromList = buildProgramState({ cfg: cfg(), data: data(), live: { ...NOTHING_LIVE, lowerThird: { id: 'lt1' } }, assets: ASSETS });
        assert.deepEqual([fromList.lowerThird.line1, fromList.lowerThird.line2, fromList.lowerThird.position], ['Max', 'Pfarrer', 'left']);
        assert.deepEqual(fromList.lowerThird.icon, { file: 'aaaaaaaaaaaaaaaa.png' }, 'Symbol des Eintrags');

        const song = { nr: '104', title: 'Titel', str: '1' };
        const fromSong = buildProgramState({ cfg: cfg(), data: data(), live: { ...NOTHING_LIVE, lowerThird: { id: songKey(song), song } }, assets: ASSETS });
        assert.deepEqual([fromSong.lowerThird.line1, fromSong.lowerThird.line2], ['Titel', 'Lied 104 · Strophe 1']);
        assert.deepEqual(fromSong.lowerThird.icon, { builtin: 'note' }, 'Lieder bekommen das Lied-Symbol');
    });

    test('gelöschter Eintrag wird nicht mehr gezeigt', () => {
        const state = buildProgramState({ cfg: cfg(), data: data(), live: { ...NOTHING_LIVE, lowerThird: { id: 'weg' }, message: 'weg', image: 'weg' }, assets: ASSETS });
        assert.equal(state.lowerThird, null);
        assert.equal(state.message, null);
        assert.equal(state.image, null);
    });

    test('Ticker zeigt nur angehakte, nicht leere Meldungen', () => {
        const state = buildProgramState({ cfg: cfg(), data: data(), live: { ...NOTHING_LIVE, ticker: true }, assets: ASSETS });
        assert.deepEqual(state.ticker.items, ['Eins', 'Zwei']);
        assert.equal(state.ticker.separator, SEPARATORS.plus);

        const empty = data();
        empty.tickerItems = [];
        assert.equal(buildProgramState({ cfg: cfg(), data: empty, live: { ...NOTHING_LIVE, ticker: true }, assets: ASSETS }).ticker, null);
    });

    test('Timer bekommt Einstellungen und Laufzustand', () => {
        const state = buildProgramState({ cfg: cfg(), data: data(), live: { ...NOTHING_LIVE, timer: true }, assets: ASSETS });
        assert.equal(state.timer.durationMs, 60000);
        assert.equal(state.timer.running, true);
        assert.equal(state.timer.startedAt, 1000);
    });

    test('Nachricht und Bild', () => {
        const state = buildProgramState({ cfg: cfg(), data: data(), live: { ...NOTHING_LIVE, message: 'm1', image: 'bg1' }, assets: ASSETS });
        assert.equal(state.message.title, 'Hallo');
        assert.equal(state.image.file, 'bbbbbbbbbbbbbbbb.jpg');
        assert.equal(state.image.mode, 'fullscreen');
    });

    test('Schriften sind keine Bilder', () => {
        const c = cfg();
        c.background.imageId = 'font1';
        const state = buildProgramState({ cfg: c, data: data(), live: { ...NOTHING_LIVE, image: 'font1' }, assets: ASSETS });
        assert.equal(state.background.image, null);
        assert.equal(state.image, null);
    });

    test('Übersicht für die Navigation', () => {
        const state = buildProgramState({ cfg: cfg(), data: data(), live: { ...NOTHING_LIVE, ticker: true }, assets: ASSETS });
        assert.deepEqual(liveSummary(state), {
            lowerthirds: false, ticker: true, timer: false, logos: true, messages: false, images: false, output: true
        });
    });

    test('Auswahl "auch auf der Liedtafel" wird mitgegeben und ausgewertet', () => {
        const state = buildProgramState({ cfg: cfg(), data: data(), live: { ...NOTHING_LIVE, ticker: true, lowerThird: { id: 'lt1' } }, assets: ASSETS });
        assert.deepEqual(state.tafelOverlays, { lowerThird: true, ticker: false, timer: false, logos: true, message: false, image: false });
        // Ticker läuft, ist aber nur für den Key gewählt; Bauchbinde und Logo erscheinen auch auf der Tafel
        assert.deepEqual(onTafelSummary(state), {
            lowerthirds: true, ticker: false, timer: false, logos: true, messages: false, images: false
        });
    });
});

describe('Grafik-Daten', () => {
    test('defekte oder fremde Daten werden zu Standardwerten', () => {
        const clean = graphicsData.sanitize('Unsinn');
        assert.ok(clean.lowerThirds.length > 0);
        assert.deepEqual(clean.logos, []);
    });

    test('Einträge werden bereinigt, fehlende IDs ergänzt', () => {
        const clean = graphicsData.sanitize({
            lowerThirds: [{ line1: 1, line2: null }, 'falsch'],
            tickerItems: [{ id: 'x', text: 'a' }],
            logos: [{ id: 'l', assetId: 'a', visible: 1, opacity: 0 }],
            themes: [{ name: 'Ohne Werte' }, { name: 'Gut', values: { thFont: 'Georgia' } }],
            timerRuntime: { running: true, startedAt: '5', accumulatedMs: 'x' }
        });
        assert.equal(clean.lowerThirds.length, 1);
        assert.equal(clean.lowerThirds[0].line1, '1');
        assert.equal(clean.lowerThirds[0].line2, '');
        assert.ok(clean.lowerThirds[0].id);
        assert.equal(clean.tickerItems[0].enabled, true);
        assert.deepEqual(clean.logos[0], { id: 'l', assetId: 'a', position: 'tr', size: 12, opacity: 0, visible: true });
        assert.deepEqual(clean.themes.map(t => t.name), ['Gut']);
        assert.deepEqual(clean.timerRuntime, { running: true, startedAt: 5, accumulatedMs: 0 });
    });

    test('Umsortieren', () => {
        const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
        assert.equal(graphicsData.moveItem(list, 'c', -1), true);
        assert.deepEqual(list.map(i => i.id), ['a', 'c', 'b']);
        assert.equal(graphicsData.moveItem(list, 'a', -1), false);
    });
});
