// Navigation links: ein Menüpunkt je Seite, rote Punkte für alles, was gerade auf Sendung ist,
// Tastenkürzel Strg+1…0 und die Umschaltung der Vorschau rechts (Liedtafel / Einblendungen).
const storage = require('./storage');
const { liveSummary, onTafelSummary } = require('./graphics/program');

const PAGE_KEY = 'activePage';
const VIEW_KEY = 'previewView';
const ONAIR_LABELS = {
    lowerthirds: '📛 Bauchbinde',
    ticker: '📜 Ticker',
    timer: '⏱️ Timer',
    logos: '🔰 Logo',
    messages: '💬 Nachricht',
    images: '🖼️ Bild'
};

let onViewChanged = () => {};
let manualView = null;   // vom Benutzer gewählte Ansicht (sonst automatisch je Seite)

const pages = () => [...document.querySelectorAll('.nav-btn[data-page]')].map(b => b.dataset.page);

function setView(view) {
    const tafel = view === 'tafel';
    document.getElementById('tafelPreview').hidden = !tafel;
    document.getElementById('keyPreview').hidden = tafel;
    document.querySelectorAll('.view-switch [data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    onViewChanged(view);
}

function showPage(page) {
    if (!pages().includes(page)) page = 'tafel';
    document.querySelectorAll('.page[data-page]').forEach(section => { section.hidden = section.dataset.page !== page; });
    document.querySelectorAll('.nav-btn[data-page]').forEach(b => b.classList.toggle('active', b.dataset.page === page));
    storage.set(PAGE_KEY, page);
    // Auf der Liedtafel-Seite sieht man die Tafel, sonst die Einblendungen – außer man hat selbst umgeschaltet
    setView(manualView || (page === 'tafel' ? 'tafel' : 'key'));
}

/** Rote Punkte und "Auf Sendung"-Leiste aktualisieren */
function updateLive(state) {
    const summary = liveSummary(state);
    const onTafel = onTafelSummary(state);
    // Punkte für Liedtafel-Fenster und Key-Ausgabe setzt outputs.js
    delete summary.output;
    document.querySelectorAll('.live-dot[data-live]').forEach(dot => {
        if (dot.dataset.live in summary) dot.classList.toggle('on', !!summary[dot.dataset.live]);
    });
    document.getElementById('onairList').replaceChildren(...Object.entries(summary)
        .filter(([, on]) => on)
        .map(([key]) => Object.assign(document.createElement('span'), {
            className: 'onair-chip',
            textContent: ONAIR_LABELS[key] + (onTafel[key] ? ' + Tafel' : ''),
            title: onTafel[key] ? 'Auf der Key-Ausgabe und auf der Liedtafel' : 'Nur auf der Key-Ausgabe'
        })));
}

/**
 * @param onHideAll    Klick auf "Einblendungen aus" bzw. Strg+Umschalt+H
 * @param onView       (view) => void – Vorschau umgeschaltet (z.B. zum Neuvermessen)
 */
function init({ onHideAll, onView = () => {} }) {
    onViewChanged = onView;
    document.querySelectorAll('.nav-btn[data-page]').forEach(btn => {
        btn.addEventListener('click', () => showPage(btn.dataset.page));
    });
    document.querySelectorAll('.view-switch [data-view]').forEach(btn => {
        btn.addEventListener('click', () => {
            // Gleiche Ansicht wie automatisch -> wieder Automatik
            const page = storage.get(PAGE_KEY);
            const auto = page === 'tafel' ? 'tafel' : 'key';
            manualView = btn.dataset.view === auto ? null : btn.dataset.view;
            storage.set(VIEW_KEY, manualView || '');
            setView(btn.dataset.view);
        });
    });
    document.getElementById('hideAllBtn').addEventListener('click', onHideAll);

    document.addEventListener('keydown', (e) => {
        if (!e.ctrlKey || e.altKey) return;
        if (e.shiftKey && e.key.toLowerCase() === 'h') {
            e.preventDefault();
            onHideAll();
            return;
        }
        if (e.shiftKey) return;
        const digit = /^Digit(\d)$/.exec(e.code);
        if (!digit) return;
        const index = digit[1] === '0' ? 9 : Number(digit[1]) - 1;
        const page = pages()[index];
        if (page) {
            e.preventDefault();
            showPage(page);
        }
    });

    manualView = storage.get(VIEW_KEY) || null;
    showPage(storage.get(PAGE_KEY) || 'tafel');
}

module.exports = { init, showPage, updateLive };
