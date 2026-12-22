// Einstiegspunkt der Oberfläche: verbindet die einzelnen Module miteinander.
const settings = require('./settings');
const songs = require('./songs');
const imageStore = require('./images');
const outputs = require('./outputs');
const valueDialog = require('./value-dialog');
const actions = require('./actions');
const backup = require('./backup');
const update = require('./update');
const boardRatio = require('./board-ratio');
const tally = require('./tally');
const nav = require('./nav');
const graphicsData = require('./graphics/data');
const assets = require('./graphics/assets');
const controller = require('./graphics/controller');
const lowerThirds = require('./graphics/lower-thirds');
const ticker = require('./graphics/ticker');
const timer = require('./graphics/timer');
const logos = require('./graphics/logos');
const messages = require('./graphics/messages');
const graphicImages = require('./graphics/images');
const design = require('./graphics/design');
const icons = require('./graphics/icons');
const { readRenderConfig } = require('./config');
const { runMigrations } = require('./migrations');
const { renderTafel } = require('./render/tafel');

const canvas = document.getElementById('tafelCanvas');
let started = false;   // erst zeichnen, wenn alle Module bereit sind (Schriften laden z.B. früher)

function render() {
    if (!started) return;
    boardRatio.update();
    renderTafel(canvas, readRenderConfig(), songs.getVisibleSongs(), imageStore.images);
    controller.setTafelFrame(canvas);
    outputs.pushFrame();
}

function hideAll() {
    lowerThirds.hide();
    graphicsData.hideAll();
}

async function start() {
    runMigrations();
    graphicsData.load();
    // Bildliste vor den Einstellungen laden, damit gespeicherte Bild-Auswahlen ihre Option finden
    await assets.init({
        onFontReady: () => {
            render();
            if (started) controller.publish();
        }
    });

    icons.init();   // Symbol-Auswahlen brauchen ihre Optionen, bevor die Einstellungen geladen werden
    settings.init({ onRender: render, onGraphics: controller.publish });
    valueDialog.init({ onApply: settings.setValue });
    boardRatio.init({ setValue: settings.setValue });
    controller.init({
        tafelElement: document.getElementById('tafelPreview'),
        keyElement: document.getElementById('keyPreview')
    });
    controller.onPublished((state) => {
        nav.updateLive(state);
        songs.refreshLiveMarkers();
    });

    songs.init({
        onSongsChanged: () => {
            render();
            songs.refreshLiveMarkers();
        },
        onShowSong: lowerThirds.toggleSong,
        isLive: lowerThirds.isSongLive
    });
    lowerThirds.init();
    ticker.init();
    timer.init();
    logos.init();
    messages.init();
    graphicImages.init();
    design.init();

    imageStore.init({ onImagesChanged: render });
    actions.init(canvas);
    backup.init({
        onImported: () => {
            render();
            controller.publish();
            tally.apply();
        }
    });
    tally.init();
    nav.init({ onHideAll: hideAll, onView: () => requestAnimationFrame(controller.fitPreview) });
    update.init().catch((e) => console.warn('Update-Hinweis nicht verfügbar:', e));

    started = true;
    render();
    controller.publishNow();
    await outputs.init({ canvas });
}

start();
