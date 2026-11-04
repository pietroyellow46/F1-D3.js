
const API = "https://api.openf1.org/v1";
const OFFLINE_BASE = "./data/offline";

const cache = new Map();

const MIN_REQUEST_INTERVAL = 350;
const MAX_RETRIES = 4;

let lastRequestAt = 0;
let requestQueue = Promise.resolve();

let dataMode = localStorage.getItem("data-mode") || "online";

const meetingYears = new Map();
const sessionMeetings = new Map();

let offlineIndexPromise = null;


function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}


// --------------------------------------------------
// DATA MODE
// --------------------------------------------------

export function getDataMode() {
    return dataMode;
}

export function setDataMode(mode) {
    if (mode !== "online" && mode !== "offline") {
        throw new Error(`Invalid data mode: ${mode}`);
    }

    dataMode = mode;
    localStorage.setItem("data-mode", mode);

    cache.clear();
    meetingYears.clear();
    sessionMeetings.clear();
    offlineIndexPromise = null;

    console.log(`Data source changed to: ${dataMode}`);
}


// --------------------------------------------------
// ONLINE REQUESTS
// --------------------------------------------------

function queuedFetch(url) {
    const request = requestQueue.then(async () => {
        const elapsed = Date.now() - lastRequestAt;
        const delay = Math.max(0, MIN_REQUEST_INTERVAL - elapsed);

        if (delay > 0) await wait(delay);

        lastRequestAt = Date.now();
        return fetch(url);
    });

    requestQueue = request.then(
        () => undefined,
        () => undefined
    );

    return request;
}

async function fetchWithRetry(endpoint) {
    const url = API + endpoint;

    for (let attempt = 0; ; attempt++) {
        const response = await queuedFetch(url);

        if (response.ok) {
            return response.json();
        }

        if (response.status === 429 && attempt < MAX_RETRIES) {
            const retryAfter = Number(response.headers.get("Retry-After"));

            const delay = Number.isFinite(retryAfter) && retryAfter > 0
                ? retryAfter * 1000
                : 1000 * (2 ** attempt);

            console.warn(
                `OpenF1 429 on ${endpoint}. Retrying in ${delay} ms.`
            );

            await wait(delay);
            continue;
        }

        throw new Error(`OpenF1 ${response.status}: ${endpoint}`);
    }
}


// --------------------------------------------------
// OFFLINE INDEX
// --------------------------------------------------

export async function getOfflineIndex() {
    if (!offlineIndexPromise) {
        offlineIndexPromise = readOfflineFile(
            `${OFFLINE_BASE}/index.json`
        ).then(index => {
            if (!Array.isArray(index.grand_prix)) {
                throw new Error("Invalid offline index.");
            }

            return index;
        }).catch(error => {
            offlineIndexPromise = null;
            throw error;
        });
    }

    return offlineIndexPromise;
}


// --------------------------------------------------
// OFFLINE REQUESTS
// --------------------------------------------------

async function readOfflineFile(path) {
    const response = await fetch(path);

    if (!response.ok) {
        throw new Error(
            `Offline file not found: ${path} (HTTP ${response.status})`
        );
    }

    return response.json();
}

function getMeetingYear(meetingKey) {
    const year = meetingYears.get(Number(meetingKey));

    if (!year) {
        throw new Error(
            `Year not found for meeting ${meetingKey}. Load the meetings first.`
        );
    }

    return year;
}

function getMeetingKeyFromSession(sessionKey) {
    const meetingKey = sessionMeetings.get(Number(sessionKey));

    if (!meetingKey) {
        throw new Error(
            `Meeting not found for session ${sessionKey}. Load the sessions first.`
        );
    }

    return meetingKey;
}

function offlineMeetingPath(year, meetingKey) {
    return `${OFFLINE_BASE}/${year}/${meetingKey}`;
}

async function getOfflineRaceFile(sessionKey, filename) {
    const meetingKey = getMeetingKeyFromSession(sessionKey);
    const year = getMeetingYear(meetingKey);

    const path =
        `${offlineMeetingPath(year, meetingKey)}/race/${filename}.json`;

    return readOfflineFile(path);
}


// --------------------------------------------------
// GENERIC GET
// --------------------------------------------------

async function get(endpoint) {
    if (cache.has(endpoint)) {
        return cache.get(endpoint);
    }

    const request = fetchWithRetry(endpoint).catch(error => {
        cache.delete(endpoint);
        throw error;
    });

    cache.set(endpoint, request);

    return request;
}


// --------------------------------------------------
// MEETINGS
// --------------------------------------------------

export async function getMeetings(year) {
    if (dataMode === "online") {
        const meetings = await get(`/meetings?year=${year}`);

        meetings.forEach(meeting => {
            meetingYears.set(Number(meeting.meeting_key), Number(year));
        });

        return meetings;
    }

    const index = await getOfflineIndex();

    const meetings = index.grand_prix
        .filter(entry => Number(entry.year) === Number(year))
        .map(entry => entry.meeting);

    meetings.forEach(meeting => {
        meetingYears.set(Number(meeting.meeting_key), Number(year));
    });

    return meetings;
}


// --------------------------------------------------
// SESSIONS
// --------------------------------------------------

export async function getSessions(year, meeting) {
    const sessions = dataMode === "online"
        ? await get(`/sessions?meeting_key=${meeting}`)
        : await readOfflineFile(
            `${offlineMeetingPath(year, meeting)}/sessions.json`
        );

    meetingYears.set(Number(meeting), Number(year));

    sessions.forEach(session => {
        sessionMeetings.set(
            Number(session.session_key),
            Number(meeting)
        );
    });

    return sessions;
}

export async function getMeetingSessions(meeting) {
    const year = getMeetingYear(meeting);

    return getSessions(year, meeting);
}


// --------------------------------------------------
// WEATHER
// --------------------------------------------------

export async function getRaceWeather(sessionKey) {
    if (dataMode === "online") {
        return get(`/weather?session_key=${sessionKey}`);
    }

    return getOfflineRaceFile(sessionKey, "weather");
}


// --------------------------------------------------
// SESSION RESULTS
// --------------------------------------------------

export async function getSessionResults(sessionKey) {
    if (dataMode === "online") {
        return get(`/session_result?session_key=${sessionKey}`);
    }

    return getOfflineRaceFile(sessionKey, "results");
}


// --------------------------------------------------
// SESSION DRIVERS
// --------------------------------------------------

export async function getSessionDrivers(sessionKey) {
    if (dataMode === "online") {
        return get(`/drivers?session_key=${sessionKey}`);
    }

    return getOfflineRaceFile(sessionKey, "drivers");
}


// --------------------------------------------------
// RACE DATA
// --------------------------------------------------

export async function getRaceData(year, meeting) {
    const sessions = await getSessions(year, meeting);

    const race = sessions.find(
        session => session.session_name === "Race"
    );

    if (!race) {
        throw new Error("Race session not found.");
    }

    const key = race.session_key;

    if (dataMode === "online") {
        const [drivers, stints, laps, positions, raceControl] =
            await Promise.all([
                get(`/drivers?session_key=${key}`),
                get(`/stints?session_key=${key}`),
                get(`/laps?session_key=${key}`),
                get(`/position?session_key=${key}`),
                get(`/race_control?session_key=${key}`)
            ]);

        return {
            session: race,
            drivers,
            stints,
            laps,
            positions,
            raceControl
        };
    }

    const [
        drivers,
        stints,
        laps,
        positions,
        raceControl
    ] = await Promise.all([
        getOfflineRaceFile(key, "drivers"),
        getOfflineRaceFile(key, "stints"),
        getOfflineRaceFile(key, "laps"),
        getOfflineRaceFile(key, "positions"),
        getOfflineRaceFile(key, "race-control")
    ]);

    return {
        session: race,
        drivers,
        stints,
        laps,
        positions,
        raceControl
    };
}
