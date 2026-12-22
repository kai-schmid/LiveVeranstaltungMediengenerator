// Seite "Bilder": Bild-Bibliothek; ein Bild lässt sich als Vollbild oder im Fenster einblenden.
// Dieselben Bilder stehen auch für Logos, das Bauchbinden-Logo und den Ausgabe-Hintergrund zur Wahl.
const data = require('./data');
const assets = require('./assets');
const { h, emptyHint, setLiveButton } = require('./ui');
const { showStatus } = require('../status');

let signature = null;

function toggle(id) {
    data.live.image = data.live.image === id ? null : id;
    data.liveChanged();
}

async function removeImage(asset) {
    if (!confirm(`Bild „${asset.name}“ aus der Bibliothek löschen?\nEs verschwindet auch aus Logos und Hintergrund, die es verwenden.`)) return;
    if (data.live.image === asset.id) data.live.image = null;
    await assets.remove(asset.id);
    data.changed();
}

function buildCard(asset) {
    return h('div', { class: 'image-card', dataset: { id: asset.id } },
        h('img', { src: assets.url(asset), alt: asset.name, loading: 'lazy' }),
        h('div', { class: 'name', textContent: asset.name, title: asset.name }),
        h('div', { class: 'row' },
            h('button', { class: 'btn-live', onClick: () => toggle(asset.id) }),
            h('button', { class: 'btn-del', textContent: '✕', title: 'Aus der Bibliothek löschen', onClick: () => removeImage(asset) })
        )
    );
}

function render() {
    const container = document.getElementById('imgList');
    const images = assets.list('image');
    const key = images.map(a => `${a.id}:${a.name}`).join('|');
    if (key !== signature) {
        signature = key;
        container.replaceChildren(...(images.length
            ? images.map(buildCard)
            : [emptyHint('Noch keine Bilder – mit „+ Bilder hinzufügen“ importieren.')]));
    }
    container.querySelectorAll('.image-card').forEach(card => {
        const live = data.live.image === card.dataset.id;
        card.classList.toggle('is-live', live);
        setLiveButton(card.querySelector('.btn-live'), live);
    });
}

function init() {
    const input = document.getElementById('imgInput');
    document.getElementById('imgAddBtn').addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
        const files = [...input.files];
        input.value = '';
        if (!files.length) return;
        const { added, errors } = await assets.addFiles(files, 'image');
        if (errors.length) showStatus('error', `✖ ${errors.join(' · ')}`);
        else showStatus('success', `✔ ${added.length} Bild(er) hinzugefügt.`);
    });
    document.getElementById('imgHideBtn').addEventListener('click', () => {
        data.live.image = null;
        data.liveChanged();
    });
    data.onChange(render);
    assets.onChange(render);
    render();
}

module.exports = { init };
