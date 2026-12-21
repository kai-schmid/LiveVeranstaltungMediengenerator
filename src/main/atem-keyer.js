// Stellt einen Upstream-Keyer des ATEM auf Chroma-Key mit einer bestimmten Key-Farbe ein.
// Fill-Quelle (HDMI-Eingang), Toleranzen/Kanten und "On Air" bleiben, wie sie am ATEM eingestellt sind.
const { Enums } = require('atem-connection');
const { connectToAtem } = require('./atem-upload');

/** "#00f900" -> { r, g, b } im Bereich 0..1 */
function parseHex(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) throw new Error(`Ungültige Farbe "${hex}".`);
    const n = parseInt(m[1], 16);
    return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

/**
 * Farbe als Y/Cb/Cr (BT.709) in den Einheiten des Advanced Chroma Keys:
 * Y 0..10000, Cb/Cr -5000..5000 (entspricht 0..1 bzw. -0,5..0,5).
 */
function advancedChromaSample(hex) {
    const { r, g, b } = parseHex(hex);
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const cb = (b - y) / 1.8556;
    const cr = (r - y) / 1.5748;
    return {
        sampledY: Math.round(y * 10000),
        sampledCb: Math.round(cb * 10000),
        sampledCr: Math.round(cr * 10000)
    };
}

/** Farbton (0..359,9°) in den Einheiten des klassischen Chroma-Keys: 0..3599 */
function classicChromaHue(hex) {
    const { r, g, b } = parseHex(hex);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (d === 0) return 0;
    let hue;
    if (max === r) hue = ((g - b) / d) % 6;
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    const degrees = (hue * 60 + 360) % 360;
    return Math.round(degrees * 10) % 3600;
}

/**
 * @param ip     ATEM-Adresse
 * @param keyer  Upstream-Keyer, ab 0
 * @param color  Key-Farbe, z.B. "#00f900"
 * @param me     Mix-Effekt-Bus, ab 0 (ATEM Mini: nur 0)
 * @param connect Verbindungsaufbau (austauschbar für Tests)
 */
async function setChromaKey({ ip, keyer = 0, color, me = 0 }, connect = connectToAtem) {
    if (!ip) throw new Error('Bitte unter ⚙️ Einstellungen die ATEM IP-Adresse eintragen.');
    parseHex(color);   // ungültige Farbe vor dem Verbinden melden
    const atem = await connect(ip);
    try {
        const mixEffect = atem.state && atem.state.video.mixEffects[me];
        const keyers = mixEffect ? mixEffect.upstreamKeyers.filter(Boolean) : [];
        const current = mixEffect && mixEffect.upstreamKeyers[keyer];
        if (!current) {
            throw new Error(`Upstream-Key ${keyer + 1} gibt es an diesem ATEM nicht (vorhanden: ${keyers.length}).`);
        }

        await atem.setUpstreamKeyerType({ mixEffectKeyType: Enums.MixEffectKeyType.Chroma }, me, keyer);

        // Neuere Modelle (z.B. ATEM Mini) haben den Advanced Chroma Key, ältere nur den klassischen
        const advanced = !!current.advancedChromaSettings;
        if (advanced) {
            await atem.setUpstreamKeyerAdvancedChromaSample(advancedChromaSample(color), me, keyer);
        } else {
            await atem.setUpstreamKeyerChromaSettings({ hue: classicChromaHue(color) }, me, keyer);
        }

        const source = current.fillSource;
        return `Upstream-Key ${keyer + 1} auf Chroma ${color.toUpperCase()} gestellt`
            + `${advanced ? ' (Advanced Chroma Key)' : ''}, Fill-Quelle ${source} unverändert.`;
    } finally {
        await atem.disconnect();
    }
}

module.exports = { setChromaKey, advancedChromaSample, classicChromaHue };
