// Electron-Hauptprozess der Render-Tests: öffnet ein unsichtbares Fenster, lässt dort die Tests laufen
// und beendet sich mit Exit-Code 0 (alles grün) oder 1.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { runTallyWebTests } = require('./tally-web-tests');
const { runGraphicsWebTests } = require('./graphics-web-tests');

// Ohne Nutzerinteraktion dürfen Videos sonst nicht starten (die Tally-Seite spielt ein Wach-halten-Video)
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// Mit GPU laufen die Tests in Sekunden. Ohne GPU (z.B. in CI) zeichnet Chromium per Software
// und braucht pro Full-HD-Bild mehrere Sekunden – daher das großzügige Zeitlimit.
const TIMEOUT_MS = 180000;

app.whenReady().then(() => {
    const timer = setTimeout(() => {
        console.error(`✖ Render-Tests nach ${TIMEOUT_MS / 1000} s abgebrochen.`);
        app.exit(1);
    }, TIMEOUT_MS);

    ipcMain.once('render-tests-done', async (event, render) => {
        // Danach: Browser-Tests der Tally-Website
        let web = { passed: 0, failed: 1 };
        try {
            web = await runTallyWebTests(line => console.log(line));
        } catch (err) {
            console.error('✖ Tally-Website-Tests abgebrochen:', err);
        }
        // Danach: Browser-Tests der Grafik-Ausgabe (Browser-Quelle)
        let gfx = { passed: 0, failed: 1 };
        try {
            gfx = await runGraphicsWebTests(line => console.log(line));
        } catch (err) {
            console.error('✖ Grafik-Ausgabe-Tests abgebrochen:', err);
        }
        clearTimeout(timer);
        const passed = render.passed + web.passed + gfx.passed;
        const failed = render.failed + web.failed + gfx.failed;
        console.log(`\n${passed} bestanden, ${failed} fehlgeschlagen`);
        app.exit(failed === 0 && passed > 0 ? 0 : 1);
    });
    ipcMain.on('render-tests-log', (event, line) => console.log(line));

    const win = new BrowserWindow({
        show: false,
        width: 800,
        height: 600,
        webPreferences: { nodeIntegration: true, contextIsolation: false }
    });
    win.webContents.on('render-process-gone', (event, details) => {
        console.error('✖ Renderer abgestürzt:', details.reason);
        app.exit(1);
    });
    win.loadFile(path.join(__dirname, 'render-tests.html'));
});
