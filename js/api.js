const API = "https://api.openf1.org/v1";
const cache = new Map();

const MIN_REQUEST_INTERVAL = 350;
const MAX_RETRIES = 4;

let lastRequestAt = 0;
let requestQueue = Promise.resolve();

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Distanza le richieste per non sovraccaricare l'API.
function queuedFetch(url) {
    const request = requestQueue.then(async () => {
        const elapsed = Date.now() - lastRequestAt;
        const delay = Math.max(0, MIN_REQUEST_INTERVAL - elapsed);

        if (delay > 0) {
            await wait(delay);
        }

        lastRequestAt = Date.now();
        return fetch(url);
    });

    // Un errore non deve bloccare le richieste successive.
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
            const retryAfter = Number(
                response.headers.get("Retry-After")
            );

            // Se il server comunica un'attesa, rispettala.
            // Altrimenti usa 1, 2, 4 e 8 secondi.
            const delay = Number.isFinite(retryAfter) && retryAfter > 0
                ? retryAfter * 1000
                : 1000 * (2 ** attempt);

            console.warn(
                `OpenF1 429 su ${endpoint}. Nuovo tentativo tra ${delay} ms.`
            );

            await wait(delay);
            continue;
        }

        throw new Error(`OpenF1 ${response.status}: ${endpoint}`);
    }
}

async function get(endpoint) {
    if (cache.has(endpoint)) {
        return cache.get(endpoint);
    }

    const request = fetchWithRetry(endpoint).catch(error => {
        // Consente di riprovare anche se tutti i tentativi falliscono.
        cache.delete(endpoint);
        throw error;
    });

    cache.set(endpoint, request);
    return request;
}




export const getMeetings = year =>
    get(`/meetings?year=${year}`);



export const getSessions = (year, meeting) =>
    get(`/sessions?meeting_key=${meeting}`);



export const getMeetingSessions = meeting =>
    get(`/sessions?meeting_key=${meeting}`);

export const getRaceWeather = sessionKey =>
    get(`/weather?session_key=${sessionKey}`);


export const getSessionResults = sessionKey =>
    get(`/session_result?session_key=${sessionKey}`);

export const getSessionDrivers = sessionKey =>
    get(`/drivers?session_key=${sessionKey}`);




export const getRaceData = async (year, meeting) => {

    const sessions =
        await getSessions(year, meeting);

    const race =
        sessions.find(
            s => s.session_name === "Race"
        );

    if (!race)
        throw new Error("Race session not found.");

    const key =
        race.session_key;


    const [drivers, stints, laps, positions, raceControl] = await Promise.all([
        get(`/drivers?session_key=${key}`),
        get(`/stints?session_key=${key}`),
        get(`/laps?session_key=${key}`),
        get(`/position?session_key=${key}`),
        get(`/race_control?session_key=${key}`)
    ]);

    return { session: race, drivers, stints, laps, positions, raceControl };
};