export function prepareRace(data) {

    const finishOrder =
        getFinishOrder(
            data.positions,
            data.drivers
        );

    const drivers = new Map(
        finishOrder.map(d => [
            d.driver_number,
            d
        ])
    );

    const rows = finishOrder
        .filter(d =>
            data.stints.some(
                s =>
                    s.driver_number ===
                    d.driver_number
            )
        )
        .map(d => ({
            driverNumber: d.driver_number,
            acronym: d.name_acronym,
            teamColour: d.team_colour,
            driver: d
        }));

    const stints = data.stints
        .map(s => {
            const rawStart = Number(s.lap_start);
            const rawEnd = Number(s.lap_end);
            const start = Math.max(1, rawStart || 1);
            const end = Math.max(start, rawEnd || start);

            return {
                ...s,
                start,
                end,
                driverNumber: s.driver_number,
                acronym: drivers.get(
                    s.driver_number
                )?.name_acronym
            };
        })
        .filter(s =>
            Number.isFinite(s.start) &&
            Number.isFinite(s.end) &&
            s.acronym
        );

    return {
        ...data,
        rows,
        stints
    };
}


/*
========================================
LAP DELLO STINT
========================================
*/

export function getStintLaps(
    stint,
    laps,
    raceControl
) {
    const neutralized =
        getNeutralizedLaps(raceControl);

    let result = laps
        .filter(l =>
            l.driver_number ===
            stint.driverNumber &&

            Number(l.lap_number) >=
            stint.start &&

            Number(l.lap_number) <=
            stint.end &&

            l.lap_duration != null &&

            !l.is_pit_out_lap
        )
        .map(l => ({
            lap: Number(l.lap_number),
            time: Number(l.lap_duration)
        }))
        .filter(l =>
            Number.isFinite(l.lap) &&
            Number.isFinite(l.time) &&
            !neutralized.has(l.lap)
        )
        .sort((a, b) => a.lap - b.lap);

    /*
    ====================================
    FILTRO 107%
    ====================================
    */

    if (!result.length)
        return [];

    const best = Math.min(
        ...result.map(l => l.time)
    );

    result = result.filter(
        l => l.time <= best * 1.07
    );

    return result;
}


/*
========================================
SC / VSC / RED FLAG
========================================
*/

function getNeutralizedLaps(events = []) {
    const laps = new Set();

    let active = false;
    let start = null;

    for (const event of events) {
        const text =
            `${event.category ?? ""} ${event.message ?? ""}`
                .toLowerCase();

        const lap = Number(event.lap_number);

        if (!Number.isFinite(lap))
            continue;

        const begins =
            text.includes("safety car deployed") ||
            text.includes("virtual safety car deployed") ||
            text.includes("vsc deployed") ||
            text.includes("red flag");

        const ends =
            text.includes("safety car ending") ||
            text.includes("virtual safety car ending") ||
            text.includes("vsc ending") ||
            text.includes("green flag") ||
            text.includes("safety car in");

        if (begins && !active) {
            active = true;
            start = lap;
        }

        if (ends && active) {
            for (let i = start; i <= lap; i++)
                laps.add(i);

            active = false;
            start = null;
        }
    }

    return laps;
}


/*
========================================
STATISTICHE
========================================
*/

export function getStats(laps) {
    if (!laps.length)
        return null;

    const times = laps.map(l => l.time);

    return {
        best: Math.min(...times),
        worst: Math.max(...times),
        average:
            times.reduce(
                (a, b) => a + b,
                0
            ) / times.length,
        median: median(times),
        bestLap:
            laps.find(
                l => l.time === Math.min(...times)
            ).lap
    };
}


function median(values) {
    const sorted = [...values].sort(
        (a, b) => a - b
    );

    const middle =
        Math.floor(sorted.length / 2);

    return sorted.length % 2
        ? sorted[middle]
        : (sorted[middle - 1] +
            sorted[middle]) / 2;
}

export function getFinishOrder(
    positions,
    drivers
) {
    const finalPositions = new Map();

    for (const position of positions) {
        const number =
            position.driver_number;

        const value =
            Number(position.position);

        if (
            !Number.isFinite(value)
        ) {
            continue;
        }

        finalPositions.set(
            number,
            value
        );
    }

    return [...drivers]
        .sort((a, b) => {

            const posA =
                finalPositions.get(
                    a.driver_number
                ) ?? 999;

            const posB =
                finalPositions.get(
                    b.driver_number
                ) ?? 999;

            return posA - posB;
        });
}


export function getDegradation(laps) {
    if (laps.length < 3) {
        return null;
    }

    const n = laps.length;

    const meanLap =
        laps.reduce((sum, l) => sum + l.lap, 0) / n;

    const meanTime =
        laps.reduce((sum, l) => sum + l.time, 0) / n;

    let numerator = 0;
    let denominator = 0;

    for (const lap of laps) {
        numerator +=
            (lap.lap - meanLap) *
            (lap.time - meanTime);

        denominator +=
            (lap.lap - meanLap) ** 2;
    }

    if (denominator === 0) {
        return null;
    }

    return numerator / denominator;
}