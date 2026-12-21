// Seite "Nachrichten": größere Textkarten mit Überschrift (Ankündigungen, Bibelvers, Kollekte …).
const data = require('./data');
const { h, moveButtons, deleteButton, liveButton, bindField, createCueList } = require('./ui');

const isLive = id => data.live.message === id;

function toggle(id) {
    data.live.message = isLive(id) ? null : id;
    data.liveChanged();
}

function buildRow(id, find) {
    const list = () => data.get().messages;
    return h('div', { class: 'cue-row' },
        moveButtons(delta => { if (data.moveItem(list(), id, delta)) data.changed(); }),
        h('div', { class: 'cue-fields' },
            bindField(h('input', { type: 'text', placeholder: 'Überschrift (optional)' }), find, 'title', data.changed),
            bindField(h('textarea', { rows: 2, placeholder: 'Text (Zeilenumbrüche werden übernommen)' }), find, 'text', data.changed)
        ),
        liveButton(false, () => toggle(id)),
        deleteButton(() => {
            if (isLive(id)) data.live.message = null;
            data.get().messages = list().filter(i => i.id !== id);
            data.changed();
        })
    );
}

function init() {
    const render = createCueList({
        container: document.getElementById('msList'),
        getItems: () => data.get().messages,
        buildRow,
        isLive: item => isLive(item.id),
        emptyText: 'Noch keine Nachrichten – mit „+ Nachricht“ anlegen.'
    });
    document.getElementById('msAddBtn').addEventListener('click', () => {
        data.get().messages.push({ id: data.uid(), title: '', text: '' });
        data.changed();
        const input = document.querySelector('#msList .cue-row:last-child input');
        if (input) input.focus();
    });
    document.getElementById('msHideBtn').addEventListener('click', () => {
        data.live.message = null;
        data.liveChanged();
    });
    data.onChange(render);
    render();
}

module.exports = { init };
