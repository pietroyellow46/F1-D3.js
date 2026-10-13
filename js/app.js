
import {
    getMeetings,
    getRaceData,
    getMeetingSessions,
    getRaceWeather,
    getSessionResults,
    getSessionDrivers
} from "./api.js";


import {
    getCircuitCharacteristics,
    characteristicLabels
} from "./circuit-data.js";


import {
    prepareRace,
    getStintLaps,
    getStats,
    getDegradation
} from "./data.js";

import {
    drawTimeline,
    showStintDetails,
    drawStintComparison
} from "./charts.js";


const year =
    document.querySelector("#year");

const grandPrix =
    document.querySelector("#grand-prix");

const loadButton =
    document.querySelector("#load-race");

const chart =
    document.querySelector("#stint-chart");

const details =
    document.querySelector("#stint-details");


const circuitCharacteristics =
    document.querySelector("#circuit-characteristics");


    
const meetingInfo = document.querySelector("#meeting-info");
const meetingName = document.querySelector("#meeting-name");
const meetingLocation = document.querySelector("#meeting-location");
const meetingDates = document.querySelector("#meeting-dates");
const circuitName = document.querySelector("#circuit-name");
const meetingSessions = document.querySelector("#meeting-sessions");
const airTemperature = document.querySelector("#air-temperature");
const trackTemperature = document.querySelector("#track-temperature");
const humidity = document.querySelector("#humidity");
const rainfall = document.querySelector("#rainfall");
const raceFinishOrder =    document.querySelector("#race-finish-order");
const comparisonTable = document.querySelector("#stint-comparison-table");
const countryFlag = document.querySelector("#country-flag");

const circuitImage = document.querySelector("#circuit-image");

let currentMeetings = [];
let infoRequestId = 0;


let race;

let raceRequestId = 0;

function clearRaceVisuals() {
    race = null;

    chart.innerHTML = "";
    details.innerHTML = `
        <h2>Stint details</h2>
        <p class="details-placeholder">
            Select a stint to see its details.
        </p>
    `;

const comparisonTable = document.querySelector("#stint-comparison-table");

if (comparisonTable) {
    comparisonTable.innerHTML = "";
}}


const currentYear =
    new Date().getFullYear();


for (
    let y = currentYear;
    y >= 2023;
    y--
) {
    year.add(
        new Option(y, y)
    );
}

year.addEventListener("change", () => {
    raceRequestId++;
    loadButton.disabled = false;
    clearRaceVisuals();
    loadMeetings();
});

loadButton.addEventListener("click", loadRace);

grandPrix.addEventListener("change", () => {
    raceRequestId++;
    loadButton.disabled = false;
    clearRaceVisuals();
    loadMeetingInfo();
});

loadMeetings();


const similarCircuitMap = {
    "Jeddah": ["Baku", "Las Vegas"],
    "Albert Park": ["Montréal", "Miami"],
    "Red Bull Ring": ["Interlagos", "Spa-Francorchamps"],
    "Baku": ["Jeddah", "Montréal", "Marina Bay"],
    "Bahrain": ["Yas Marina", "Shanghai"],
    "Spa-Francorchamps": ["Silverstone", "Suzuka"],
    "Interlagos": ["Red Bull Ring", "Città del Messico"],
    "Montréal": ["Baku", "Monza"],
    "Shanghai": ["Bahrain", "Sepang"],
    "Yas Marina": ["Bahrain", "Miami"],
    "Suzuka": ["Silverstone", "Spa-Francorchamps", "Zandvoort"],
    "Silverstone": ["Suzuka", "Spa-Francorchamps"],
    "Imola": ["Zandvoort", "Suzuka"],
    "Monza": ["Las Vegas", "Montréal"],
    "Città del Messico": ["Monza", "Hungaroring"],
    "Monte Carlo": ["Marina Bay", "Hungaroring"],
    "Zandvoort": ["Hungaroring", "Imola"],
    "Lusail": ["Silverstone", "Mugello"],
    "Marina Bay": ["Monte Carlo", "Baku"],
    "Barcellona": ["Bahrain", "Suzuka"],
    "Madrid": ["Miami", "Jeddah"],
    "Austin": ["Silverstone", "Suzuka", "Hockenheim"],
    "Las Vegas": ["Monza", "Baku"],
    "Miami": ["Albert Park", "Yas Marina"],
    "Hungaroring": ["Monte Carlo", "Zandvoort"]
};

// Traduce i nomi usati da OpenF1 nei nomi della tua mappa.
const circuitAliases = {
    "Melbourne": "Albert Park",
    "Spielberg": "Red Bull Ring",
    "Sakhir": "Bahrain",
    "Montreal": "Montréal",
    "Monte Carlo": "Monte Carlo",
    "Yas Marina Circuit": "Yas Marina",
    "Catalunya": "Barcellona",
    "Mexico City": "Città del Messico",
    "Singapore": "Marina Bay",
    "Madring": "Madrid"
};

function normalizeCircuitName(name) {
    return String(name ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function canonicalCircuitName(meeting) {
    const name = meeting?.circuit_short_name ?? "";
    const alias = Object.entries(circuitAliases).find(
        ([source]) => normalizeCircuitName(source) === normalizeCircuitName(name)
    );

    return alias ? alias[1] : name;
}

function findCircuitMeeting(meetings, circuitName) {
    return meetings.find(meeting =>
        normalizeCircuitName(canonicalCircuitName(meeting)) ===
        normalizeCircuitName(circuitName)
    );
}

async function renderSimilarGps(meeting, requestId) {
    const container = document.querySelector("#similar-gps-list");
    if (!container) return;

    const currentCircuit = canonicalCircuitName(meeting);
    const similarCircuits = similarCircuitMap[currentCircuit];

    if (!similarCircuits?.length) {
        container.innerHTML =
            '<p class="similar-gps-empty">Nessun suggerimento disponibile.</p>';
        return;
    }

    container.innerHTML = "<p>Caricamento suggerimenti...</p>";

    try {
        const year = Number(meeting.year);
        const currentYearMeetings = currentMeetings.filter(m =>
            !m.is_cancelled &&
            !m.meeting_name?.toLowerCase().includes("testing")
        );

        const previousYearMeetings = (await getMeetings(year - 1)).filter(m =>
            !m.is_cancelled &&
            !m.meeting_name?.toLowerCase().includes("testing")
        );

        // Evita di mostrare risultati appartenenti a una scheda ormai superata.
        if (requestId !== infoRequestId) return;

        const suggestions = similarCircuits.map(circuitName => {
            // Priorità: anno selezionato; ripiego: anno precedente.
            const sameYear = findCircuitMeeting(
                currentYearMeetings,
                circuitName
            );

            const previousYear = sameYear ? null : findCircuitMeeting(
                previousYearMeetings,
                circuitName
            );

            return sameYear ?? previousYear;
        }).filter(Boolean);

        if (!suggestions.length) {
            container.innerHTML =
                '<p class="similar-gps-empty">Nessun GP simile trovato per quest’anno o per il precedente.</p>';
            return;
        }

        container.replaceChildren();

        for (const suggestedMeeting of suggestions) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "similar-gp-card";

            const title = document.createElement("strong");
            title.textContent = suggestedMeeting.meeting_name;

            const circuit = document.createElement("span");
            circuit.textContent = canonicalCircuitName(suggestedMeeting);

            const yearLabel = document.createElement("span");
            yearLabel.className = "similar-gp-year";
            yearLabel.textContent = String(suggestedMeeting.year);

            button.append(title, circuit, yearLabel);

            button.addEventListener("click", async () => {
                yearSelectTo(suggestedMeeting);
            });

            container.appendChild(button);
        }
    } catch (error) {
        if (requestId !== infoRequestId) return;

        console.error("Errore nel caricamento dei GP simili:", error);
        container.innerHTML =
            '<p class="similar-gps-empty">Impossibile caricare i suggerimenti.</p>';
    }
}


async function yearSelectTo(meeting) {
    // Invalida le richieste precedenti e pulisce i grafici.
    raceRequestId++;
    infoRequestId++;

    loadButton.disabled = false;
    clearRaceVisuals();

    // Cambia anno, se necessario.
    if (String(year.value) !== String(meeting.year)) {
        year.value = String(meeting.year);
        await loadMeetings();
    }

    // Verifica che il GP sia presente nella lista aggiornata.
    const selectedMeeting = currentMeetings.find(
        m => String(m.meeting_key) === String(meeting.meeting_key)
    );

    if (!selectedMeeting) {
        console.error("GP simile non trovato nell'anno selezionato:", meeting);
        return;
    }

    // Seleziona il GP e aggiorna le informazioni.
    grandPrix.value = String(selectedMeeting.meeting_key);

    await loadMeetingInfo();

    // Carica lap chart e stint comparison della nuova gara.
    await loadRace();
}




function clearRaceVisualizations() {
    clearRaceVisuals();

    const comparison = document.querySelector(
        "#stint-comparison, #stint-comparison-chart, .stint-comparison"
    );

    if (comparison) {
        comparison.hidden = false;
    }

    document.querySelectorAll(
        "#stint-comparison-panel, #comparison-panel"
    ).forEach(panel => {
        panel.hidden = false;
    });
}





async function loadMeetings() {
    grandPrix.innerHTML = "<option>Loading...</option>";
    meetingInfo.hidden = true;

    try {
        const meetings = await getMeetings(year.value);

        currentMeetings = meetings
            .filter(m => !isPreSeasonTest(m))
            .sort(
                (a, b) =>
                    new Date(a.date_start) -
                    new Date(b.date_start)
            );

        grandPrix.innerHTML = currentMeetings
            .map(m =>
                `<option value="${m.meeting_key}">
                    ${m.meeting_name}
                </option>`
            )
            .join("");

        if (currentMeetings.length > 0) {
    grandPrix.value = String(currentMeetings[0].meeting_key);
}
    } catch (error) {
        grandPrix.innerHTML = "<option>Error</option>";
        console.error(error);
    }
}


async function loadMeetingInfo() {
    const requestId = ++infoRequestId;

    const meeting = currentMeetings.find(
        m => String(m.meeting_key) === grandPrix.value
    );

    if (!meeting) {
        meetingInfo.hidden = true;
        return;
    }

    renderSimilarGps(meeting, requestId);

    meetingInfo.hidden = false;

    // Dati già presenti nell'oggetto meeting: nessuna richiesta extra.
    meetingName.textContent =
        meeting.meeting_name ||
        "Gran Premio";

    meetingLocation.textContent = [
        meeting.location,
        meeting.country_name
    ].filter(Boolean).join(", ") || "Località non disponibile";

    countryFlag.hidden = !meeting.country_flag;

    if (meeting.country_flag) {
        countryFlag.src = meeting.country_flag;
        countryFlag.alt = `Bandiera ${meeting.country_name || ""}`;
    } else {
        countryFlag.removeAttribute("src");
    }

    circuitName.textContent =
        meeting.circuit_short_name || "Non disponibile";

    
const characteristics = getCircuitCharacteristics(meeting);

if (!characteristics) {
    console.warn(
        "Valutazioni mancanti:",
        meeting.circuit_short_name,
        "circuit_key:",
        meeting.circuit_key
    );
}

if (!characteristics) {
    circuitCharacteristics.innerHTML =
        "<p class='characteristics-empty'>Valutazioni non disponibili per questo circuito.</p>";
} else {
    circuitCharacteristics.innerHTML = `
        <h3>Caratteristiche Pirelli</h3>
        <div class="characteristics-list">
            ${Object.entries(characteristicLabels).map(([key, label]) => {
                const value = characteristics[key];

                return `
                    <div class="characteristic-row">
                        <span>${label}</span>
                        <div class="rating" aria-label="${value} su 5">
                            ${[1, 2, 3, 4, 5].map(level => `
                                <span class="rating-segment ${level <= value ? "active" : ""}"></span>
                            `).join("")}
                        </div>
                        <strong>${value}/5</strong>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}


    circuitImage.hidden = !meeting.circuit_image;

    if (meeting.circuit_image) {
        circuitImage.src = meeting.circuit_image;
    } else {
        circuitImage.removeAttribute("src");
    }

    const formatDate = value => {
        if (!value) return null;

        const date = new Date(value);

        return Number.isNaN(date.getTime())
            ? null
            : date.toLocaleDateString("it-IT", {
                day: "numeric",
                month: "short",
                year: "numeric",
                timeZone: "UTC"
            });
    };

    meetingDates.textContent = [
        formatDate(meeting.date_start),
        formatDate(meeting.date_end)
    ].filter(Boolean).join(" – ") || "Date non disponibili";

    meetingSessions.textContent = "Caricamento...";
    airTemperature.textContent = "Caricamento...";
    trackTemperature.textContent = "Caricamento...";
    humidity.textContent = "Caricamento...";
    rainfall.textContent = "Caricamento...";
    raceFinishOrder.textContent = "Caricamento...";

    let sessions;

    // 1. Recupera le sessioni del weekend.
    try {
        sessions = await getMeetingSessions(meeting.meeting_key);

        if (requestId !== infoRequestId) return;

        meetingSessions.textContent = [
            ...new Set(
                sessions.map(s => s.session_name).filter(Boolean)
            )
        ].join(", ") || "Non disponibili";
    } catch (error) {
        console.error("Errore nel caricamento delle sessioni:", error);
        meetingSessions.textContent = "Non disponibili";
        raceFinishOrder.textContent = "Risultati non disponibili";

        airTemperature.textContent = "Non disponibile";
        trackTemperature.textContent = "Non disponibile";
        humidity.textContent = "Non disponibile";
        rainfall.textContent = "Non disponibile";
        return;
    }

    const raceSession = sessions.find(
        s => s.session_name === "Race"
    );

    if (!raceSession) {
        raceFinishOrder.textContent = "Sessione Race non disponibile";
        airTemperature.textContent = "Non disponibile";
        trackTemperature.textContent = "Non disponibile";
        humidity.textContent = "Non disponibile";
        rainfall.textContent = "Non disponibile";
        return;
    }

    // 2. Risultati e meteo sono indipendenti:
    // un errore in uno non deve cancellare l'altro.
    const [resultsOutcome, driversOutcome, weatherOutcome] =
        await Promise.allSettled([
            getSessionResults(raceSession.session_key),
            getSessionDrivers(raceSession.session_key),
            getRaceWeather(raceSession.session_key)
        ]);

    if (requestId !== infoRequestId) return;

    // 3. Ordine d'arrivo.
    if (
        resultsOutcome.status === "fulfilled" &&
        driversOutcome.status === "fulfilled"
    ) {
        const results = resultsOutcome.value;
        const drivers = driversOutcome.value;

        const acronymByNumber = new Map(
            drivers.map(driver => [
                Number(driver.driver_number),
                driver.name_acronym
            ])
        );

        raceFinishOrder.textContent = results
            .filter(result =>
                Number.isFinite(Number(result.position)) &&
                result.position !== null
            )
            .sort((a, b) => Number(a.position) - Number(b.position))
            .map(result => {
                const acronym =
                    acronymByNumber.get(Number(result.driver_number)) ||
                    `#${result.driver_number}`;

                return `${result.position}. ${acronym}`;
            })
            .join("   ") || "Risultati non disponibili";
    } else {
        console.error(
            "Errore risultati:",
            resultsOutcome.status === "rejected"
                ? resultsOutcome.reason
                : driversOutcome.reason
        );

        raceFinishOrder.textContent = "Risultati non disponibili";
    }

    // 4. Meteo: gestito indipendentemente dai risultati.
    if (weatherOutcome.status === "fulfilled") {
        const weather = weatherOutcome.value;

        const average = key => {
            const values = weather
                .map(item => item[key])
                .filter(value =>
                    value !== null &&
                    value !== undefined &&
                    Number.isFinite(Number(value))
                )
                .map(Number);

            return values.length
                ? values.reduce((sum, value) => sum + value, 0)
                    / values.length
                : null;
        };

        const formatAverage = (key, suffix = "") => {
            const value = average(key);

            return value === null
                ? "Non disponibile"
                : `${value.toFixed(1)}${suffix}`;
        };

        airTemperature.textContent =
            formatAverage("air_temperature", " °C");

        trackTemperature.textContent =
            formatAverage("track_temperature", " °C");

        humidity.textContent =
            formatAverage("humidity", " %");

        // rainfall indica se è stata rilevata pioggia.
        const rainValues = weather
            .map(item => item.rainfall)
            .filter(value =>
                value !== null &&
                value !== undefined &&
                Number.isFinite(Number(value))
            )
            .map(Number);

        rainfall.textContent = rainValues.length
            ? (rainValues.some(value => value > 0) ? "Sì" : "No")
            : "Non disponibile";
    } else {
        console.error("Errore nel caricamento del meteo:", weatherOutcome.reason);

        airTemperature.textContent = "Non disponibile";
        trackTemperature.textContent = "Non disponibile";
        humidity.textContent = "Non disponibile";
        rainfall.textContent = "Non disponibile";
    }
}




async function loadRace() {
    const requestId = ++raceRequestId;
    const selectedMeeting = grandPrix.value;
    const selectedYear = year.value;

    clearRaceVisuals();
    loadButton.disabled = true;

    details.innerHTML = `
        <h2>Stint details</h2>
        <p class="details-placeholder">
            Loading race...
        </p>
    `;

    try {
        const raw = await getRaceData(
            selectedYear,
            selectedMeeting
        );

        // Ignora le risposte di richieste ormai superate.
        if (
            requestId !== raceRequestId ||
            selectedMeeting !== grandPrix.value ||
            selectedYear !== year.value
        ) return;

        race = prepareRace(raw);

        drawTimeline(
            chart,
            race,
            showStint
        );


        // Prepara le statistiche comparative di ogni stint
        const comparisonRows = race.stints.map(stint => {
            const laps = getStintLaps(
                stint,
                race.laps,
                race.raceControl
            );

            const stats = getStats(laps);
            const degradation = getDegradation(laps);

            const rawCompound = String(stint.compound ?? "")
                .trim()
                .toUpperCase();

            const knownCompounds = [
                "SOFT",
                "MEDIUM",
                "HARD",
                "INTERMEDIATE",
                "WET"
            ];

            const compound = knownCompounds.includes(rawCompound)
                ? rawCompound
                : "UNKNOWN";

            return {
                driver: stint.acronym,
                compound,
                start: stint.start,
                end: stint.end,
                duration: stint.end - stint.start + 1,
                average: stats?.average ?? null,
                degradation,
                stint
            };
        });

        if (
    requestId !== raceRequestId ||
    selectedMeeting !== grandPrix.value ||
    selectedYear !== year.value
) return;

        const comparisonContainer = document.querySelector("#stint-comparison-table");

if (!comparisonContainer) {
    console.error(
        "Stint comparison: elemento #stint-comparison-table non trovato in index.html"
    );
} else {
    comparisonContainer.replaceChildren();

    drawStintComparison(
        comparisonContainer,
        comparisonRows,
        showStint
    );
}

        details.innerHTML = `
            <h2>Stint details</h2>
            <p class="details-placeholder">
                Select a stint to see its details.
            </p>
        `;

    } catch (error) {
        if (requestId !== raceRequestId) return;

        console.error(error);
        clearRaceVisuals();

        details.innerHTML = `
            <h2>Error</h2>
            <p class="error">
                Unable to load this race.
            </p>
        `;
    } finally {
        if (requestId === raceRequestId) {
            loadButton.disabled = false;
        }
    }
}



function showStint(stint) {
    const laps = getStintLaps(stint, race.laps, []);
    const stats = getStats(laps);
    const degradation = getDegradation(laps);

    showStintDetails(
        details,
        stint,
        laps,
        stats,
        degradation,
        race.raceControl
    );
}

function isPreSeasonTest(meeting) {
    const name =
        `${meeting.meeting_name ?? ""}
         ${meeting.meeting_official_name ?? ""}`
            .toLowerCase();

    return (
        name.includes("testing") ||
        name.includes("test")
    );
}