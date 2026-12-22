// Kleine Bausteine für die Listen der Grafik-Seiten.

/**
 * Erzeugt ein Element. props: class, on<Event>, dataset, sonstige Eigenschaften/Attribute.
 * Kinder: Elemente oder Text; null/false wird übersprungen.
 */
function h(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([key, value]) => {
        if (value === undefined || value === null) return;
        if (key === 'class') node.className = value;
        else if (key === 'dataset') Object.assign(node.dataset, value);
        else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
        else if (key in node) node[key] = value;
        else node.setAttribute(key, value);
    });
    children.flat().forEach(child => {
        if (child === null || child === undefined || child === false) return;
        node.append(child instanceof Node ? child : String(child));
    });
    return node;
}

/** Knopf "▶ Einblenden" / "■ Ausblenden" */
function liveButton(isLive, onClick) {
    return h('button', {
        class: `btn-live${isLive ? ' is-live' : ''}`,
        textContent: isLive ? '■ Ausblenden' : '▶ Einblenden',
        onClick
    });
}

function setLiveButton(button, isLive) {
    button.classList.toggle('is-live', isLive);
    button.textContent = isLive ? '■ Ausblenden' : '▶ Einblenden';
}

/** ▲▼ zum Umsortieren */
function moveButtons(onMove) {
    return h('div', { class: 'cue-move' },
        h('button', { textContent: '▲', title: 'Nach oben', onClick: () => onMove(-1) }),
        h('button', { textContent: '▼', title: 'Nach unten', onClick: () => onMove(1) })
    );
}

function deleteButton(onClick, title = 'Entfernen') {
    return h('button', { class: 'btn-del', textContent: '✕', title, onClick });
}

function emptyHint(text) {
    return h('div', { class: 'empty-hint', textContent: text });
}

/**
 * Baut eine Liste nur neu, wenn sich die Struktur (Einträge, Reihenfolge) geändert hat.
 * So verliert ein Eingabefeld beim Tippen nicht den Fokus.
 */
function createListRenderer(container) {
    let signature = null;
    return (items, structureKey, build, update) => {
        const key = structureKey(items);
        if (key !== signature) {
            signature = key;
            container.replaceChildren(...build(items));
        }
        if (update) update(container);
    };
}

/**
 * Bindet ein Eingabefeld an eine Eigenschaft eines Eintrags (wird bei jeder Eingabe frisch gesucht,
 * damit nach einem Import nie ein veralteter Eintrag geändert wird).
 */
function bindField(input, getItem, field, onChange) {
    input.dataset.field = field;
    const handler = () => {
        const item = getItem();
        if (!item) return;
        if (input.type === 'checkbox') item[field] = input.checked;
        else if (input.type === 'range' || input.type === 'number') item[field] = Number(input.value);
        else item[field] = input.value;
        onChange();
    };
    input.addEventListener(input.tagName === 'SELECT' || input.type === 'checkbox' ? 'change' : 'input', handler);
    return input;
}

/** Überträgt Werte eines Eintrags in seine Felder (nicht in das Feld, in dem gerade getippt wird) */
function syncFields(row, item) {
    row.querySelectorAll('[data-field]').forEach(input => {
        if (input === document.activeElement) return;
        const value = item[input.dataset.field];
        if (input.type === 'checkbox') input.checked = !!value;
        else if (input.value !== String(value ?? '')) input.value = String(value ?? '');
    });
}

/**
 * Liste mit Einträgen, die ein-/ausgeblendet werden können.
 * @param container  Element der Liste
 * @param getItems   () => [{ id, ... }]
 * @param buildRow   (id, find) => Element (find() liefert den aktuellen Eintrag)
 * @param isLive     (item) => boolean
 * @param emptyText  Hinweis bei leerer Liste
 * @returns render()
 */
function createCueList({ container, getItems, buildRow, isLive = () => false, emptyText }) {
    let signature = null;
    return function render() {
        const items = getItems();
        const key = items.map(i => i.id).join('|');
        if (key !== signature) {
            signature = key;
            container.replaceChildren(...(items.length
                ? items.map(item => {
                    const find = () => getItems().find(i => i.id === item.id);
                    const row = buildRow(item.id, find);
                    row.dataset.id = item.id;
                    return row;
                })
                : [emptyHint(emptyText)]));
        }
        container.querySelectorAll(':scope > [data-id]').forEach(row => {
            const item = items.find(i => i.id === row.dataset.id);
            if (!item) return;
            syncFields(row, item);
            const live = isLive(item);
            row.classList.toggle('is-live', live);
            const button = row.querySelector('.btn-live');
            if (button) setLiveButton(button, live);
        });
    };
}

module.exports = {
    h, liveButton, setLiveButton, moveButtons, deleteButton, emptyHint, createListRenderer,
    bindField, syncFields, createCueList
};
