// Seite "Ticker": Meldungen als Laufschrift oder nacheinander.
const data = require('./data');
const { h, moveButtons, deleteButton, bindField, createCueList, setLiveButton } = require('./ui');

let render = () => {};

function buildRow(id, find) {
    const list = () => data.get().tickerItems;
    return h('div', { class: 'cue-row' },
        moveButtons(delta => { if (data.moveItem(list(), id, delta)) data.changed(); }),
        bindField(h('input', { type: 'checkbox', title: 'Meldung anzeigen' }), find, 'enabled', data.changed),
        h('div', { class: 'cue-fields' },
            bindField(h('input', { type: 'text', placeholder: 'Text der Meldung' }), find, 'text', data.changed)
        ),
        deleteButton(() => {
            data.get().tickerItems = list().filter(i => i.id !== id);
            data.changed();
        })
    );
}

function updateLiveButton() {
    setLiveButton(document.getElementById('tkLiveBtn'), data.live.ticker);
}

function init() {
    const listRender = createCueList({
        container: document.getElementById('tkList'),
        getItems: () => data.get().tickerItems,
        buildRow,
        emptyText: 'Noch keine Meldungen – mit „+ Meldung“ anlegen.'
    });
    render = () => {
        listRender();
        document.querySelectorAll('#tkList .cue-row').forEach(row => {
            const item = data.get().tickerItems.find(i => i.id === row.dataset.id);
            row.classList.toggle('is-off', !!item && !item.enabled);
        });
        updateLiveButton();
    };

    document.getElementById('tkAddBtn').addEventListener('click', () => {
        data.get().tickerItems.push({ id: data.uid(), text: '', enabled: true });
        data.changed();
        const input = document.querySelector('#tkList .cue-row:last-child input[type="text"]');
        if (input) input.focus();
    });
    document.getElementById('tkLiveBtn').addEventListener('click', () => {
        data.live.ticker = !data.live.ticker;
        data.liveChanged();
    });
    data.onChange(() => render());
    render();
}

module.exports = { init };
