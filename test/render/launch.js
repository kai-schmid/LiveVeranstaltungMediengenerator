// Startet die Render-Tests in Electron (echtes Canvas) und gibt deren Ergebnis als Exit-Code weiter.
// Aufruf: npm run test:render
const { spawn } = require('child_process');
const path = require('path');
const electronPath = require('electron');

// Läuft das Terminal selbst in Electron (z.B. VS Code), würde Electron sonst nur als Node starten
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, [path.join(__dirname, 'runner.js')], { env, stdio: 'inherit' });
child.on('exit', code => process.exit(code ?? 1));
child.on('error', err => {
    console.error('Electron konnte nicht gestartet werden:', err.message);
    process.exit(1);
});
