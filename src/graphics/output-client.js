// Verbindet die Ausgabeseite mit der App:
//   ?transport=ipc  -> Electron-Ausgabefenster (Daten per IPC aus dem Main-Prozess)
//   sonst           -> Browser-Quelle über den eingebauten Webserver (Server-Sent Events)
//   ?mode=key       -> Key-Signal (weiß auf schwarz) statt Fill
//   ?mode=tafel     -> Liedtafel mit den dafür ausgewählten Einblendungen
(function () {
    const params = new URLSearchParams(location.search);
    const mode = ['key', 'tafel'].includes(params.get('mode')) ? params.get('mode') : 'fill';
    const transport = params.get('transport') === 'ipc' ? 'ipc' : 'sse';
    const assetBase = transport === 'ipc' ? 'lt-asset://asset/' : 'assets/';

    const renderer = window.LTGraphics.createGraphicsRenderer(document.getElementById('root'), { assetBase, mode });

    // PNG-Bytes bzw. Blob der Liedtafel in die Ebene übernehmen
    let frameSeq = 0;
    async function showTafel(blob) {
        const seq = ++frameSeq;
        if (!blob) {
            renderer.setTafelFrame(null);
            return;
        }
        try {
            const bitmap = await createImageBitmap(blob);
            if (seq === frameSeq) renderer.setTafelFrame(bitmap);
            if (bitmap.close) bitmap.close();
        } catch (e) {
            // defektes Bild: altes behalten
        }
    }

    function initIpc() {
        const { ipcRenderer } = require('electron');
        document.body.classList.add('in-window');
        ipcRenderer.on('graphics-state', (e, state) => renderer.apply(state));
        ipcRenderer.on('tafel-frame', (e, png) => showTafel(png ? new Blob([png], { type: 'image/png' }) : null));

        const hint = document.getElementById('hint');
        const names = { fill: 'Einblendungen (Fill)', key: 'Einblendungen (Key)', tafel: 'Liedtafel' };
        hint.textContent = `${names[mode]} – ESC oder Doppelklick zum Schließen`;
        hint.hidden = false;
        setTimeout(() => { hint.style.opacity = '0'; }, 4000);
        document.body.addEventListener('dblclick', () => window.close());
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') window.close();
        });
    }

    function initSse() {
        let tafelVersion = -1;
        async function loadTafel(version) {
            if (version === tafelVersion) return;
            tafelVersion = version;
            if (!version) {
                showTafel(null);
                return;
            }
            try {
                const res = await fetch(`tafel.png?v=${version}`, { cache: 'no-store' });
                if (res.ok && version === tafelVersion) showTafel(await res.blob());
            } catch (e) {
                // nächster Versuch beim nächsten Bild
            }
        }

        const events = new EventSource('events');
        events.onmessage = (ev) => {
            let msg;
            try {
                msg = JSON.parse(ev.data);
            } catch (e) {
                return;
            }
            if (msg.type === 'state') renderer.apply(msg.state);
            else if (msg.type === 'tafel') loadTafel(msg.version);
        };
    }

    if (transport === 'ipc') initIpc();
    else initSse();
})();
