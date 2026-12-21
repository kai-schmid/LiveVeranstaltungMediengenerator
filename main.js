const path = require('path');
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const updateCheck = require('./src/main/update-check');
const displays = require('./src/main/displays');
const { uploadStillToAtem } = require('./src/main/atem-upload');
const { setChromaKey } = require('./src/main/atem-keyer');
const { TallyService } = require('./src/main/tally/tally-service');
const { AssetStore } = require('./src/main/assets/asset-store');
const { registerSchemePrivileges, registerAssetProtocol } = require('./src/main/assets/asset-protocol');
const { GraphicsHub } = require('./src/main/graphics/graphics-hub');
const { OutputWindows } = require('./src/main/graphics/output-windows');
const { GraphicsService } = require('./src/main/graphics/graphics-service');

let mainWindow = null;
let assetStore = null;
const tallyService = new TallyService();
const graphicsHub = new GraphicsHub();
const outputWindows = new OutputWindows(graphicsHub);
const graphicsService = new GraphicsService({
    hub: graphicsHub,
    resolveAsset: file => (assetStore ? assetStore.resolveFile(file) : null)
});

const APP_ICON = path.join(__dirname, 'src', 'icons', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

// Sorgt unter Windows dafür, dass Taskleiste und Startmenü das App-Icon (statt des Electron-Icons) verwenden
if (process.platform === 'win32') {
    app.setAppUserModelId('de.liedertafel.atem');
}

// Bilder & Schriften aus dem Asset-Speicher (lt-asset://) – muss vor "ready" angemeldet werden
registerSchemePrivileges();

function sendToMainWindow(channel, payload) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, payload);
    }
}

function createMainWindow() {
    mainWindow = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1100,
        minHeight: 700,
        title: 'ATEM Constellation HD - Liedertafel Generator',
        autoHideMenuBar: true,
        icon: APP_ICON,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    mainWindow.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));

    mainWindow.on('closed', () => {
        outputWindows.closeAll();
        mainWindow = null;
    });
}

function registerIpcHandlers() {
    ipcMain.handle('get-displays', () => displays.getDisplayList());

    // Ausgabefenster (Liedtafel, Fill, Key)
    ipcMain.on('output-set', (event, { role, enable, displayId } = {}) => {
        if (enable) outputWindows.open(role, displayId);
        else outputWindows.close(role);
    });

    // Grafik-Zustand und Bild der Liedtafel an alle Ausgaben verteilen
    ipcMain.on('graphics-state', (event, state) => graphicsHub.setState(state));
    ipcMain.on('update-preview-image', (event, png) => graphicsHub.setTafelFrame(png));

    // Browser-Quelle
    ipcMain.handle('graphics-server-configure', (event, config) => graphicsService.configure(config || {}));
    ipcMain.handle('graphics-open-page', (event, query) => {
        const { running, port } = graphicsService.status();
        if (!running) return false;
        const suffix = query === 'key' || query === 'tafel' ? `?mode=${query}` : '';
        return shell.openExternal(`http://localhost:${port}/${suffix}`).then(() => true);
    });

    // Asset-Speicher (Bilder, Logos, Schriften)
    ipcMain.handle('assets-list', () => assetStore.list());
    ipcMain.handle('assets-add', (event, { name, kind, bytes }) => assetStore.add({ name, kind, bytes }));
    ipcMain.handle('assets-remove', (event, id) => assetStore.remove(id));
    ipcMain.handle('assets-rename', (event, { id, name }) => assetStore.rename(id, name));
    ipcMain.handle('assets-export', () => assetStore.exportAll());
    ipcMain.handle('assets-import', (event, list) => assetStore.importAll(list));

    ipcMain.handle('upload-to-atem', (event, params) => uploadStillToAtem(params));
    ipcMain.handle('atem-set-chroma', (event, params) => setChromaKey(params || {}));

    ipcMain.handle('get-app-version', () => app.getVersion());
    ipcMain.handle('check-for-updates', () => updateCheck.checkForUpdates());
    ipcMain.handle('open-external', (event, url) => {
        if (!updateCheck.isAllowedExternalUrl(url)) return false;
        return shell.openExternal(url).then(() => true);
    });

    // Tally-Licht über Website
    ipcMain.handle('tally-configure', (event, config) => tallyService.configure(config || {}));
    ipcMain.handle('tally-open-page', () => {
        const { running, port } = tallyService.status();
        if (!running) return false;
        return shell.openExternal(`http://localhost:${port}/`).then(() => true);
    });
}

app.whenReady().then(() => {
    assetStore = new AssetStore(path.join(app.getPath('userData'), 'assets'));
    registerAssetProtocol(assetStore);
    registerIpcHandlers();
    createMainWindow();

    outputWindows.onClosed(role => sendToMainWindow('output-closed', role));
    displays.watchDisplayChanges(() => sendToMainWindow('displays-updated', displays.getDisplayList()));
    tallyService.on('status', (status) => sendToMainWindow('tally-status', status));
    graphicsService.on('status', (status) => sendToMainWindow('graphics-server-status', status));
});

// Webserver und ATEM-Verbindung sauber beenden, damit die Ports sofort wieder frei sind
let quitting = false;
app.on('before-quit', (event) => {
    if (quitting) return;
    quitting = true;
    event.preventDefault();
    Promise.allSettled([tallyService.stop(), graphicsService.stop()]).finally(() => app.quit());
});
