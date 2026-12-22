// Auswahl eines Symbols für Bauchbinden (Sechseck im festlichen Stil, Logo-Platz in den anderen Stilen):
// eingebaute Symbole der App oder Bilder aus der Bibliothek.
//   ''           Standard (Logo aus dem Design)
//   'none'       kein Symbol
//   '<schlüssel>' eingebautes Symbol (siehe src/graphics/festive.js)
//   'asset:<id>' Bild aus der Bibliothek
const assets = require('./assets');
const storage = require('../storage');
const { ICONS } = require('../../../graphics/festive');

/**
 * Füllt eine Symbol-Auswahl.
 * @param select  <select>; bei data-setting wird der gespeicherte Wert übernommen
 * @param value   gewünschter Wert (sonst gespeicherter oder data-default)
 */
function fillIconSelect(select, value) {
    let current = value;
    if (current === undefined) {
        const saved = select.dataset.setting ? storage.get(select.id) : null;
        current = saved !== null ? saved : (select.value || select.dataset.default || '');
    }
    select.replaceChildren(
        new Option('Standard (Logo aus dem Design)', ''),
        new Option('– kein Symbol –', 'none')
    );
    const builtin = document.createElement('optgroup');
    builtin.label = 'Symbole';
    Object.entries(ICONS).forEach(([key, icon]) => builtin.appendChild(new Option(icon.name, key)));
    select.appendChild(builtin);
    const images = assets.list('image');
    if (images.length) {
        const library = document.createElement('optgroup');
        library.label = 'Bilder aus der Bibliothek';
        images.forEach(a => library.appendChild(new Option(a.name, `asset:${a.id}`)));
        select.appendChild(library);
    }
    const values = [...select.options].map(o => o.value);
    select.value = values.includes(current) ? current : '';
}

function fillAll() {
    document.querySelectorAll('select[data-icon-select]').forEach(s => fillIconSelect(s));
}

function init() {
    fillAll();
    assets.onChange(fillAll);
}

module.exports = { init, fillIconSelect, fillAll };
