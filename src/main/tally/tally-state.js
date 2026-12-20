// Baut aus dem ATEM-Zustand eine schlanke Übersicht für die Tally-Website.
// Reine Logik ohne Netzwerk – dadurch einfach testbar.

const INTERNAL_PORT_EXTERNAL = 0;   // Enums.InternalPortType.External: echte Kamera-/HDMI-/SDI-Eingänge

/**
 * Tally eines Eingangs aus zwei Quellen:
 *  - dem Tally-Signal des ATEM ("TlSr")
 *  - dem selbst ausgewerteten Bildmischer-Zustand (Programm, Vorschau, Upstream- und Downstream-Keyer,
 *    SuperSource). Damit leuchtet ein Eingang, der per Key auf Sendung ist, auch dann rot, wenn das
 *    Gerät ihn im Tally-Signal nicht als Programm meldet – und Geräte ohne TlSr funktionieren auch.
 * Auf Sendung ist ein Eingang, sobald eine der beiden Quellen das sagt.
 *
 * @param atemState     Zustand aus atem-connection (oder null, wenn nie verbunden)
 * @param tallyBySource { [inputId]: { program, preview } } aus dem ATEM-Befehl "TlSr" – oder null
 * @param computedTally () => { program: number[], preview: number[] } aus dem Bildmischer-Zustand
 */
function buildInputList(atemState, tallyBySource, computedTally) {
    if (!atemState || !atemState.inputs) return [];

    let computed = null;
    if (computedTally) {
        try {
            computed = computedTally();
        } catch (e) {
            computed = null;
        }
    }

    return Object.values(atemState.inputs)
        .filter(input => input && input.internalPortType === INTERNAL_PORT_EXTERNAL)
        .sort((a, b) => a.inputId - b.inputId)
        .map(input => {
            const id = input.inputId;
            const signal = tallyBySource && tallyBySource[id];
            const program = !!(signal && signal.program) || !!(computed && computed.program.includes(id));
            const preview = !!(signal && signal.preview) || !!(computed && computed.preview.includes(id));
            return {
                id,
                shortName: input.shortName || String(id),
                longName: input.longName || `Eingang ${id}`,
                program,
                preview
            };
        });
}

/**
 * Vollständige Übersicht, wie sie an die Website geschickt wird.
 * Ohne Verbindung werden keine Tally-Zustände gemeldet, damit nie ein veraltetes "Rot" stehen bleibt.
 */
function buildSnapshot({ connected, ip, atemState, tallyBySource, computedTally }) {
    const inputs = buildInputList(atemState, tallyBySource, computedTally)
        .map(input => (connected ? input : { ...input, program: false, preview: false }));

    return {
        atem: {
            connected: !!connected,
            ip: ip || '',
            model: (atemState && atemState.info && atemState.info.productIdentifier) || ''
        },
        inputs,
        updatedAt: Date.now()
    };
}

module.exports = { buildSnapshot, buildInputList };
