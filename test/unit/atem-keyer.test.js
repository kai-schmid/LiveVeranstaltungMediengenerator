const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { setChromaKey, advancedChromaSample, classicChromaHue } = require('../../src/main/atem-keyer');

/** Simulierter ATEM: merkt sich alle Befehle */
function fakeAtem({ advanced = true, keyers = 1 } = {}) {
    const calls = [];
    const upstreamKeyers = Array.from({ length: keyers }, (_, i) => ({
        upstreamKeyerId: i,
        fillSource: 2,
        cutSource: 2,
        mixEffectKeyType: 0,
        onAir: true,
        advancedChromaSettings: advanced ? { sample: {} } : undefined,
        chromaSettings: advanced ? undefined : { hue: 0, gain: 0 }
    }));
    const record = name => async (...args) => { calls.push([name, ...args]); };
    return {
        calls,
        state: { video: { mixEffects: [{ upstreamKeyers }] } },
        setUpstreamKeyerType: record('type'),
        setUpstreamKeyerAdvancedChromaSample: record('advancedSample'),
        setUpstreamKeyerChromaSettings: record('chroma'),
        setUpstreamKeyerFillSource: record('fill'),
        setUpstreamKeyerCutSource: record('cut'),
        setUpstreamKeyerOnAir: record('onAir'),
        disconnect: record('disconnect')
    };
}

describe('Farbumrechnung für den ATEM-Chroma-Key', () => {
    test('#00F900 als Y/Cb/Cr (BT.709) in ATEM-Einheiten', () => {
        assert.deepEqual(advancedChromaSample('#00f900'), { sampledY: 6984, sampledCb: -3764, sampledCr: -4435 });
    });

    test('Grenzfälle: Weiß und Schwarz haben keine Farbe', () => {
        assert.deepEqual(advancedChromaSample('#ffffff'), { sampledY: 10000, sampledCb: 0, sampledCr: 0 });
        assert.deepEqual(advancedChromaSample('#000000'), { sampledY: 0, sampledCb: 0, sampledCr: 0 });
    });

    test('Farbton für den klassischen Chroma-Key (Zehntelgrad)', () => {
        assert.equal(classicChromaHue('#00f900'), 1200);
        assert.equal(classicChromaHue('#0000ff'), 2400);
        assert.equal(classicChromaHue('#ff0000'), 0);
    });

    test('ungültige Farbe wird abgelehnt', () => {
        assert.throws(() => advancedChromaSample('grün'), /Ungültige Farbe/);
    });
});

describe('Upstream-Key am ATEM einstellen', () => {
    test('Advanced Chroma (ATEM Mini): Typ Chroma + Farbe, Fill-Quelle und On Air bleiben', async () => {
        const atem = fakeAtem();
        const message = await setChromaKey({ ip: '10.0.0.5', keyer: 0, color: '#00f900' }, async () => atem);
        assert.deepEqual(atem.calls, [
            ['type', { mixEffectKeyType: 1 }, 0, 0],
            ['advancedSample', { sampledY: 6984, sampledCb: -3764, sampledCr: -4435 }, 0, 0],
            ['disconnect']
        ]);
        assert.match(message, /Upstream-Key 1 auf Chroma #00F900 gestellt \(Advanced Chroma Key\), Fill-Quelle 2 unverändert/);
    });

    test('Klassischer Chroma-Key bei älteren Modellen, gewählter Keyer', async () => {
        const atem = fakeAtem({ advanced: false, keyers: 2 });
        await setChromaKey({ ip: '10.0.0.5', keyer: 1, color: '#00f900' }, async () => atem);
        assert.deepEqual(atem.calls, [
            ['type', { mixEffectKeyType: 1 }, 0, 1],
            ['chroma', { hue: 1200 }, 0, 1],
            ['disconnect']
        ]);
    });

    test('nicht vorhandener Keyer: verständliche Meldung, nichts geändert, Verbindung getrennt', async () => {
        const atem = fakeAtem({ keyers: 1 });
        await assert.rejects(setChromaKey({ ip: '10.0.0.5', keyer: 3, color: '#00f900' }, async () => atem), /Upstream-Key 4 gibt es an diesem ATEM nicht \(vorhanden: 1\)/);
        assert.deepEqual(atem.calls, [['disconnect']]);
    });

    test('ohne IP-Adresse wird gar nicht erst verbunden', async () => {
        let connected = false;
        await assert.rejects(setChromaKey({ ip: '', color: '#00f900' }, async () => { connected = true; }), /IP-Adresse/);
        assert.equal(connected, false);
    });
});
