// Tally-Website: zeigt Programm/Vorschau aller ATEM-Eingänge und einzelne Eingänge im Vollbild.
// Daten kommen per Server-Sent Events von der Liedertafel-App (/events).
(function () {
    'use strict';

    const CONTROLS_HIDE_MS = 3000;
    const HASH_PREFIX = '#/eingang/';

    const el = id => document.getElementById(id);
    const overview = el('overview');
    const light = el('light');
    const keepAwakeVideo = el('keepAwake');

    let snapshot = null;          // letzte Daten von der App
    let serverReachable = false;  // Verbindung Browser <-> Liedertafel-App
    let selectedId = null;        // Eingang im Vollbild (null = Übersicht)
    let hideControlsTimer = null;
    let wakeLock = null;
    let keepAwakeActive = false;  // soll der Bildschirm gerade wach bleiben?

    // ---------- Zustand eines Eingangs ----------

    function stateOf(input) {
        if (!input) return { cls: 'idle', label: '' };
        if (input.program) return { cls: 'program', label: 'Programm' };
        if (input.preview) return { cls: 'preview', label: 'Vorschau' };
        return { cls: 'idle', label: 'Frei' };
    }

    function findInput(id) {
        return snapshot && snapshot.inputs.find(i => i.id === id);
    }

    // Kein gültiger Zustand? Dann nie Rot/Grün zeigen, sondern deutlich "offline"
    function problemText() {
        if (!serverReachable) return 'Keine Verbindung zur Liedertafel';
        if (!snapshot || !snapshot.atem.connected) return 'ATEM nicht verbunden';
        return '';
    }

    // ---------- Übersicht ----------

    function renderConnection() {
        const badge = el('connection');
        const problem = problemText();
        if (problem) {
            badge.textContent = problem;
            badge.className = `connection ${serverReachable ? 'warn' : 'error'}`;
        } else {
            const model = snapshot.atem.model ? `${snapshot.atem.model} · ` : '';
            badge.textContent = `${model}verbunden`;
            badge.className = 'connection ok';
        }
    }

    function renderOverview() {
        const container = el('inputs');
        const inputs = snapshot ? snapshot.inputs : [];
        el('empty').hidden = inputs.length > 0;

        // Kacheln wiederverwenden, damit der Fokus beim Aktualisieren erhalten bleibt
        const existing = new Map([...container.children].map(tile => [Number(tile.dataset.id), tile]));
        const tiles = inputs.map(input => {
            let tile = existing.get(input.id);
            if (!tile) {
                tile = document.createElement('button');
                tile.type = 'button';
                tile.className = 'input-tile';
                tile.dataset.id = String(input.id);
                tile.innerHTML = '<span class="short"></span><span class="long"></span><span class="state"></span>';
                tile.addEventListener('click', () => openLight(input.id, true));
            }
            const state = stateOf(input);
            tile.classList.toggle('program', input.program);
            tile.classList.toggle('preview', input.preview);
            tile.querySelector('.short').textContent = input.shortName;
            tile.querySelector('.long').textContent = input.longName;
            tile.querySelector('.state').textContent = state.cls === 'idle' ? '' : state.label;
            tile.setAttribute('aria-label', `${input.longName}: ${state.label}`);
            return tile;
        });
        container.replaceChildren(...tiles);
        renderConnection();
    }

    // ---------- Vollbild ----------

    function renderLight() {
        if (selectedId === null) return;
        const input = findInput(selectedId);
        const problem = problemText();
        const state = problem ? { cls: 'offline', label: '' } : stateOf(input);

        light.classList.remove('program', 'preview', 'idle', 'offline');
        light.classList.add(state.cls);
        el('lightName').textContent = input ? input.longName : `Eingang ${selectedId}`;
        el('lightState').textContent = state.label;

        const warning = problem || (snapshot && snapshot.atem.connected && !input ? 'Eingang nicht vorhanden' : '');
        el('lightWarning').textContent = warning;
        el('lightWarning').hidden = !warning;
        document.title = input ? `Tally – ${input.longName}` : 'Tally';
    }

    function render() {
        renderOverview();
        renderLight();
    }

    /** @param fromUserGesture true bei Antippen – nur dann erlauben Browser Vollbild & Video */
    function openLight(id, fromUserGesture) {
        selectedId = id;
        if (location.hash !== HASH_PREFIX + id) history.pushState(null, '', HASH_PREFIX + id);
        overview.hidden = true;
        light.hidden = false;
        renderLight();
        showControlsBriefly();

        if (fromUserGesture) {
            el('tapToStart').hidden = true;
            enterFullscreen();
            keepScreenAwake();
        } else {
            // z.B. Lesezeichen/Neuladen: Vollbild braucht einmal Antippen
            el('tapToStart').hidden = false;
        }
    }

    function closeLight(updateHistory = true) {
        selectedId = null;
        light.hidden = true;
        overview.hidden = false;
        document.title = 'Tally';
        releaseScreenAwake();
        exitFullscreen();
        if (updateHistory && location.hash) history.pushState(null, '', location.pathname);
        renderOverview();
    }

    function showControlsBriefly() {
        light.classList.remove('controls-hidden');
        clearTimeout(hideControlsTimer);
        hideControlsTimer = setTimeout(() => light.classList.add('controls-hidden'), CONTROLS_HIDE_MS);
    }

    function enterFullscreen() {
        const root = document.documentElement;
        const request = root.requestFullscreen || root.webkitRequestFullscreen;
        if (request && !document.fullscreenElement && !document.webkitFullscreenElement) {
            try {
                const result = request.call(root, { navigationUI: 'hide' });
                if (result && result.catch) result.catch(() => {});
            } catch (e) { /* z.B. iPhone: kein Vollbild für Webseiten – Seite füllt trotzdem den Bildschirm */ }
        }
    }

    function exitFullscreen() {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit && (document.fullscreenElement || document.webkitFullscreenElement)) {
            try {
                const result = exit.call(document);
                if (result && result.catch) result.catch(() => {});
            } catch (e) { /* ignorieren */ }
        }
    }

    // ---------- Bildschirm wach halten ----------
    // 1. Wake-Lock-API (nur in "sicheren" Umgebungen, z.B. https oder localhost)
    // 2. zusätzlich immer: stummes Endlos-Video hinter dem Tally-Licht. Im lokalen Netz (http://)
    //    gibt es keine Wake-Lock-API; Handys/Tablets schalten während einer sichtbaren Videowiedergabe
    //    aber nicht ab. Das Video läuft auch neben dem Wake-Lock, falls dieser unterwegs verloren geht.

    function playKeepAwakeVideo() {
        keepAwakeVideo.hidden = false;
        try {
            const result = keepAwakeVideo.play();
            if (result && result.catch) result.catch(() => {});
        } catch (e) { /* ignorieren */ }
    }

    async function keepScreenAwake() {
        keepAwakeActive = true;
        playKeepAwakeVideo();
        if ('wakeLock' in navigator && window.isSecureContext && !wakeLock) {
            try {
                wakeLock = await navigator.wakeLock.request('screen');
                wakeLock.addEventListener('release', () => { wakeLock = null; });
            } catch (e) { /* Video übernimmt */ }
        }
    }

    function releaseScreenAwake() {
        keepAwakeActive = false;
        if (wakeLock) {
            wakeLock.release().catch(() => {});
            wakeLock = null;
        }
        keepAwakeVideo.pause();
        keepAwakeVideo.hidden = true;
    }

    // Manche Browser halten das Video selbst an (z.B. Energiesparmodus) -> sofort weiterspielen
    keepAwakeVideo.addEventListener('pause', () => {
        if (keepAwakeActive && document.visibilityState === 'visible') setTimeout(playKeepAwakeVideo, 500);
    });

    // Browser geben den Wake-Lock beim Wechsel in den Hintergrund frei -> beim Zurückkehren neu anfordern
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && keepAwakeActive) keepScreenAwake();
    });

    // ---------- Navigation ----------

    function idFromHash() {
        if (!location.hash.startsWith(HASH_PREFIX)) return null;
        const id = parseInt(location.hash.slice(HASH_PREFIX.length), 10);
        return Number.isInteger(id) ? id : null;
    }

    window.addEventListener('popstate', () => {
        const id = idFromHash();
        if (id === null) closeLight(false);
        else openLight(id, false);
    });

    el('backBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        closeLight();
    });
    el('tapToStart').addEventListener('click', (e) => {
        e.stopPropagation();
        el('tapToStart').hidden = true;
        enterFullscreen();
        keepScreenAwake();
        showControlsBriefly();
    });
    light.addEventListener('click', showControlsBriefly);
    light.addEventListener('mousemove', showControlsBriefly);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && selectedId !== null) closeLight();
    });

    // ---------- Daten von der App ----------

    function connect() {
        const source = new EventSource('events');
        source.onopen = () => {
            serverReachable = true;
            render();
        };
        source.onmessage = (event) => {
            try {
                snapshot = JSON.parse(event.data);
                serverReachable = true;
                render();
            } catch (e) { /* unvollständige Nachricht ignorieren */ }
        };
        source.onerror = () => {
            // EventSource verbindet sich selbst neu; bis dahin deutlich "offline" anzeigen
            serverReachable = false;
            render();
        };
    }

    const initialId = idFromHash();
    if (initialId !== null) openLight(initialId, false);
    render();
    connect();
}());
