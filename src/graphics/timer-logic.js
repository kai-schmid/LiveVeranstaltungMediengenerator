// Rechenlogik des Timers – läuft im Ausgabefenster, in der Browser-Quelle, in der App und in Node (Tests).
// Der Zustand ist so aufgebaut, dass jede Anzeige die Zeit selbst ausrechnet: Es reicht, ihn einmal zu schicken.
//
// timer = {
//   mode: 'countdown' | 'countup' | 'until' | 'clock',
//   durationMs,            // Countdown-Länge
//   target: 'HH:MM',       // Zielzeit für 'until'
//   running, startedAt,    // läuft seit (Epoch-ms); nur bei running
//   accumulatedMs,         // bereits gelaufene Zeit vor dem letzten Start
//   warnSeconds,           // ab dieser Restzeit Warnfarbe (0 = aus)
//   showSeconds            // Uhr: Sekunden anzeigen
// }
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module && module.exports) module.exports = api;
    if (typeof window !== 'undefined') window.LTTimer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    const DAY_MS = 24 * 60 * 60 * 1000;

    function elapsedMs(timer, now) {
        const base = Number(timer.accumulatedMs) || 0;
        if (!timer.running || !timer.startedAt) return Math.max(0, base);
        return Math.max(0, base + (now - timer.startedAt));
    }

    /** Millisekunden seit Mitternacht (lokale Zeit) */
    function msOfDay(now) {
        const d = new Date(now);
        return ((d.getHours() * 60 + d.getMinutes()) * 60 + d.getSeconds()) * 1000 + d.getMilliseconds();
    }

    /** "10:30" -> ms seit Mitternacht, ungültig -> null */
    function parseTimeOfDay(text) {
        const m = /^\s*(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*$/.exec(String(text || ''));
        if (!m) return null;
        const h = Number(m[1]);
        const min = Number(m[2]);
        const sec = Number(m[3] || 0);
        if (h > 23 || min > 59 || sec > 59) return null;
        return ((h * 60 + min) * 60 + sec) * 1000;
    }

    /**
     * Aktueller Anzeigewert.
     * @returns { ms, finished, warn } – ms ist die anzuzeigende Dauer bzw. Uhrzeit (ms seit Mitternacht)
     */
    function timerValue(timer, now) {
        const warnMs = (Number(timer.warnSeconds) || 0) * 1000;
        switch (timer.mode) {
        case 'countup':
            return { ms: elapsedMs(timer, now), finished: false, warn: false };
        case 'clock':
            return { ms: msOfDay(now), finished: false, warn: false };
        case 'until': {
            const target = parseTimeOfDay(timer.target);
            if (target === null) return { ms: 0, finished: true, warn: false };
            const remaining = Math.max(0, target - msOfDay(now));
            return { ms: remaining, finished: remaining === 0, warn: warnMs > 0 && remaining > 0 && remaining <= warnMs };
        }
        case 'countdown':
        default: {
            const remaining = Math.max(0, (Number(timer.durationMs) || 0) - elapsedMs(timer, now));
            return { ms: remaining, finished: remaining === 0, warn: warnMs > 0 && remaining > 0 && remaining <= warnMs };
        }
        }
    }

    const pad2 = n => String(n).padStart(2, '0');

    /**
     * Dauer als "M:SS" bzw. "H:MM:SS". Countdowns runden auf (bei 0,4 s Rest steht noch 0:01 da).
     */
    function formatDuration(ms, roundUp) {
        const totalSec = roundUp ? Math.ceil(ms / 1000) : Math.floor(ms / 1000);
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
    }

    function formatClock(msInDay, showSeconds) {
        const totalSec = Math.floor((((msInDay % DAY_MS) + DAY_MS) % DAY_MS) / 1000);
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        return showSeconds ? `${pad2(h)}:${pad2(m)}:${pad2(s)}` : `${pad2(h)}:${pad2(m)}`;
    }

    /** Fertiger Anzeigetext */
    function formatTimer(timer, now) {
        const value = timerValue(timer, now);
        const text = timer.mode === 'clock'
            ? formatClock(value.ms, timer.showSeconds !== false)
            : formatDuration(value.ms, timer.mode === 'countdown' || timer.mode === 'until');
        return { text, finished: value.finished, warn: value.warn };
    }

    /** Neuer Laufzustand nach Start/Pause/Reset (reine Funktionen, damit testbar) */
    function startTimer(timer, now) {
        if (timer.running) return { ...timer };
        return { ...timer, running: true, startedAt: now };
    }

    function pauseTimer(timer, now) {
        if (!timer.running) return { ...timer };
        return { ...timer, running: false, startedAt: 0, accumulatedMs: elapsedMs(timer, now) };
    }

    function resetTimer(timer) {
        return { ...timer, running: false, startedAt: 0, accumulatedMs: 0 };
    }

    /** Nur Countdown und Stoppuhr lassen sich starten/anhalten */
    function isManual(timer) {
        return timer.mode === 'countdown' || timer.mode === 'countup';
    }

    /** Läuft der Timer gegen ein Ende (Countdown, bis Uhrzeit)? */
    function hasEnd(timer) {
        return timer.mode === 'countdown' || timer.mode === 'until';
    }

    /**
     * Start beim Einblenden: ein abgelaufener Countdown beginnt von vorne,
     * ein pausierter läuft weiter, ein laufender bleibt unverändert.
     */
    function autoStartTimer(timer, now) {
        if (!isManual(timer) || timer.running) return { ...timer };
        const base = timer.mode === 'countdown' && timerValue(timer, now).finished ? resetTimer(timer) : timer;
        return startTimer(base, now);
    }

    /**
     * Ausblenden nach Ablauf: merkt sich, seit wann der eingeblendete Timer abgelaufen ist,
     * und meldet hide = true, sobald die Wartezeit vorbei ist.
     * @param finishedSince bisheriger Zeitpunkt (0 = nicht abgelaufen)
     * @returns { finishedSince, hide }
     */
    function autoHideStep(finishedSince, { live, finished, enabled, now, delayMs }) {
        if (!live || !finished || !enabled) return { finishedSince: 0, hide: false };
        const since = finishedSince || now;
        return { finishedSince: since, hide: now - since >= Math.max(0, delayMs || 0) };
    }

    return {
        timerValue, formatTimer, formatDuration, formatClock, parseTimeOfDay, elapsedMs,
        startTimer, pauseTimer, resetTimer, isManual, hasEnd, autoStartTimer, autoHideStep
    };
});
