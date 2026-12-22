// Baut nach jeder Änderung das Programm neu und verteilt es an die Ausgaben (Main-Prozess) und die Vorschau.
const { ipcRenderer } = require('electron');
const data = require('./data');
const assets = require('./assets');
const { readGraphicsConfig } = require('../config');
const { buildProgramState } = require('./program');
const { createGraphicsRenderer } = require('../../../graphics/graphics-renderer');

// Zwei Vorschauen: Liedtafel-Fenster (Tafel + ausgewählte Einblendungen) und Key-Ausgabe (nur Einblendungen)
let tafelPreview = null;
let keyPreview = null;
let scheduled = false;
let lastState = null;
const listeners = new Set();

function publishNow() {
    scheduled = false;
    const state = buildProgramState({ cfg: readGraphicsConfig(), data: data.get(), live: data.live, assets: assets.list() });
    lastState = state;
    ipcRenderer.send('graphics-state', state);
    if (tafelPreview) tafelPreview.apply(state);
    if (keyPreview) keyPreview.apply(state);
    listeners.forEach(fn => fn(state));
}

/** Mehrere Änderungen in einem Durchlauf werden zu einer Sendung zusammengefasst */
function publish() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(publishNow);
}

function onPublished(fn) {
    listeners.add(fn);
}

function current() {
    return lastState;
}

/** Bild der Liedtafel für die Vorschau (die Ausgaben bekommen es als PNG über outputs.js) */
function setTafelFrame(canvas) {
    if (tafelPreview) tafelPreview.setTafelFrame(canvas);
}

function fitPreview() {
    if (tafelPreview) tafelPreview.fit();
    if (keyPreview) keyPreview.fit();
}

function init({ tafelElement, keyElement }) {
    tafelPreview = createGraphicsRenderer(tafelElement, { assetBase: assets.ASSET_BASE, mode: 'tafel' });
    keyPreview = createGraphicsRenderer(keyElement, { assetBase: assets.ASSET_BASE, mode: 'fill' });
    data.onChange(publish);
    assets.onChange(publish);
}

module.exports = { init, publish, publishNow, onPublished, current, setTafelFrame, fitPreview };
