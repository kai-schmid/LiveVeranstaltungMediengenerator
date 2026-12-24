// Liest die aktuellen Bedienelemente in ein reines Objekt ein.
// Die Zeichenfunktionen arbeiten nur mit diesem Objekt und greifen nicht selbst aufs DOM zu.

const byId = id => document.getElementById(id);
const value = id => byId(id).value;
const number = id => parseFloat(value(id));
const percent = id => number(id) / 100;
const checked = id => byId(id).checked;

// Einstellungen einer Bild-Ebene ('bg' = Hintergrund, 'tex' = Holz/Tafel)
function readImageLayer(prefix) {
    return {
        mode: value(`${prefix}Mode`),                // 'tile' | 'cover'
        scale: percent(`${prefix}Scale`),            // Faktor, 0.5 = 50 %
        brightness: number(`${prefix}Brightness`),   // in %
        tintColor: value(`${prefix}TintColor`),
        tintAlpha: percent(`${prefix}TintOpacity`),  // 0..1
        seamless: checked('seamlessTile')
    };
}

function readRenderConfig() {
    const [width, height] = value('resolution').split('x').map(Number);

    return {
        width,
        height,
        background: readImageLayer('bg'),
        texture: readImageLayer('tex'),
        // Wirkt zusätzlich auf Hintergrund, Tafel, Rahmen und Leisten (nicht auf Text)
        master: {
            brightness: number('masterBrightness'),
            tintColor: value('masterTintColor'),
            tintAlpha: percent('masterTintOpacity')
        },
        board: {
            style: value('boardStyle'),            // 'spruce' | 'wood' | 'dark'
            opacity: percent('boxOpacity'),
            scale: percent('boardScale'),
            widthFactor: percent('boardWidth'),    // Breite relativ zu 16:9 (1 = Standard)
            heightFactor: percent('boardHeight'),  // Höhe relativ zu 16:9
            posX: percent('boardPosX'),
            posY: percent('boardPosY'),
            borderMode: value('borderMode'),       // 'style' | 'custom' | 'wood' | 'texture'
            customBorder: { outer: value('customBorderColor'), inner: value('customInnerBorderColor') },
            frameTint: percent('frameTextureTint'), // Tönung des Textur-Rahmens 0..1
            topDivider: checked('topDivider')       // Leiste über der ersten Reihe
        },
        text: {
            strophenSize: number('strophenSize'),
            showPrefix: checked('showStrPrefix'),
            mode: value('textMode'),               // 'plain' | 'cards' | 'digitCards'
            cardColor: value('cardColor'),
            cardHeight: percent('cardHeight'),     // Anteil der Zeilenhöhe 0..1
            cardGap: number('cardGap'),            // Abstand der Ziffern-Karten (Basis-Pixel)
            font: value('tafelFont') || 'Arial',   // Schriftart der Tafel
            showTitles: checked('showTitles'),     // Liedtitel hinter den Strophen
            titleSize: number('titleSize'),
            customColors: checked('useCustomTextColor')
                ? { number: value('numberTextColor'), strophen: value('strophenTextColor') }
                : null
        }
    };
}

function readAtemConfig() {
    return {
        ip: value('atemIp').trim(),
        slot: parseInt(value('poolSlot'), 10) - 1,   // ATEM zählt ab 0
        mp: parseInt(value('mediaPlayer'), 10)
    };
}

const int = (id, fallback) => {
    const n = parseInt(value(id), 10);
    return Number.isFinite(n) ? n : fallback;
};

// Design je Einblendungsart: Präfix der Element-IDs (th<Präfix>Style …) und welche Felder es gibt
const OVERLAY_DESIGN = {
    lowerThird: { prefix: 'Lt', logo: true, text: true },
    ticker: { prefix: 'Tk', logo: true, text: true },
    timer: { prefix: 'Tm', logo: false, text: true },
    message: { prefix: 'Ms', logo: true, text: true },
    image: { prefix: 'Img', logo: false, text: false }
};

function readOverlayDesign({ prefix, logo, text }) {
    const id = name => `th${prefix}${name}`;
    let custom = null;
    if (checked(id('Custom'))) {
        custom = { accent: value(id('Accent')), box: value(id('Box')), boxOpacity: percent(id('BoxOpacity')) };
        if (text) Object.assign(custom, { text: value(id('Text')), text2: value(id('Text2')), font: value(id('Font')).trim() });
    }
    return {
        style: value(id('Style')),
        anim: value(id('Anim')),
        logoId: logo ? value(id('Logo')) : '',
        custom
    };
}

// Einstellungen der Grafik-Ausgabe (Design, Hintergrund, Bauchbinde, Ticker, Timer …)
function readGraphicsConfig() {
    const overlays = {};
    Object.entries(OVERLAY_DESIGN).forEach(([key, def]) => { overlays[key] = readOverlayDesign(def); });
    return {
        theme: {
            font: value('thFont'),
            font2: value('thFont2'),
            fontWeight: int('thFontWeight', 700),
            accent: value('thAccent'),
            box: value('thBox'),
            boxOpacity: percent('thBoxOpacity'),
            text: value('thText'),
            text2: value('thText2'),
            radius: number('thRadius'),
            scale: percent('thScale'),
            margin: number('thMargin'),
            animMs: number('thAnimMs'),
            animType: value('thAnimType'),
            shadow: checked('thShadow'),
            overlays,
            // Festlicher Stil (Sechseck mit Sternenhimmel) – je Jahreszeit über Vorlagen einstellbar
            festive: {
                dark: value('thFxDark'),
                dark2: value('thFxDark2'),
                textureId: value('thFxTexture'),
                light: value('thFxLight'),
                lightOpacity: percent('thFxLightOpacity'),
                text1: value('thFxText1'),
                text2: value('thFxText2'),
                highlight: value('thFxHighlight'),
                font1: value('thFxFont1').trim(),
                font2: value('thFxFont2').trim(),
                particles: value('thFxParticles'),
                particleColor: value('thFxParticleColor'),
                uppercase: checked('thFxUpper'),
                glow: checked('thFxGlow'),
                mirror: value('thFxMirror') || 'auto'
            }
        },
        background: {
            mode: value('bgKeyMode'),
            color: value('bgKeyColor'),
            imageId: value('bgImage'),
            imageFit: value('bgImageFit')
        },
        // Welche Einblendungen zusätzlich auf dem Liedtafel-Fenster erscheinen (die Key-Ausgabe zeigt immer alle)
        tafelOverlays: {
            lowerThird: checked('tafelShowLowerThird'),
            ticker: checked('tafelShowTicker'),
            timer: checked('tafelShowTimer'),
            logos: checked('tafelShowLogos'),
            message: checked('tafelShowMessage'),
            image: checked('tafelShowImage')
        },
        lowerThird: {
            position: value('ltPosition'),
            bottom: number('ltBottom'),
            // Sekunden bis zum automatischen Ausblenden (0 = bleibt stehen)
            autoHide: checked('ltAutoHideOn') ? Math.max(1, int('ltAutoHide', 8)) : 0,
            autoHideSongs: checked('ltAutoHideSongs'),
            songLine1: value('ltSongLine1'),
            songLine2: value('ltSongLine2'),
            songIcon: value('ltSongIcon')
        },
        ticker: {
            label: value('tkLabel').trim(),
            mode: value('tkMode'),
            speed: number('tkSpeed'),
            flipSeconds: Math.max(2, int('tkFlipSeconds', 6)),
            position: value('tkPosition'),
            separator: value('tkSeparator')
        },
        timer: {
            mode: value('tmMode'),
            durationMs: (Math.max(0, int('tmMinutes', 0)) * 60 + Math.max(0, int('tmSeconds', 0))) * 1000,
            target: value('tmTarget'),
            label: value('tmLabel').trim(),
            endText: value('tmEndText').trim(),
            warnSeconds: Math.max(0, int('tmWarn', 0)),
            position: value('tmPosition'),
            size: number('tmSize'),
            showSeconds: checked('tmShowSeconds')
        },
        message: {
            position: value('msPosition'),
            size: number('msSize'),
            width: number('msWidth')
        },
        image: {
            mode: value('imgMode'),
            fit: value('imgFit'),
            x: number('imgX'),
            y: number('imgY'),
            width: number('imgWidth')
        }
    };
}

module.exports = { readRenderConfig, readAtemConfig, readGraphicsConfig, OVERLAY_DESIGN };
