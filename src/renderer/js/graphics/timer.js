// Seite "Timer": Countdown, Stoppuhr, Countdown bis Uhrzeit und Uhr.
// Der Laufzustand (gestartet um, bisher gelaufen) wird gespeichert – ein Neustart der App hält den Timer nicht an.
// Automatik: beim Einblenden starten, beim Start einblenden, nach Ablauf ausblenden.
const data = require('./data');
const Timer = require('../../../graphics/timer-logic');
const { setLiveButton } = require('./ui');
const { readGraphicsConfig } = require('../config');

const el = id => document.getElementById(id);

function currentTimer() {
    return { ...readGraphicsConfig().timer, ...data.get().timerRuntime };
}

let finishedSince = 0;

function checked(id) {
    const box = el(id);
    return !!(box && box.checked);
}

function setRuntime(next) {
    const { running, startedAt, accumulatedMs } = next;
    data.get().timerRuntime = { running, startedAt, accumulatedMs };
    data.changed();
}

function updateDisplay() {
    const timer = currentTimer();
    const value = Timer.formatTimer(timer, Date.now());
    const display = el('tmDisplay');
    display.textContent = value.text;
    display.classList.toggle('warn', value.warn);
    display.classList.toggle('done', value.finished && timer.mode !== 'countup' && timer.mode !== 'clock');

    const manual = Timer.isManual(timer);
    el('tmStartBtn').disabled = !manual || timer.running;
    el('tmPauseBtn').disabled = !manual || !timer.running;
    el('tmResetBtn').disabled = !manual;

    checkAutoHide(timer, value.finished);
}

/** Abgelaufenen Timer nach der eingestellten Wartezeit ausblenden */
function checkAutoHide(timer, finished) {
    const step = Timer.autoHideStep(finishedSince, {
        live: data.live.timer,
        finished: finished && Timer.hasEnd(timer),
        enabled: checked('tmHideOnEnd'),
        now: Date.now(),
        delayMs: Math.max(0, Number(el('tmHideDelay').value) || 0) * 1000
    });
    finishedSince = step.finishedSince;
    if (step.hide) {
        finishedSince = 0;
        setLive(false);
    }
}

function setLive(on) {
    if (data.live.timer === on) return;
    data.live.timer = on;
    data.liveChanged();
}

function start() {
    const timer = currentTimer();
    if (Timer.isManual(timer)) setRuntime(Timer.startTimer(timer, Date.now()));
    if (checked('tmAutoShow')) setLive(true);
}

function toggleLive() {
    const on = !data.live.timer;
    if (on && checked('tmAutoStart')) {
        const timer = currentTimer();
        const next = Timer.autoStartTimer(timer, Date.now());
        if (next.running !== timer.running || next.startedAt !== timer.startedAt) {
            // Laufzustand setzen, ohne schon einzublenden – das passiert direkt danach
            const { running, startedAt, accumulatedMs } = next;
            data.get().timerRuntime = { running, startedAt, accumulatedMs };
            data.save();
        }
    }
    setLive(on);
}

function init() {
    el('tmStartBtn').addEventListener('click', start);
    el('tmPauseBtn').addEventListener('click', () => setRuntime(Timer.pauseTimer(currentTimer(), Date.now())));
    el('tmResetBtn').addEventListener('click', () => setRuntime(Timer.resetTimer(currentTimer())));
    el('tmLiveBtn').addEventListener('click', toggleLive);
    data.onChange(() => {
        setLiveButton(el('tmLiveBtn'), data.live.timer);
        updateDisplay();
    });
    setLiveButton(el('tmLiveBtn'), data.live.timer);
    updateDisplay();
    setInterval(updateDisplay, 200);
}

module.exports = { init, updateDisplay };
