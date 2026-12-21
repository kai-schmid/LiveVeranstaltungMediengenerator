// Seite "Logos": dauerhaft einblendbare Logos in einer Ecke (Sichtbarkeit wird gespeichert).
const data = require('./data');
const assets = require('./assets');
const { h, moveButtons, deleteButton, bindField, createCueList, setLiveButton } = require('./ui');
const { showStatus } = require('../status');

const POSITIONS = [
    ['tl', 'Oben links'], ['tc', 'Oben Mitte'], ['tr', 'Oben rechts'],
    ['l', 'Mitte links'], ['c', 'Mitte'], ['r', 'Mitte rechts'],
    ['bl', 'Unten links'], ['bc', 'Unten Mitte'], ['br', 'Unten rechts']
];

let listRender = () => {};
let lastAssetKey = '';

function assetOptions(select) {
    select.replaceChildren(new Option('– Bild wählen –', ''));
    assets.list('image').forEach(a => select.add(new Option(a.name, a.id)));
}

function labeled(text, input) {
    return h('div', {}, h('label', { textContent: text }), input);
}

function buildRow(id, find) {
    const list = () => data.get().logos;
    const assetSelect = h('select', { class: 'logo-asset' });
    assetOptions(assetSelect);
    const positionSelect = h('select', {});
    POSITIONS.forEach(([value, label]) => positionSelect.add(new Option(label, value)));
    const thumb = h('img', { class: 'cue-thumb', alt: '' });

    return h('div', { class: 'cue-row' },
        moveButtons(delta => { if (data.moveItem(list(), id, delta)) data.changed(); }),
        thumb,
        h('div', { class: 'cue-fields inline' },
            labeled('Bild', bindField(assetSelect, find, 'assetId', data.changed)),
            labeled('Position', bindField(positionSelect, find, 'position', data.changed)),
            labeled('Größe %', bindField(h('input', { type: 'number', min: 1, max: 100, step: 0.5 }), find, 'size', data.changed)),
            labeled('Deckkraft %', bindField(h('input', { type: 'number', min: 0, max: 100 }), find, 'opacity', data.changed))
        ),
        h('button', {
            class: 'btn-live',
            onClick: () => {
                const item = find();
                if (!item) return;
                item.visible = !item.visible;
                data.changed();
            }
        }),
        deleteButton(() => {
            data.get().logos = list().filter(i => i.id !== id);
            data.changed();
        })
    );
}

function render() {
    // Bildliste geändert -> Auswahlfelder neu füllen
    const assetKey = assets.list('image').map(a => `${a.id}:${a.name}`).join('|');
    if (assetKey !== lastAssetKey) {
        lastAssetKey = assetKey;
        document.querySelectorAll('#logoList select.logo-asset').forEach(assetOptions);
    }
    listRender();
    document.querySelectorAll('#logoList .cue-row').forEach(row => {
        const item = data.get().logos.find(i => i.id === row.dataset.id);
        if (!item) return;
        // syncFields überspringt Auswahlen ohne passende Option: hier gezielt setzen
        const select = row.querySelector('select.logo-asset');
        select.value = assets.get(item.assetId) ? item.assetId : '';
        const asset = assets.get(item.assetId);
        row.querySelector('.cue-thumb').src = asset ? assets.url(asset) : '';
        row.classList.toggle('is-live', item.visible);
        setLiveButton(row.querySelector('.btn-live'), item.visible);
    });
}

async function addLogoFiles(files) {
    const { added, errors } = await assets.addFiles(files, 'image');
    added.forEach(asset => {
        data.get().logos.push({ id: data.uid(), assetId: asset.id, position: 'tr', size: 12, opacity: 100, visible: false });
    });
    data.changed();
    if (errors.length) showStatus('error', `✖ ${errors.join(' · ')}`);
}

function init() {
    listRender = createCueList({
        container: document.getElementById('logoList'),
        getItems: () => data.get().logos,
        buildRow,
        isLive: item => item.visible,
        emptyText: 'Noch kein Logo – mit „+ Logo-Datei hinzufügen“ ein Bild wählen.'
    });
    const input = document.getElementById('logoInput');
    document.getElementById('logoAddBtn').addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
        const files = [...input.files];
        input.value = '';
        if (files.length) await addLogoFiles(files);
    });
    data.onChange(render);
    assets.onChange(render);
    render();
}

module.exports = { init };
