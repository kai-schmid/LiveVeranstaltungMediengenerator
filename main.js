const path = require('path');
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const updateCheck = require('./src/main/update-check');
const displays = require('./src/main/displays');
const previewWindow = require('./src/main/preview-window');
const { uploadStillToAtem } = require('./src/main/atem-upload');
const { TallyService } = require('./src/main/tally/tally-service');

let mainWindow = null;
const tallyService = new TallyService();

const APP_ICON = path.join(__dirname, 'src', 'icons', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

// Sorgt unter Windows dafür, dass Taskleiste und Startmenü das App-Icon (statt des Electron-Icons) verwenden
if (process.platform === 'win32') {
    app.setAppUserModelId('de.liedertafel.atem');
}

function sendToMainWindow(channel, payload) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, payload);
    }
}

function createMainWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 820,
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
        previewWindow.close();
        mainWindow = null;
    });
}

function registerIpcHandlers() {
    ipcMain.handle('get-displays', () => displays.getDisplayList());

    ipcMain.on('set-fullscreen-preview', (event, { enable, displayId } = {}) => {
        if (enable) {
            previewWindow.open(displayId);
        } else {
            previewWindow.close();
        }
    });

    ipcMain.on('update-preview-image', (event, dataUrl) => {
        previewWindow.sendFrame(dataUrl);
    });

    ipcMain.handle('upload-to-atem', (event, params) => uploadStillToAtem(params));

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
    registerIpcHandlers();
    createMainWindow();

    previewWindow.onClosed(() => sendToMainWindow('fullscreen-preview-closed'));
    displays.watchDisplayChanges(() => sendToMainWindow('displays-updated', displays.getDisplayList()));
    tallyService.on('status', (status) => sendToMainWindow('tally-status', status));
});

// Webserver und ATEM-Verbindung sauber beenden, damit der Port sofort wieder frei ist
let quitting = false;
app.on('before-quit', (event) => {
    if (quitting) return;
    quitting = true;
    event.preventDefault();
    tallyService.stop().finally(() => app.quit());
});
