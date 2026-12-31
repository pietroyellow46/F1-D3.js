
// File principale: gestisce interfaccia, eventi e caricamento dati
import {
    getMeetings,
    getRaceData,
    getMeetingSessions,
    getRaceWeather,
    getSessionResults,
    getSessionDrivers,
    getOfflineIndex,
    setDataMode,
    getDataMode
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


// Riferimenti agli elementi della pagina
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
const raceFinishOrder = document.querySelector("#race-finish-order");
const comparisonTable = document.querySelector("#stint-comparison-table");
const countryFlag = document.querySelector("#country-flag");

const circuitImage = document.querySelector("#circuit-image");

const dataMode = document.querySelector("#data-mode");
const status = document.querySelector("#status");


const toggleComparison = document.querySelector("#toggle-comparison");
const comparisonContent = document.querySelector(
    "#stint-comparison-content"
);

// Default mode: ONLINE at every startup
const isModeSwitchReload = sessionStorage.getItem("modeSwitchReload");

if (isModeSwitchReload) {
    sessionStorage.removeItem("modeSwitchReload");
} else {
    setDataMode("online");
}

dataMode.checked = getDataMode() === "offline";

dataMode.addEventListener("change", () => {
    const newMode = dataMode.checked ? "offline" : "online";

    setDataMode(newMode);
    sessionStorage.setItem("modeSwitchReload", "true");

    location.reload();
});

// Apre/chiude il confronto stint
toggleComparison.addEventListener("click", () => {
    const isOpening = comparisonContent.hidden;

    comparisonContent.hidden = !isOpening;

    toggleComparison.setAttribute(
        "aria-expanded",
        String(isOpening)
    );
});


// Gli ID richiesta servono a scartare risposte superate
let currentMeetings = [];
let infoRequestId = 0;


let race;

let raceRequestId = 0;

// Svuota grafici e dettagli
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
    }
}


year.addEventListener("change", async () => {
    raceRequestId++;
    infoRequestId++;

    loadButton.disabled = false;
    clearRaceVisuals();

    try {
        await loadMeetings();

        if (currentMeetings.length > 0) {
            await loadMeetingInfo();
        }
    } catch (error) {
        console.error("Error changing season:", error);
    }
});

loadButton.addEventListener("click", loadRace);

grandPrix.addEventListener("change", () => {
    raceRequestId++;
    loadButton.disabled = false;
    clearRaceVisuals();
    loadMeetingInfo();
});

loadMeetings();


// Circuiti con caratteristiche simili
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

// Traduce i nomi usati da OpenF1 nei nomi della tua mappa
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

// Mostra i GP suggeriti su circuiti simili
async function renderSimilarGps(meeting, requestId) {
    const container = document.querySelector("#similar-gps-list");
    if (!container) return;

    const currentCircuit = canonicalCircuitName(meeting);
    const similarCircuits = similarCircuitMap[currentCircuit];

    if (!similarCircuits?.length) {
        container.innerHTML =
            '<p class="similar-gps-empty">No suggestions available.</p>';
        return;
    }

    container.innerHTML = "<p>Loading suggestions...</p>";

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

        // Evita di mostrare risultati appartenenti a una scheda ormai superata
        if (requestId !== infoRequestId) return;

        const suggestions = similarCircuits.map(circuitName => {
            // Priorità: anno selezionato; ripiego: anno precedente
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
                '<p class="similar-gps-empty">No similar races found for this year or the previous year.</p>';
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

        console.error("Error loading similar GPs:", error);
        container.innerHTML =
            '<p class="similar-gps-empty">Unable to load suggestions.</p>';
    }
}


async function yearSelectTo(meeting) {
    // Invalida le richieste precedenti e pulisce i grafici
    raceRequestId++;
    infoRequestId++;

    loadButton.disabled = false;
    clearRaceVisuals();

    // Cambia anno, se necessario
    if (String(year.value) !== String(meeting.year)) {
        year.value = String(meeting.year);
        await loadMeetings();
    }

    // Verifica che il GP sia presente nella lista aggiornata
    const selectedMeeting = currentMeetings.find(
        m => String(m.meeting_key) === String(meeting.meeting_key)
    );

    if (!selectedMeeting) {
        console.error("Similar GP not found for the selected year:", meeting);
        return;
    }

    // Seleziona il GP e aggiorna le informazioni
    grandPrix.value = String(selectedMeeting.meeting_key);

    await loadMeetingInfo();

    // Carica lap chart e stint comparison della nuova gara
    await loadRace();
}




function clearRaceVisualizations() {
    clearRaceVisuals();

    const comparisonContent = document.querySelector(
        "#stint-comparison-content"
    );

    const toggleComparison = document.querySelector(
        "#toggle-comparison"
    );

    if (comparisonContent) {
        comparisonContent.hidden = true;
    }

    if (toggleComparison) {
        toggleComparison.textContent = "Show stint comparison";
        toggleComparison.setAttribute("aria-expanded", "false");
    }
}





// Popola il menu dei Gran Premi
async function loadMeetings() {
    grandPrix.innerHTML = "<option>Loading...</option>";
    meetingInfo.hidden = true;

    try {
        const meetings = await getMeetings(year.value);


        const now = new Date();

        currentMeetings = meetings
            .filter(m =>
                !isPreSeasonTest(m) &&
                !m.is_cancelled &&
                (
                    getDataMode() === "offline" ||
                    new Date(m.date_end) < now
                )
            )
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
        grandPrix.innerHTML =
            '<option value="">Unable to load Grand Prix</option>';

        currentMeetings = [];

        console.error("Error loading meetings:", error);

        throw error;
    }
}


// Scheda del GP: info, risultati e meteo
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

    const characteristics = getCircuitCharacteristics(meeting);

    if (!characteristics) {
        console.warn(
            "Missing evaluations:",
            meeting.circuit_short_name,
            "circuit_key:",
            meeting.circuit_key
        );

        circuitCharacteristics.innerHTML =
            "<p class='characteristics-empty'>Evaluations not available for this circuit.</p>";
    } else {
        circuitCharacteristics.innerHTML = `
        <h3>Circuit characteristics</h3>
        <div class="characteristics-list">
            ${Object.entries(characteristicLabels).map(([key, label]) => {
            const value = characteristics[key];

            return `
                    <div class="characteristic-row">
                        <span>${label}</span>
                        <div class="rating" aria-label="${value} out of 5">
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


    // Dati già presenti nell'oggetto meeting: nessuna richiesta extra
    meetingName.textContent =
        meeting.meeting_name ||
        "Grand Prix";

    meetingLocation.textContent = [
        meeting.location,
        meeting.country_name
    ].filter(Boolean).join(", ") || "Location not available";

    countryFlag.hidden = !meeting.country_flag;

    if (meeting.country_flag) {
        countryFlag.src = meeting.country_flag;
        countryFlag.alt = `Flag ${meeting.country_name || ""}`;
    } else {
        countryFlag.removeAttribute("src");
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
    ].filter(Boolean).join(" – ") || "Date not available";

    meetingSessions.textContent = "Loading...";
    airTemperature.textContent = "Loading...";
    trackTemperature.textContent = "Loading...";
    humidity.textContent = "Loading...";
    rainfall.textContent = "Loading...";
    raceFinishOrder.textContent = "Loading...";

    let sessions;

    // 1. Recupera le sessioni del weekend
    try {
        sessions = await getMeetingSessions(meeting.meeting_key);

        if (requestId !== infoRequestId) return;

        meetingSessions.textContent = [
            ...new Set(
                sessions.map(s => s.session_name).filter(Boolean)
            )
        ].join(", ") || "Not available";
    } catch (error) {
        console.error("Error loading sessions:", error);
        meetingSessions.textContent = "Not available";
        raceFinishOrder.textContent = "Results not available";

        airTemperature.textContent = "Not available";
        trackTemperature.textContent = "Not available";
        humidity.textContent = "Not available";
        rainfall.textContent = "Not available";
        return;
    }

    const raceSession = sessions.find(
        s => s.session_name === "Race"
    );

    if (!raceSession) {
        raceFinishOrder.textContent = "Race session not available";
        airTemperature.textContent = "Not available";
        trackTemperature.textContent = "Not available";
        humidity.textContent = "Not available";
        rainfall.textContent = "Not available";
        return;
    }

    // Risultati e meteo sono indipendenti
    const [resultsOutcome, driversOutcome, weatherOutcome] =
        await Promise.allSettled([
            getSessionResults(raceSession.session_key),
            getSessionDrivers(raceSession.session_key),
            getRaceWeather(raceSession.session_key)
        ]);

    if (requestId !== infoRequestId) return;

    // Ordine d'arrivo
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

        const finishers = results
            .filter(result =>
                result.position !== null &&
                Number.isFinite(Number(result.position))
            )
            .sort((a, b) => Number(a.position) - Number(b.position))
            .map(result => {
                const acronym =
                    acronymByNumber.get(Number(result.driver_number)) ||
                    `#${result.driver_number}`;

                return `${result.position}. ${acronym}`;
            });

        raceFinishOrder.replaceChildren();

        if (finishers.length > 0) {
            finishers.forEach(text => {
                const item = document.createElement("span");
                item.textContent = text;
                raceFinishOrder.appendChild(item);
            });
        } else {
            raceFinishOrder.textContent = "Results not available";
        }
    } else {
        console.error(
            "Error loading results:",
            resultsOutcome.status === "rejected"
                ? resultsOutcome.reason
                : driversOutcome.reason
        );

        raceFinishOrder.textContent = "Results not available";
    }


    // Meteo: gestito indipendentemente dai risultati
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
                ? "Not available"
                : `${value.toFixed(1)}${suffix}`;
        };

        airTemperature.textContent =
            formatAverage("air_temperature", " °C");

        trackTemperature.textContent =
            formatAverage("track_temperature", " °C");

        humidity.textContent =
            formatAverage("humidity", " %");

        // rainfall indica se è stata rilevata pioggia
        const rainValues = weather
            .map(item => item.rainfall)
            .filter(value =>
                value !== null &&
                value !== undefined &&
                Number.isFinite(Number(value))
            )
            .map(Number);

        rainfall.textContent = rainValues.length
            ? (rainValues.some(value => value > 0) ? "Yes" : "No")
            : "Not available";
    } else {
        console.error("Error loading weather data:", weatherOutcome.reason);

        airTemperature.textContent = "Not available";
        trackTemperature.textContent = "Not available";
        humidity.textContent = "Not available";
        rainfall.textContent = "Not available";
    }
}




// Carica la gara e disegna timeline e confronto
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

        // Ignora le risposte di richieste ormai superate
        if (
            requestId !== raceRequestId ||
            selectedMeeting !== grandPrix.value ||
            selectedYear !== year.value
        ) return;

        race = prepareRace(raw);

        drawTimeline(
            chart,
            race,
            showStint,
            race.raceControl ?? []
        );

        const finalPositionByDriver = new Map();

        [...(race.positions ?? [])]
            .sort((a, b) => new Date(a.date) - new Date(b.date))
            .forEach(p => {
                finalPositionByDriver.set(
                    Number(p.driver_number),
                    Number(p.position)
                );
            });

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
                position: finalPositionByDriver.get(
                    Number(stint.driverNumber)
                ) ?? Infinity,
                start: stint.start,
                end: stint.end,
                duration: stint.end - stint.start + 1,
                average: stats?.average ?? null,
                degradation,
                stint
            };
        });

        comparisonRows.sort((a, b) =>
            a.position - b.position || a.start - b.start
        );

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


// Dettaglio dello stint selezionato
function showStint(stint) {
    const laps = getStintLaps(
        stint,
        race.laps,
        race.raceControl ?? []
    );

    const stats = getStats(laps);
    const degradation = getDegradation(laps);

    showStintDetails(
        details,
        stint,
        laps,
        stats,
        degradation,
        race.raceControl ?? []
    );
}

// Riconosce i test pre-stagionali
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

// INITIALIZE APPLICATION

async function initializeApp() {

    const currentYear = new Date().getFullYear();

    year.innerHTML = "";

    try {

        let availableYears = [];

        if (getDataMode() === "offline") {

            status.textContent = "Loading offline archive...";

            const index = await getOfflineIndex();

            availableYears = [
                ...new Set(
                    index.grand_prix.map(entry => Number(entry.year))
                )
            ].sort((a, b) => b - a);

        } else {

            availableYears = [];

            for (let y = currentYear; y >= 2023; y--) {
                availableYears.push(y);
            }
        }

        if (availableYears.length === 0) {
            grandPrix.innerHTML =
                '<option value="">No downloaded Grand Prix</option>';

            status.textContent =
                "No Grand Prix available offline. Download a race first.";

            return;
        }

        availableYears.forEach(y => {
            year.add(new Option(y, y));
        });

        year.value = String(availableYears[0]);

        await loadMeetings();

        if (currentMeetings.length > 0) {
            await loadMeetingInfo();

            status.textContent = "";
        } else {
            status.textContent =
                getDataMode() === "offline"
                    ? "No downloaded Grand Prix for this season."
                    : "No completed Grand Prix available.";
        }

    } catch (error) {

        console.error("Initialization error:", error);

        status.textContent =
            `Unable to initialize ${getDataMode().toUpperCase()} mode: ${error.message}`;

        grandPrix.innerHTML =
            '<option value="">Unable to load Grand Prix</option>';
    }
}

// Avvio
initializeApp();