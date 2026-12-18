// Baut aus dem ATEM-Zustand eine schlanke Übersicht für die Tally-Website.
// Reine Logik ohne Netzwerk – dadurch einfach testbar.

const INTERNAL_PORT_EXTERNAL = 0;   // Enums.InternalPortType.External: echte Kamera-/HDMI-/SDI-Eingänge

/**
 * @param atemState     Zustand aus atem-connection (oder null, wenn nie verbunden)
 * @param tallyBySource { [inputId]: { program, preview } } aus dem ATEM-Befehl "TlSr" – oder null
 * @param fallbackTally (me) => { program: number[], preview: number[] } für Geräte ohne TlSr
 */
function buildInputList(atemState, tallyBySource, fallbackTally) {
    if (!atemState || !atemState.inputs) return [];

    let fallback = null;
    if (!tallyBySource && fallbackTally) {
        try {
            fallback = fallbackTally();
        } catch (e) {
            fallback = null;
        }
    }

    return Object.values(atemState.inputs)
        .filter(input => input && input.internalPortType === INTERNAL_PORT_EXTERNAL)
        .sort((a, b) => a.inputId - b.inputId)
        .map(input => {
            const id = input.inputId;
            let program = false;
            let preview = false;
            if (tallyBySource && tallyBySource[id]) {
                program = !!tallyBySource[id].program;
                preview = !!tallyBySource[id].preview;
            } else if (fallback) {
                program = fallback.program.includes(id);
                preview = fallback.preview.includes(id);
            }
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
function buildSnapshot({ connected, ip, atemState, tallyBySource, fallbackTally }) {
    const inputs = buildInputList(atemState, tallyBySource, fallbackTally)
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
