// Füllt einen rechteckigen Bereich mit einem Bild – gekachelt oder als Vollbild –
// inklusive Helligkeit und optionaler Farbtönung der jeweiligen Ebene.
const { getEdgeBalancedTile } = require('./seamless-tile');

const MIN_TILE_SIZE = 16;
const TILE_OVERLAP = 0.8;   // verhindert feine Lücken zwischen den Kacheln

function drawTiled(ctx, img, area, scale, seamless) {
    const source = seamless ? getEdgeBalancedTile(img) : img;
    const tileW = Math.max(MIN_TILE_SIZE, img.width * scale);
    const tileH = Math.max(MIN_TILE_SIZE, img.height * scale);

    let col = 0;
    for (let x = area.x; x < area.x + area.w; x += tileW, col++) {
        let row = 0;
        for (let y = area.y; y < area.y + area.h; y += tileH, row++) {
            // Bei nahtlosem Modus jede zweite Kachel spiegeln
            const flipX = seamless && (col % 2 === 1);
            const flipY = seamless && (row % 2 === 1);
            ctx.save();
            ctx.translate(x + (flipX ? tileW : 0), y + (flipY ? tileH : 0));
            ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
            ctx.drawImage(source, 0, 0, tileW + TILE_OVERLAP, tileH + TILE_OVERLAP);
            ctx.restore();
        }
    }
}

// Mit Helligkeit werden die Kacheln erst ungefiltert zusammengesetzt und dann in einem Schritt
// gefiltert – ein Filter je Kachel ist ohne Grafikbeschleunigung sehr langsam.
function drawTiledFiltered(ctx, img, area, scale, seamless, filter) {
    if (filter === 'none') {
        drawTiled(ctx, img, area, scale, seamless);
        return;
    }
    const ox = Math.floor(area.x);
    const oy = Math.floor(area.y);
    const layer = document.createElement('canvas');
    layer.width = Math.max(1, Math.ceil(area.x + area.w) - ox);
    layer.height = Math.max(1, Math.ceil(area.y + area.h) - oy);
    const lctx = layer.getContext('2d');
    lctx.translate(-ox, -oy);
    drawTiled(lctx, img, area, scale, seamless);

    ctx.filter = filter;
    ctx.drawImage(layer, ox, oy);
    ctx.filter = 'none';
}

function drawCover(ctx, img, area, scale) {
    const imgRatio = img.width / img.height;
    let baseW = area.w;
    let baseH = area.h;

    if (imgRatio > area.w / area.h) {
        baseW = area.h * imgRatio;
    } else {
        baseH = area.w / imgRatio;
    }

    const zoom = Math.max(0.2, scale * 2);
    const drawW = baseW * zoom;
    const drawH = baseH * zoom;
    ctx.drawImage(img, area.x + (area.w - drawW) / 2, area.y + (area.h - drawH) / 2, drawW, drawH);
}

// Farbtönung eines Bereichs: multiplizieren + leicht überlagern
function applyTint(ctx, area, layer) {
    if (layer.tintAlpha <= 0) return;
    ctx.save();
    ctx.shadowColor = 'transparent';
    if (layer.brightness !== 100) ctx.filter = `brightness(${layer.brightness}%)`;
    ctx.fillStyle = layer.tintColor;

    ctx.globalAlpha = layer.tintAlpha;
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillRect(area.x, area.y, area.w, area.h);

    ctx.globalAlpha = layer.tintAlpha * 0.45;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillRect(area.x, area.y, area.w, area.h);
    ctx.restore();
}

/**
 * @param area  {x, y, w, h}
 * @param layer Ebenen-Einstellungen aus readRenderConfig().background bzw. .texture
 */
function drawImageFill(ctx, img, area, layer) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(area.x, area.y, area.w, area.h);
    ctx.clip();

    const brightness = layer.brightness !== 100 ? `brightness(${layer.brightness}%)` : 'none';
    if (layer.mode === 'tile') {
        drawTiledFiltered(ctx, img, area, layer.scale, layer.seamless, brightness);
    } else {
        ctx.filter = brightness;
        drawCover(ctx, img, area, layer.scale);
        ctx.filter = 'none';
    }

    applyTint(ctx, area, layer);
    ctx.restore();
}

module.exports = { drawImageFill, applyTint };
