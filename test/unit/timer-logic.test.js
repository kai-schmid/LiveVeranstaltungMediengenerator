const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const T = require('../../src/graphics/timer-logic');

const base = { mode: 'countdown', durationMs: 5 * 60 * 1000, running: false, startedAt: 0, accumulatedMs: 0, warnSeconds: 60 };
/** Zeitpunkt heute um hh:mm:ss (lokale Zeit) */
const at = (h, m, s = 0, ms = 0) => new Date(2026, 11, 20, h, m, s, ms).getTime();

describe('Timer: Countdown', () => {
    test('steht still, solange er nicht läuft', () => {
        assert.equal(T.formatTimer(base, at(10, 0)).text, '5:00');
    });

    test('läuft ab Start herunter und rundet auf volle Sekunden auf', () => {
        const running = T.startTimer(base, at(10, 0));
        assert.equal(T.formatTimer(running, at(10, 0, 0, 400)).text, '5:00');
        assert.equal(T.formatTimer(running, at(10, 1, 30)).text, '3:30');
    });

    test('Pause behält die Restzeit, erneuter Start läuft weiter', () => {
        let t = T.startTimer(base, at(10, 0));
        t = T.pauseTimer(t, at(10, 2));
        assert.equal(t.running, false);
        assert.equal(T.formatTimer(t, at(11, 0)).text, '3:00');
        t = T.startTimer(t, at(11, 0));
        assert.equal(T.formatTimer(t, at(11, 1)).text, '2:00');
    });

    test('Warnfarbe in den letzten Sekunden, danach fertig bei 0', () => {
        const t = T.startTimer(base, at(10, 0));
        assert.equal(T.timerValue(t, at(10, 3)).warn, false);
        assert.equal(T.timerValue(t, at(10, 4, 30)).warn, true);
        const end = T.timerValue(t, at(10, 6));
        assert.deepEqual([end.ms, end.finished, end.warn], [0, true, false]);
        assert.equal(T.formatTimer(t, at(10, 6)).text, '0:00');
    });

    test('Zurücksetzen stoppt und startet wieder bei voller Länge', () => {
        const t = T.resetTimer(T.startTimer(base, at(10, 0)));
        assert.equal(t.running, false);
        assert.equal(T.formatTimer(t, at(12, 0)).text, '5:00');
    });

    test('Stunden werden als H:MM:SS angezeigt', () => {
        assert.equal(T.formatTimer({ ...base, durationMs: 90 * 60 * 1000 }, at(10, 0)).text, '1:30:00');
    });
});

describe('Timer: weitere Arten', () => {
    test('Stoppuhr zählt hoch und rundet ab', () => {
        const t = T.startTimer({ ...base, mode: 'countup' }, at(10, 0));
        assert.equal(T.formatTimer(t, at(10, 0, 59, 900)).text, '0:59');
        assert.equal(T.timerValue(t, at(10, 30)).finished, false);
    });

    test('Countdown bis Uhrzeit', () => {
        const t = { ...base, mode: 'until', target: '10:30' };
        assert.equal(T.formatTimer(t, at(10, 0)).text, '30:00');
        assert.equal(T.formatTimer(t, at(10, 29, 30)).text, '0:30');
        assert.equal(T.timerValue(t, at(10, 29, 30)).warn, true);
        assert.equal(T.timerValue(t, at(10, 31)).finished, true);
    });

    test('Uhrzeit mit und ohne Sekunden', () => {
        assert.equal(T.formatTimer({ mode: 'clock', showSeconds: true }, at(9, 5, 7)).text, '09:05:07');
        assert.equal(T.formatTimer({ mode: 'clock', showSeconds: false }, at(9, 5, 7)).text, '09:05');
    });

    test('Uhrzeiten werden geprüft', () => {
        assert.equal(T.parseTimeOfDay('10:30'), (10 * 60 + 30) * 60000);
        assert.equal(T.parseTimeOfDay('9.05'), (9 * 60 + 5) * 60000);
        assert.equal(T.parseTimeOfDay('25:00'), null);
        assert.equal(T.parseTimeOfDay('abc'), null);
        assert.equal(T.timerValue({ mode: 'until', target: '' }, at(10, 0)).finished, true);
    });
});

describe('Timer: Automatik', () => {
    const base = { mode: 'countdown', durationMs: 5 * 60 * 1000, running: false, startedAt: 0, accumulatedMs: 0 };

    test('startet beim Einblenden einen frischen Countdown', () => {
        const t = T.autoStartTimer(base, at(10, 0));
        assert.equal(t.running, true);
        assert.equal(T.formatTimer(t, at(10, 1)).text, '4:00');
    });

    test('lässt einen pausierten Countdown weiterlaufen', () => {
        const paused = T.pauseTimer(T.startTimer(base, at(10, 0)), at(10, 2));
        const t = T.autoStartTimer(paused, at(11, 0));
        assert.equal(T.formatTimer(t, at(11, 1)).text, '2:00');
    });

    test('beginnt einen abgelaufenen Countdown von vorne', () => {
        const done = T.pauseTimer(T.startTimer(base, at(10, 0)), at(10, 10));
        assert.equal(T.timerValue(done, at(10, 10)).finished, true);
        const t = T.autoStartTimer(done, at(11, 0));
        assert.equal(T.formatTimer(t, at(11, 0)).text, '5:00');
    });

    test('ändert laufende Timer, Uhr und "bis Uhrzeit" nicht', () => {
        const running = T.startTimer(base, at(10, 0));
        assert.deepEqual(T.autoStartTimer(running, at(10, 3)), running);
        assert.equal(T.autoStartTimer({ ...base, mode: 'clock' }, at(10, 0)).running, false);
        assert.equal(T.autoStartTimer({ ...base, mode: 'until' }, at(10, 0)).running, false);
    });

    test('blendet erst nach der Wartezeit aus', () => {
        const opts = { live: true, finished: true, enabled: true, delayMs: 5000 };
        let s = T.autoHideStep(0, { ...opts, now: 1000 });
        assert.deepEqual(s, { finishedSince: 1000, hide: false });
        s = T.autoHideStep(s.finishedSince, { ...opts, now: 5999 });
        assert.equal(s.hide, false);
        s = T.autoHideStep(s.finishedSince, { ...opts, now: 6000 });
        assert.equal(s.hide, true);
    });

    test('blendet ohne Haken, nicht eingeblendet oder nicht abgelaufen nicht aus', () => {
        const opts = { live: true, finished: true, enabled: true, delayMs: 0, now: 1000 };
        assert.equal(T.autoHideStep(0, opts).hide, true);
        assert.deepEqual(T.autoHideStep(500, { ...opts, enabled: false }), { finishedSince: 0, hide: false });
        assert.deepEqual(T.autoHideStep(500, { ...opts, live: false }), { finishedSince: 0, hide: false });
        assert.deepEqual(T.autoHideStep(500, { ...opts, finished: false }), { finishedSince: 0, hide: false });
    });

    test('kennt Arten mit Ende und manuelle Arten', () => {
        assert.equal(T.hasEnd({ mode: 'countdown' }), true);
        assert.equal(T.hasEnd({ mode: 'until' }), true);
        assert.equal(T.hasEnd({ mode: 'countup' }), false);
        assert.equal(T.isManual({ mode: 'countup' }), true);
        assert.equal(T.isManual({ mode: 'clock' }), false);
    });
});
