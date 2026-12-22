// Baut aus Einstellungen, Einträgen und Live-Zustand das "Programm": genau das, was die Ausgaben zeigen.
// Reine Funktionen ohne DOM – dadurch in Node testbar.
//
// Ergebnis (wird unverändert an Ausgabefenster, Browser-Quellen und Vorschau geschickt):
// {
//   theme: { font, accent, … , overlays: { lowerThird|ticker|timer|message|image: { style, anim, logo, custom } } },
//   background: { mode, color, image, imageFit },
//   tafelOverlays: { lowerThird, ticker, timer, logos, message, image }  – auch auf dem Liedtafel-Fenster zeigen?
//   lowerThird | null, ticker | null, timer | null, message | null, image | null,
//   logos: [], fonts: [{ family, file }]
// }

const { ICONS } = require('../../../graphics/festive');

const SEPARATORS = {
    dot: '   •   ',
    plus: '   +++   ',
    bar: '   |   ',
    dash: '   —   ',
    none: '        '
};

/**
 * Füllt eine Vorlage wie "Lied {nr} · Strophe {str}".
 * Durch "·" getrennte Teile, deren Platzhalter leer bleiben, fallen weg.
 */
function fillTemplate(template, values) {
    const parts = String(template || '').split('·');
    const kept = parts.map(part => {
        let empty = false;
        const text = part.replace(/\{(\w+)\}/g, (m, key) => {
            const v = String(values[key] ?? '').trim();
            if (!v) empty = true;
            return v;
        });
        return empty ? null : text.trim();
    }).filter(p => p);
    return kept.join(' · ');
}

/** Bauchbinde für ein Lied aus der Liederliste */
function songLowerThird(song, cfg) {
    const values = { nr: song.nr, titel: song.title, title: song.title, str: song.str };
    let line1 = fillTemplate(cfg.songLine1, values);
    let line2 = fillTemplate(cfg.songLine2, values);
    if (!line1) {
        line1 = line2;
        line2 = '';
    }
    return { line1, line2 };
}

/** Kennung einer Lied-Bauchbinde (gleiche Zeile -> gleiche Kennung, damit erneuter Klick ausblendet) */
function songKey(song) {
    return `song:${song.nr}|${song.str}|${song.title || ''}`;
}

/**
 * Symbol-Auswahl -> { builtin } | { file } | { none: true } | null (= Standard: Logo aus dem Design)
 * Werte: '' | 'none' | Schlüssel eines eingebauten Symbols | 'asset:<id>'
 */
function resolveIcon(value, fileOf) {
    const v = String(value || '');
    if (!v) return null;
    if (v === 'none') return { none: true };
    if (v.startsWith('asset:')) {
        const file = fileOf(v.slice(6));
        return file ? { file } : null;
    }
    return ICONS[v] ? { builtin: v } : null;
}

function buildLowerThird(cfg, data, live, fileOf) {
    const entry = live.lowerThird;
    if (!entry) return null;
    let lines = null;
    let icon = null;
    if (entry.song) {
        lines = songLowerThird(entry.song, cfg.lowerThird);
        icon = resolveIcon(cfg.lowerThird.songIcon, fileOf);
    } else {
        const item = data.lowerThirds.find(i => i.id === entry.id);
        if (item) {
            lines = { line1: item.line1, line2: item.line2 };
            icon = resolveIcon(item.icon, fileOf);
        }
    }
    if (!lines || (!lines.line1 && !lines.line2)) return null;
    return {
        id: entry.id,
        line1: lines.line1,
        line2: lines.line2,
        position: cfg.lowerThird.position,
        bottom: cfg.lowerThird.bottom,
        icon
    };
}

function buildTicker(cfg, data, live) {
    if (!live.ticker) return null;
    const items = data.tickerItems.filter(i => i.enabled && i.text.trim()).map(i => i.text.trim());
    if (items.length === 0) return null;
    return {
        items,
        label: cfg.ticker.label,
        mode: cfg.ticker.mode,
        speed: cfg.ticker.speed,
        flipSeconds: cfg.ticker.flipSeconds,
        position: cfg.ticker.position,
        separator: SEPARATORS[cfg.ticker.separator] || SEPARATORS.dot
    };
}

/**
 * @param cfg    readGraphicsConfig()
 * @param data   Einträge (graphics/data.js)
 * @param live   Live-Zustand
 * @param assets [{ id, kind, name, file }]
 */
function buildProgramState({ cfg, data, live, assets }) {
    const byId = new Map((assets || []).map(a => [a.id, a]));
    const fileOf = (id, kind = 'image') => {
        const a = byId.get(id);
        return a && a.kind === kind ? a.file : null;
    };

    // Design je Einblendungsart: Logo-ID -> Datei
    const overlays = {};
    Object.entries(cfg.theme.overlays || {}).forEach(([key, o]) => {
        const { logoId, ...rest } = o;
        overlays[key] = { ...rest, logo: logoId ? fileOf(logoId) : null };
    });
    const theme = { ...cfg.theme, overlays };
    if (cfg.theme.festive) {
        const { textureId, ...festive } = cfg.theme.festive;
        theme.festive = { ...festive, texture: textureId ? fileOf(textureId) : null };
    }

    const message = live.message && data.messages.find(m => m.id === live.message);
    const imageFile = live.image ? fileOf(live.image) : null;

    return {
        theme,
        background: {
            mode: cfg.background.mode,
            color: cfg.background.color,
            image: fileOf(cfg.background.imageId),
            imageFit: cfg.background.imageFit
        },
        tafelOverlays: { ...cfg.tafelOverlays },
        lowerThird: buildLowerThird(cfg, data, live, fileOf),
        ticker: buildTicker(cfg, data, live),
        timer: live.timer ? { ...cfg.timer, ...data.timerRuntime } : null,
        message: message ? { id: message.id, title: message.title, text: message.text, ...cfg.message } : null,
        image: imageFile ? { id: live.image, file: imageFile, ...cfg.image } : null,
        logos: data.logos
            .filter(l => l.visible && fileOf(l.assetId))
            .map(l => ({ id: l.id, file: fileOf(l.assetId), position: l.position, size: l.size, opacity: l.opacity })),
        fonts: (assets || []).filter(a => a.kind === 'font').map(a => ({ family: a.name, file: a.file }))
    };
}

/** Welche Menüpunkte gerade etwas auf Sendung haben (für die roten Punkte in der Navigation) */
function liveSummary(state) {
    return {
        lowerthirds: !!state.lowerThird,
        ticker: !!state.ticker,
        timer: !!state.timer,
        logos: state.logos.length > 0,
        messages: !!state.message,
        images: !!state.image,
        output: !!state.background.image
    };
}

/** Welche der eingeblendeten Grafiken auch auf dem Liedtafel-Fenster zu sehen sind */
function onTafelSummary(state) {
    const o = state.tafelOverlays || {};
    return {
        lowerthirds: !!(o.lowerThird && state.lowerThird),
        ticker: !!(o.ticker && state.ticker),
        timer: !!(o.timer && state.timer),
        logos: !!(o.logos && state.logos.length),
        messages: !!(o.message && state.message),
        images: !!(o.image && state.image)
    };
}

module.exports = { buildProgramState, fillTemplate, songLowerThird, songKey, liveSummary, onTafelSummary, resolveIcon, SEPARATORS };
