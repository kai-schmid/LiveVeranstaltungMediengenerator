// Liederliste: Zeilen anlegen/löschen, speichern und wiederherstellen.
// Jede Zeile kann zusätzlich einen Titel haben und per 📛 als Bauchbinde eingeblendet werden.
const storage = require('./storage');
const catalog = require('./song-catalog');
const { showStatus } = require('./status');

const STORAGE_KEY = 'savedSongsList';

const SONG_COLORS = [
    { name: 'Transparent', hex: 'transparent' },
    { name: 'Blau', hex: '#1565C0' },
    { name: 'Rot', hex: '#C62828' },
    { name: 'Grün', hex: '#2E7D32' },
    { name: 'Gelb', hex: '#F9A825' },
    { name: 'Lila', hex: '#6A1B9A' },
    { name: 'Weiß', hex: '#E0E0E0' },
    { name: 'Schwarz', hex: '#212121' }
];

const EMPTY_SONG = { nr: '', color: 'transparent', title: '', str: '' };
const EMPTY_LIST_ROWS = 4;
const EXAMPLE_SONGS = [
    { nr: '104', color: 'transparent', title: '', str: '1-3' },
    { nr: '241', color: 'transparent', title: '', str: '1, 2, 5' },
    { nr: '312', color: 'transparent', title: '', str: 'alle' },
    EMPTY_SONG
];

let listEl = null;
let onChange = () => {};
let onShowSong = () => {};
let isSongLive = () => false;

function createInput(className, placeholder, value) {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = className;
    input.placeholder = placeholder;
    input.value = value;
    return input;
}

function createColorSelect(selected) {
    const select = document.createElement('select');
    select.className = 'inp-color';
    SONG_COLORS.forEach(c => select.add(new Option(c.name, c.hex, false, c.hex === selected)));
    return select;
}

function createRow({ nr = '', color = 'transparent', title = '', str = '' } = {}) {
    const row = document.createElement('div');
    row.className = 'song-row';

    const ltBtn = document.createElement('button');
    ltBtn.className = 'btn-lt';
    ltBtn.textContent = '📛';
    ltBtn.title = 'Als Bauchbinde ein-/ausblenden';

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn-del';
    deleteBtn.textContent = '✕';
    deleteBtn.title = 'Lied entfernen';

    row.append(
        createInput('inp-nr', 'Nr.', nr),
        createColorSelect(color),
        createInput('inp-title', 'Titel (optional)', title),
        createInput('inp-str', 'Strophen', str),
        ltBtn,
        deleteBtn
    );
    return row;
}

function readRow(row) {
    return {
        nr: row.querySelector('.inp-nr').value,
        color: row.querySelector('.inp-color').value,
        title: row.querySelector('.inp-title').value,
        str: row.querySelector('.inp-str').value
    };
}

const cleanSong = s => ({ nr: s.nr.trim(), color: s.color, title: s.title.trim(), str: s.str.trim() });

// Markiert die Zeile, deren Bauchbinde gerade eingeblendet ist
function refreshLiveMarkers() {
    if (!listEl) return;
    listEl.querySelectorAll('.song-row').forEach(row => {
        row.querySelector('.btn-lt').classList.toggle('is-live', isSongLive(cleanSong(readRow(row))));
    });
}

// Titel aus dem Liedverzeichnis ergänzen – nur wenn das Feld leer ist oder selbst automatisch gefüllt wurde
function autofillTitle(row) {
    const titleInput = row.querySelector('.inp-title');
    if (titleInput.value && titleInput.dataset.auto !== 'true') return;
    const title = catalog.lookup(row.querySelector('.inp-nr').value);
    titleInput.value = title;
    titleInput.dataset.auto = title ? 'true' : 'false';
}

function save() {
    const songs = [...listEl.querySelectorAll('.song-row')].map(readRow);
    storage.set(STORAGE_KEY, JSON.stringify(songs));
}

function changed() {
    save();
    onChange();
}

function setRows(songs) {
    listEl.replaceChildren(...songs.map(createRow));
}

function addSong(song = EMPTY_SONG) {
    listEl.appendChild(createRow(song));
    changed();
}

function clearAll() {
    setRows(Array(EMPTY_LIST_ROWS).fill(EMPTY_SONG));
    changed();
}

// Nur Lieder mit Nummer werden auf der Tafel gezeichnet
function getVisibleSongs() {
    return [...listEl.querySelectorAll('.song-row')]
        .map(readRow)
        .map(cleanSong)
        .filter(s => s.nr);
}

function restore() {
    const raw = storage.get(STORAGE_KEY);
    if (raw === null) {
        setRows(EXAMPLE_SONGS);
        return;
    }
    const saved = storage.getJson(STORAGE_KEY, null);
    if (!Array.isArray(saved)) {
        setRows([EXAMPLE_SONGS[0]]);
    } else {
        setRows(saved.length > 0 ? saved : [EMPTY_SONG]);
    }
}

function updateCatalogInfo() {
    const count = catalog.size();
    document.getElementById('catalogInfo').textContent = count ? `${count} Lieder` : 'leer';
}

async function importCatalog(file) {
    const entries = catalog.parseCatalogCsv(await file.text());
    const count = Object.keys(entries).length;
    if (!count) {
        showStatus('error', '✖ Keine Einträge gefunden. Erwartet wird je Zeile „Nummer;Titel“.');
        return;
    }
    if (!catalog.setCatalog(entries)) {
        showStatus('error', '✖ Liedverzeichnis zu groß zum Speichern.');
    } else {
        showStatus('success', `✔ Liedverzeichnis mit ${count} Liedern geladen.`);
    }
    updateCatalogInfo();
    listEl.querySelectorAll('.song-row').forEach(autofillTitle);
    changed();
}

function initCatalog() {
    catalog.load();
    updateCatalogInfo();
    const input = document.getElementById('catalogInput');
    document.getElementById('catalogImportBtn').addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
        const file = input.files[0];
        input.value = '';
        if (file) await importCatalog(file);
    });
    document.getElementById('catalogClearBtn').addEventListener('click', () => {
        catalog.setCatalog({});
        updateCatalogInfo();
    });
}

/**
 * @param onSongsChanged () => void
 * @param onShowSong     (song) => void – 📛 geklickt
 * @param isLive         (song) => boolean – ist diese Zeile gerade als Bauchbinde zu sehen?
 */
function init({ onSongsChanged, onShowSong: showSong = () => {}, isLive = () => false }) {
    listEl = document.getElementById('songList');
    onChange = onSongsChanged;
    onShowSong = showSong;
    isSongLive = isLive;

    restore();
    initCatalog();

    listEl.addEventListener('input', (e) => {
        const row = e.target.closest('.song-row');
        if (row && e.target.classList.contains('inp-nr')) autofillTitle(row);
        if (row && e.target.classList.contains('inp-title')) e.target.dataset.auto = 'false';
        changed();
    });
    listEl.addEventListener('click', (e) => {
        const ltBtn = e.target.closest('.btn-lt');
        if (ltBtn) {
            onShowSong(cleanSong(readRow(ltBtn.closest('.song-row'))));
            return;
        }
        const btn = e.target.closest('.btn-del');
        if (!btn) return;
        btn.closest('.song-row').remove();
        changed();
    });

    document.getElementById('addSongBtn').addEventListener('click', () => addSong());
    document.getElementById('clearSongsBtn').addEventListener('click', clearAll);
}

function exportSongs() {
    return [...listEl.querySelectorAll('.song-row')].map(readRow);
}

function importSongs(list) {
    const clean = list.map(s => ({
        nr: String(s.nr ?? ''),
        color: SONG_COLORS.some(c => c.hex === s.color) ? s.color : 'transparent',
        title: String(s.title ?? ''),
        str: String(s.str ?? '')
    }));
    setRows(clean.length > 0 ? clean : [EMPTY_SONG]);
    save();
    updateCatalogInfo();   // Liedverzeichnis kann mit importiert worden sein
}

module.exports = { init, getVisibleSongs, exportSongs, importSongs, refreshLiveMarkers };
