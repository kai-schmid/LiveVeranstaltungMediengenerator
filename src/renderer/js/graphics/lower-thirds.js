// Seite "Bauchbinden": Liste mit Name/Funktion o.ä. und Einblenden per Klick.
// Lieder aus der Liederliste lassen sich über eine Vorlage ebenfalls als Bauchbinde zeigen.
const data = require('./data');
const { h, moveButtons, deleteButton, liveButton, bindField, createCueList } = require('./ui');
const { songKey } = require('./program');
const { readGraphicsConfig } = require('../config');
const { fillIconSelect } = require('./icons');
const assets = require('./assets');

let render = () => {};
// Seit wann die aktuelle Bauchbinde steht – die Ausblende-Zeit wird laufend aus den
// aktuellen Einstellungen berechnet, Änderungen wirken also auch bei laufender Bauchbinde.
let shownAt = 0;

const isLive = id => !!data.live.lowerThird && data.live.lowerThird.id === id;

function hide() {
    shownAt = 0;
    data.live.lowerThird = null;
    data.liveChanged();
}

function show(entry) {
    shownAt = Date.now();
    data.live.lowerThird = entry;
    data.liveChanged();
    checkAutoHide();
}

/** Zeitpunkt des automatischen Ausblendens, 0 = bleibt stehen */
function hideDeadline() {
    const live = data.live.lowerThird;
    if (!live || !shownAt) return 0;
    const cfg = readGraphicsConfig().lowerThird;
    if (!cfg.autoHide || (live.song && !cfg.autoHideSongs)) return 0;
    return shownAt + cfg.autoHide * 1000;
}

function checkAutoHide() {
    const info = document.getElementById('ltAutoHideInfo');
    const deadline = hideDeadline();
    const left = deadline ? deadline - Date.now() : 0;
    if (deadline && left <= 0) {
        hide();
        return;
    }
    info.hidden = !deadline;
    if (deadline) info.textContent = `⏱ blendet aus in ${Math.ceil(left / 1000)} s`;
}

function toggle(id) {
    if (isLive(id)) hide();
    else show({ id });
}

/** 📛 in der Liederliste */
function toggleSong(song) {
    const id = songKey(song);
    if (isLive(id)) hide();
    else show({ id, song });
}

function isSongLive(song) {
    return isLive(songKey(song));
}

function buildRow(id, find) {
    const list = () => data.get().lowerThirds;
    return h('div', { class: 'cue-row' },
        moveButtons(delta => { if (data.moveItem(list(), id, delta)) data.changed(); }),
        h('div', { class: 'cue-fields' },
            bindField(h('input', { type: 'text', placeholder: 'Zeile 1 (z.B. Name)' }), find, 'line1', data.changed),
            bindField(h('input', { type: 'text', placeholder: 'Zeile 2 (z.B. Funktion) – *Teil* wird hervorgehoben' }), find, 'line2', data.changed)
        ),
        iconPicker(find),
        liveButton(false, () => toggle(id)),
        deleteButton(() => {
            if (isLive(id)) data.live.lowerThird = null;
            data.get().lowerThirds = list().filter(i => i.id !== id);
            data.changed();
        })
    );
}

/** Symbol je Bauchbinde (Sechseck im festlichen Stil, sonst Logo-Platz) */
function iconPicker(find) {
    const select = h('select', { class: 'lt-icon', title: 'Symbol' });
    fillIconSelect(select, (find() || {}).icon || '');
    select.addEventListener('change', () => {
        const item = find();
        if (!item) return;
        item.icon = select.value;
        data.changed();
    });
    return select;
}

function init() {
    render = createCueList({
        container: document.getElementById('ltList'),
        getItems: () => data.get().lowerThirds,
        buildRow,
        isLive: item => isLive(item.id),
        emptyText: 'Noch keine Bauchbinden – mit „+ Bauchbinde“ anlegen.'
    });
    document.getElementById('ltAddBtn').addEventListener('click', () => {
        data.get().lowerThirds.push({ id: data.uid(), line1: '', line2: '' });
        data.changed();
        const inputs = document.querySelectorAll('#ltList .cue-row:last-child input');
        if (inputs[0]) inputs[0].focus();
    });
    document.getElementById('ltHideBtn').addEventListener('click', hide);
    // Neue Bilder in der Bibliothek: Symbol-Auswahl der Zeilen auffrischen
    assets.onChange(() => {
        document.querySelectorAll('#ltList .cue-row').forEach(row => {
            const item = data.get().lowerThirds.find(i => i.id === row.dataset.id);
            const select = row.querySelector('.lt-icon');
            if (item && select) fillIconSelect(select, item.icon || '');
        });
    });
    data.onChange(() => {
        // Von außen ausgeblendet (z. B. „Einblendungen aus“)? Dann keine Restzeit mehr anzeigen
        if (!data.live.lowerThird) shownAt = 0;
        render();
        checkAutoHide();
    });
    render();
    setInterval(checkAutoHide, 250);
}

module.exports = { init, toggleSong, isSongLive, hide };
