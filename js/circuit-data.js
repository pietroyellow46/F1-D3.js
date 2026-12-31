
// Nomi mostrati per le caratteristiche dei circuiti
export const characteristicLabels = {
    traction: "Traction",
    tyreStress: "Tyre Stress",
    asphaltGrip: "Asphalt Grip",
    braking: "Braking",
    asphaltAbrasion: "Asphalt Abrasion",
    lateral: "Lateral Load",
    trackEvolution: "Track Evolution",
    downforce: "Downforce"
};

// Valutazioni nell'ordine: trazione, stress gomme, grip, frenata, abrasività, carico laterale, evoluzione pista, carico aerodinamico.
const circuitCharacteristics = {
    // Bahrain
    63: {
        traction: 4, tyreStress: 3, asphaltGrip: 4, braking: 4,
        asphaltAbrasion: 5, lateral: 3, trackEvolution: 4, downforce: 3
    },

    // Jeddah
    149: {
        traction: 2, tyreStress: 3, asphaltGrip: 4, braking: 3,
        asphaltAbrasion: 2, lateral: 4, trackEvolution: 4, downforce: 2
    },

    // Australia — Melbourne
    10: {
        traction: 2, tyreStress: 3, asphaltGrip: 2, braking: 2,
        asphaltAbrasion: 2, lateral: 3, trackEvolution: 4, downforce: 3
    },

    // Red Bull Ring — Spielberg
    19: {
        traction: 2, tyreStress: 3, asphaltGrip: 3, braking: 3,
        asphaltAbrasion: 3, lateral: 3, trackEvolution: 3, downforce: 3
    },

    // Baku
    144: {
        traction: 5, tyreStress: 3, asphaltGrip: 2, braking: 4,
        asphaltAbrasion: 1, lateral: 1, trackEvolution: 5, downforce: 1
    },

    // Sepang
    12: {
        traction: 3, tyreStress: 4, asphaltGrip: 2, braking: 4,
        asphaltAbrasion: 4, lateral: 4, trackEvolution: 4, downforce: 4
    },

    // Spa-Francorchamps
    7: {
        traction: 4, tyreStress: 5, asphaltGrip: 3, braking: 4,
        asphaltAbrasion: 3, lateral: 5, trackEvolution: 3, downforce: 2
    },

    // Interlagos
    14: {
        traction: 3, tyreStress: 3, asphaltGrip: 3, braking: 3,
        asphaltAbrasion: 2, lateral: 3, trackEvolution: 5, downforce: 4
    },

    // Canada — Montreal
    23: {
        traction: 4, tyreStress: 3, asphaltGrip: 2, braking: 5,
        asphaltAbrasion: 1, lateral: 1, trackEvolution: 5, downforce: 1
    },

    // Shanghai
    49: {
        traction: 3, tyreStress: 4, asphaltGrip: 3, braking: 4,
        asphaltAbrasion: 2, lateral: 4, trackEvolution: 4, downforce: 3
    },

    // Abu Dhabi — Yas Marina
    70: {
        traction: 4, tyreStress: 3, asphaltGrip: 3, braking: 4,
        asphaltAbrasion: 3, lateral: 3, trackEvolution: 4, downforce: 3
    },

    // Suzuka
    46: {
        traction: 3, tyreStress: 5, asphaltGrip: 4, braking: 2,
        asphaltAbrasion: 3, lateral: 5, trackEvolution: 4, downforce: 4
    },

    // Silverstone
    2: {
        traction: 3, tyreStress: 5, asphaltGrip: 4, braking: 2,
        asphaltAbrasion: 2, lateral: 5, trackEvolution: 2, downforce: 4
    },

    // Imola
    6: {
        traction: 2, tyreStress: 3, asphaltGrip: 2, braking: 3,
        asphaltAbrasion: 2, lateral: 3, trackEvolution: 2, downforce: 3
    },

    // Monza
    39: {
        traction: 3, tyreStress: 3, asphaltGrip: 3, braking: 4,
        asphaltAbrasion: 2, lateral: 2, trackEvolution: 4, downforce: 1
    },

    // Messico — Mexico City
    65: {
        traction: 3, tyreStress: 2, asphaltGrip: 2, braking: 3,
        asphaltAbrasion: 2, lateral: 2, trackEvolution: 5, downforce: 5
    },

    // Monaco — Monte Carlo
    22: {
        traction: 5, tyreStress: 1, asphaltGrip: 2, braking: 2,
        asphaltAbrasion: 1, lateral: 1, trackEvolution: 5, downforce: 5
    },

    // Zandvoort
    55: {
        traction: 3, tyreStress: 5, asphaltGrip: 3, braking: 3,
        asphaltAbrasion: 3, lateral: 4, trackEvolution: 4, downforce: 4
    },

    // Lusail
    150: {
        traction: 3, tyreStress: 5, asphaltGrip: 3, braking: 3,
        asphaltAbrasion: 2, lateral: 5, trackEvolution: 4, downforce: 4
    },

    // Singapore
    61: {
        traction: 4, tyreStress: 2, asphaltGrip: 3, braking: 5,
        asphaltAbrasion: 3, lateral: 2, trackEvolution: 5, downforce: 5
    },

    // Barcellona — Catalunya
    15: {
        traction: 3, tyreStress: 5, asphaltGrip: 2, braking: 3,
        asphaltAbrasion: 4, lateral: 5, trackEvolution: 3, downforce: 4
    },

    // Madrid — Madring
    153: {
        traction: 3, tyreStress: 3, asphaltGrip: 4, braking: 3,
        asphaltAbrasion: 2, lateral: 4, trackEvolution: 5, downforce: 3
    },

    // Austin — COTA
    9: {
        traction: 4, tyreStress: 4, asphaltGrip: 3, braking: 3,
        asphaltAbrasion: 3, lateral: 4, trackEvolution: 4, downforce: 4
    },

    // Las Vegas
    152: {
        traction: 2, tyreStress: 4, asphaltGrip: 1, braking: 3,
        asphaltAbrasion: 2, lateral: 2, trackEvolution: 5, downforce: 1
    },

    // Miami
    151: {
        traction: 3, tyreStress: 3, asphaltGrip: 3, braking: 3,
        asphaltAbrasion: 3, lateral: 3, trackEvolution: 5, downforce: 2
    },

    // Ungheria — Hungaroring
    4: {
        traction: 4, tyreStress: 3, asphaltGrip: 3, braking: 3,
        asphaltAbrasion: 3, lateral: 3, trackEvolution: 4, downforce: 5
    }
};

// Restituisce le valutazioni in base a circuit_key
export function getCircuitCharacteristics(meeting) {
    if (!meeting || meeting.circuit_key == null) {
        return null;
    }

    return circuitCharacteristics[meeting.circuit_key] ?? null;
}
