// Grafici D3; qui i colori delle mescole
const compoundColors = {
    SOFT: "#e10600",
    MEDIUM: "#ffd600",
    HARD: "#f5f5f5",
    INTERMEDIATE: "#39b54a",
    WET: "#0067b1",
    UNKNOWN: "#b34dff"
};


//TIMELINE
export function drawTimeline(
    container,
    data,
    onStintClick,
    raceControl = []
) {
    container.innerHTML = "";

    const rows = data.rows;
    const stints = data.stints;

    if (!stints.length || !rows.length) {
        container.textContent = "No stint data available.";
        return;
    }

    const maxLap = d3.max(stints, d => d.end);

    const margin = {
        top: 20,
        right: 30,
        bottom: 45,
        left: 55
    };

    const rowHeight = 32;
    const plotHeight = rows.length * rowHeight;

    const width = Math.max(container.clientWidth, 900);
    const height = margin.top + margin.bottom + plotHeight;

    const svg = d3.select(container)
        .append("svg")
        .attr("width", width)
        .attr("height", height);

    // Una casella orizzontale per ogni giro: il dominio arriva
    // a maxLap + 1 per includere correttamente la fine dell'ultimo stint
    const x = d3.scaleLinear()
        .domain([1, maxLap + 1])
        .range([margin.left, width - margin.right]);

    const y = d3.scaleBand()
        .domain(rows.map(d => d.acronym))
        .range([margin.top, margin.top + plotHeight])
        .padding(0.25);

const ticks = d3.range(10, maxLap + 1, 10);

    // Griglia verticale
    svg.append("g")
        .selectAll("line")
        .data(ticks)
        .join("line")
        .attr("class", "grid-line")
        .attr("x1", d => x(d))
        .attr("x2", d => x(d))
        .attr("y1", margin.top)
        .attr("y2", margin.top + plotHeight);



    const events = getRaceEventOverlays(
        raceControl,
        1,
        maxLap
    );

    const neutralizations = events
        .filter(d => d.type === "neutralization");

    const mergedNeutralizations = [];

    for (const label of ["SAFETY CAR", "VSC"]) {
        const intervals = neutralizations
            .filter(d => d.label === label)
            .sort((a, b) => a.start - b.start);

        const merged = [];

        for (const event of intervals) {
            const previous = merged[merged.length - 1];

            if (previous && event.start <= previous.end + 1) {
                previous.end = Math.max(previous.end, event.end);
            } else {
                merged.push({ ...event });
            }
        }

        mergedNeutralizations.push(...merged);
    }

    mergedNeutralizations.sort((a, b) => a.start - b.start);

    const eventLayer = svg.append("g")
        .attr("class", "race-event-layer");

    const plotTop = margin.top;
    const plotBottom = margin.top + plotHeight;

    // Safety Car e Virtual Safety Car
    const neutralizationGroups = eventLayer
        .selectAll(".timeline-neutralization")
        .data(mergedNeutralizations)
        .join("g")
        .attr("class", "timeline-neutralization");

    neutralizationGroups.append("rect")
        .attr("x", d => x(d.start))
        .attr("y", plotTop)
        .attr("width", d => x(d.end + 1) - x(d.start))
        .attr("height", plotHeight)
        .attr("fill", d =>
            d.label === "VSC" ? "#36a2eb" : "#e0a32e"
        )
        .attr("opacity", 0.18)
        .style("pointer-events", "none");

    neutralizationGroups.append("title")
        .text(d =>
            `${d.label === "VSC" ? "Virtual Safety Car" : "Safety Car"} — ` +
            (d.start === d.end
                ? `lap ${d.start}`
                : `laps ${d.start}–${d.end}`)
        );

    // Red Flag: linea verticale sul giro interessato
    const redFlags = eventLayer
        .selectAll(".timeline-red-flag")
        .data(events.filter(d => d.type === "red-flag"))
        .join("g")
        .attr("class", "timeline-red-flag");

    redFlags.append("line")
        .attr("x1", d => x(d.lap + 0.5))
        .attr("x2", d => x(d.lap + 0.5))
        .attr("y1", plotTop)
        .attr("y2", plotBottom)
        .attr("stroke", "#ff3030")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,4")
        .style("pointer-events", "none");

    redFlags.append("title")
        .text(d => `RED FLAG — lap ${d.lap}`);


    // Nomi dei piloti
    svg.append("g")
        .selectAll("text")
        .data(rows)
        .join("text")
        .attr("class", "driver-label")
        .attr("x", margin.left - 10)
        .attr("y", d => y(d.acronym) + y.bandwidth() / 2)
        .attr("text-anchor", "end")
        .attr("dominant-baseline", "middle")
        .style("fill", d => {
            const colour = String(d.teamColour ?? "").replace("#", "");
            return colour ? `#${colour}` : "white";
        })
        .text(d => d.acronym);

    // Barre degli stint
    const stintBars = svg.append("g")
        .selectAll("rect")
        .data(stints)
        .join("rect")
        .attr("class", "stint")
        .attr("x", d => x(d.start))
        .attr("y", d => y(d.acronym))
        .attr("width", d => x(d.end + 1) - x(d.start))
        .attr("height", y.bandwidth())
        .attr("fill", d => {
            const compound = String(d.compound ?? "")
                .trim()
                .toUpperCase();

            return compoundColors[compound] ?? compoundColors.UNKNOWN;
        })
        .on("mouseenter", function () {
            d3.select(this).attr("opacity", 0.75);
        })
        .on("mouseleave", function () {
            d3.select(this).attr("opacity", 1);
        })
        .on("click", (event, d) => onStintClick(d));


    // Dettagli dello stint al passaggio del mouse
    stintBars.append("title")
        .text(d => {
            const compound = String(d.compound ?? "")
                .trim()
                .toUpperCase();

            const label = compoundColors[compound]
                ? compound
                : "UNKNOWN";

            const duration = d.end - d.start + 1;

            return `${d.acronym} | ${label} | Giri ${d.start}-${d.end} (${duration})`;
        });

    // Numero dello stint
    svg.append("g")
        .selectAll("text")
        .data(stints.filter(d => x(d.end + 1) - x(d.start) > 35))
        .join("text")
        .attr("class", "stint-label")
        .attr("x", d => (x(d.start) + x(d.end + 1)) / 2)
        .attr("y", d => y(d.acronym) + y.bandwidth() / 2)
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "middle")
        .style("pointer-events", "none")
        .text(d => `S${d.stint_number}`);

    // Asse dei giri
   const axis = d3.axisBottom(x)
    .tickValues(ticks)
    .tickFormat(d => d);

    svg.append("g")
        .attr("class", "chart-axis")
        .attr("transform", `translate(0,${margin.top + plotHeight})`)
        .call(axis);


    // Legenda delle mescole
    drawCompoundLegend(container);

    container.insertAdjacentHTML("beforeend", `
    <div class="race-event-legend">
        <span><i class="event-key safety-car"></i> Safety Car</span>
        <span><i class="event-key vsc"></i> Virtual Safety Car</span>
        <span><i class="event-key red-flag"></i> Red flag</span>
    </div>
`);
}

// Legenda delle mescole
function drawCompoundLegend(container) {

    const compounds = [
        "SOFT",
        "MEDIUM",
        "HARD",
        "INTERMEDIATE",
        "WET",
        "UNKNOWN"
    ];

    const legend =
        d3.select(container)
            .append("div")
            .attr(
                "class",
                "compound-legend"
            );

    const items =
        legend.selectAll(".legend-item")
            .data(compounds)
            .join("div")
            .attr(
                "class",
                "legend-item"
            );

    items.append("span")
        .attr(
            "class",
            "legend-color"
        )
        .style(
            "background",
            d => compoundColors[d]
        );

    items.append("span")
        .text(d => d);
}


// DETTAGLI STINT
export function showStintDetails(
    container,
    stint,
    laps,
    stats,
    degradation,
    raceControl = []
) {

    const compound = String(stint.compound ?? "UNKNOWN").toUpperCase();

    container.innerHTML = `
        <h2>Stint details</h2>

        <div class="stint-header">
            <strong style="color: #${stint.teamColour ?? "ffffff"}">
                ${stint.acronym}
            </strong>

            <strong style="color: ${compoundColors[compound] ?? compoundColors.UNKNOWN}">
                ${compound}
            </strong>

            <span>
                Laps ${stint.start}-${stint.end}
                (${stint.end - stint.start + 1} laps)
            </span>
        </div>

        ${
            stats
                ? `
                    <div class="stint-summary">
                        ${stat("Best lap", formatTime(stats.best))}
                        ${stat("Average", formatTime(stats.average))}
                        ${stat(
                            "Degradation",
                            Number.isFinite(degradation)
                                ? `${degradation > 0 ? "+" : ""}${degradation.toFixed(3)} s/lap`
                                : "Not enough laps"
                        )}
                        ${stat("Median", formatTime(stats.median))}
                        ${stat("Worst lap", formatTime(stats.worst))}
                        ${stat("Best lap number", stats.bestLap)}
                    </div>
                `
                : "<p>No valid lap times.</p>"
        }

        <div id="lap-time-chart"></div>

        <div class="race-event-legend">
            <span><i class="event-key safety-car"></i> Safety Car</span>
            <span><i class="event-key vsc"></i> Virtual Safety Car</span>
            <span><i class="event-key red-flag"></i> Red flag</span>
        </div>
    `;

    const chartContainer = container.querySelector("#lap-time-chart");

    if (laps?.length && chartContainer) {
        drawLapChart(
            chartContainer,
            laps,
            stats?.bestLap,
            degradation,
            raceControl,
            stint
        );

    }
}


// HTML di una singola statistica
function stat(label, value) {
    return `
        <div class="stat">
            <span class="stat-label">
                ${label}
            </span>

            <span class="stat-value">
                ${value}
            </span>
        </div>
    `;
}


// LAP TIME CHART
// Tempi sul giro, eventi di gara e degrado
function drawLapChart(
    container,
    laps,
    bestLap,
    degradation,
    raceControl = [],
    stint
) {
    const margin = {
        top: 20,
        right: 30,
        bottom: 50,
        left: 65
    };

    const width = Math.max(container.clientWidth || 900, 700);
    const height = 350;

    const svg = d3.select(container)
        .append("svg")
        .attr("width", width)
        .attr("height", height);

    const firstLap = stint?.start ?? d3.min(laps, d => d.lap);
    const lastLap = stint?.end ?? d3.max(laps, d => d.lap);

    const x = d3.scaleLinear()
        .domain([firstLap - 0.5, lastLap + 0.5])
        .range([margin.left, width - margin.right]);

    const min = d3.min(laps, d => d.time);
    const max = d3.max(laps, d => d.time);
    const padding = (max - min || 1) * 0.15;

    const tickStep = 0.2;
    let step = tickStep;

    while (
        Math.floor((max + padding) / step) -
        Math.ceil((min - padding) / step) + 1 > 10
    ) {
        step += tickStep;
    }

    const yMin = Math.floor((min - padding) / step) * step;
    const yMax = Math.ceil((max + padding) / step) * step;

    const yTicks = d3.range(
        yMin,
        yMax + step * 0.001,
        step
    );

    const y = d3.scaleLinear()
        .domain([yMin, yMax])
        .range([height - margin.bottom, margin.top]);

    // Asse Y
    svg.append("g")
        .attr("class", "chart-axis")
        .attr("transform", `translate(${margin.left},0)`)
        .call(
            d3.axisLeft(y)
                .tickValues(yTicks)
                .tickFormat(formatTime)
                .tickSizeOuter(0)
        );

    // Eventi di gara: bande e segnali
    const events = getRaceEventOverlays(
        raceControl,
        firstLap,
        lastLap
    );

    const plotTop = margin.top;
    const plotBottom = height - margin.bottom;
    const plotHeight = plotBottom - plotTop;

    const eventLayer = svg.append("g")
        .attr("class", "race-event-layer");

    // Safety Car e Virtual Safety Car
    const neutralizations = events
        .filter(d => d.type === "neutralization")
        .sort((a, b) => a.start - b.start);

    const mergedNeutralizations = [];

    for (const label of ["SAFETY CAR", "VSC"]) {
        const intervals = neutralizations
            .filter(d => d.label === label)
            .sort((a, b) => a.start - b.start);

        const merged = [];

        for (const event of intervals) {
            const previous = merged[merged.length - 1];

            if (previous && event.start <= previous.end + 1) {
                previous.end = Math.max(previous.end, event.end);
            } else {
                merged.push({ ...event });
            }
        }

        mergedNeutralizations.push(...merged);
    }

    mergedNeutralizations.sort((a, b) => a.start - b.start);

    const neutralizationGroups = eventLayer
        .selectAll(".neutralization")
        .data(mergedNeutralizations)
        .join("g")
        .attr("class", "neutralization");

    neutralizationGroups.append("rect")
        .attr("x", d => Math.max(
            margin.left,
            x(d.start - 0.5)
        ))
        .attr("y", plotTop)
        .attr("width", d => Math.max(
            0,
            Math.min(width - margin.right, x(d.end + 0.5)) -
            Math.max(margin.left, x(d.start - 0.5))
        ))
        .attr("height", plotHeight)
        .attr("fill", d =>
            d.label === "VSC" ? "#36a2eb" : "#e0a32e"
        )
        .attr("opacity", 0.22);

    neutralizationGroups.append("title")
        .text(d =>
            `${d.label === "VSC" ? "Virtual Safety Car" : "Safety Car"} — ` +
            (d.start === d.end
                ? `lap ${d.start}`
                : `laps ${d.start}–${d.end}`)
        );

    // Sigla visibile sulla fascia
    neutralizationGroups.append("text")
        .attr("x", d => (x(d.start - 0.5) + x(d.end + 0.5)) / 2)
        .attr("y", plotTop + 14)
        .attr("text-anchor", "middle")
        .attr("font-size", 11)
        .attr("font-weight", "bold")
        .attr("fill", d =>
            d.label === "VSC" ? "#1673a5" : "#946200"
        )
        .text(d => d.label === "VSC" ? "VSC" : "SC")
        .each(function (d) {
            const node = d3.select(this);
            const availableWidth = x(d.end + 0.5) - x(d.start - 0.5);

            if (availableWidth < 25) {
                node.remove();
            }
        });

    // Red Flag: linea verticale e relativa etichetta
    const redFlags = eventLayer
        .selectAll(".red-flag")
        .data(events.filter(d => d.type === "red-flag"))
        .join("g")
        .attr("class", "red-flag");

    redFlags.append("line")
        .attr("x1", d => x(d.lap))
        .attr("x2", d => x(d.lap))
        .attr("y1", plotTop)
        .attr("y2", plotBottom)
        .attr("stroke", "#ff3030")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,4");

    redFlags.append("text")
        .attr("x", d => x(d.lap) + 4)
        .attr("y", plotTop + 14)
        .attr("fill", "#ff3030")
        .attr("font-size", 11)
        .attr("font-weight", "bold")
        .text("RED FLAG");

    redFlags.append("title")
        .text(d => `RED FLAG — lap ${d.lap}`);

    // Linea dei tempi
    const line = d3.line()
        .x(d => x(d.lap))
        .y(d => y(d.time));

    svg.append("path")
        .datum(laps)
        .attr("class", "lap-line")
        .attr("d", line);

    // Linea di tendenza del degrado
    if (Number.isFinite(degradation)) {
        const meanLap = d3.mean(laps, d => d.lap);
        const meanTime = d3.mean(laps, d => d.time);

        const trendData = [
            {
                lap: d3.min(laps, d => d.lap),
                time: meanTime + degradation * (d3.min(laps, d => d.lap) - meanLap)
            },
            {
                lap: d3.max(laps, d => d.lap),
                time: meanTime + degradation * (d3.max(laps, d => d.lap) - meanLap)
            }
        ];

        svg.append("path")
            .datum(trendData)
            .attr("class", "lap-trend-line")
            .attr("d", d3.line()
                .x(d => x(d.lap))
                .y(d => y(d.time))
            )
            .attr("fill", "none")
            .attr("stroke", "#ff9800")
            .attr("stroke-width", 2.5)
            .attr("stroke-dasharray", "6,4");
    }

    // Punti dei giri, tooltip e interazione
    svg.selectAll(".lap-point")
        .data(laps)
        .join("circle")
        .attr("class", d =>
            d.lap === bestLap ? "lap-point best" : "lap-point"
        )
        .attr("cx", d => x(d.lap))
        .attr("cy", d => y(d.time))
        .attr("r", d => d.lap === bestLap ? 6 : 4)
        .attr("tabindex", 0)
        .attr("role", "button")
        .attr("aria-label", d =>
            `Lap ${d.lap} — ${formatTime(d.time)}`
        )
        .style("cursor", "pointer")
        .on("click", (event, d) => {
            showLapPopup(d, stint);
        })
        .on("keydown", (event, d) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                showLapPopup(d, stint);
            }
        })
        .append("title")
        .text(d => {
            const related = events.filter(event =>
                event.type === "red-flag"
                    ? event.lap === d.lap
                    : d.lap >= event.start && d.lap <= event.end
            );

            const labels = [...new Set(related.map(event => event.label))];

            return `Lap ${d.lap} — ${formatTime(d.time)}${labels.length ? ` | ${labels.join(", ")}` : ""}`;
        });

    // Asse X: un tick ogni giro negli stint corti,
    // un tick ogni 5 giri negli stint lunghi
    const lapRange = lastLap - firstLap + 1;
    const xStep = lapRange > 30 ? 5 : 1;

    const xTicks = d3.range(firstLap, lastLap + 1, xStep);

    if (xTicks[xTicks.length - 1] !== lastLap) {
        xTicks.push(lastLap);
    }

    const xAxis = svg.append("g")
        .attr("class", "chart-axis x-axis")
        .attr("transform", `translate(0,${plotBottom})`)
        .call(
            d3.axisBottom(x)
                .tickValues(xTicks)
                .tickFormat(d3.format("d"))
                .tickSizeOuter(0)
        );

    xAxis.selectAll("text")
        .attr("fill", "#aaa")
        .style("font-size", "12px");

    xAxis.selectAll("line, path")
        .attr("stroke", "#444");
}

// Popup con i dati del singolo giro
function showLapPopup(lapData, stint) {
    // Chiude eventuali popup già aperti
    document.querySelector("#lap-popup-overlay")?.remove();

    const lap = lapData.raw ?? {};

    const overlay = document.createElement("div");
    overlay.id = "lap-popup-overlay";
    overlay.className = "lap-popup-overlay";

    const popup = document.createElement("div");
    popup.className = "lap-popup";

    const closeButton = document.createElement("button");
    closeButton.className = "lap-popup-close";
    closeButton.textContent = "×";
    closeButton.setAttribute("aria-label", "Close");

    const title = document.createElement("h2");
    title.textContent = `Lap ${lapData.lap}`;

    const subtitle = document.createElement("p");
subtitle.className = "lap-popup-subtitle";

const driver = document.createElement("strong");
driver.textContent = stint.acronym;
driver.style.color = `#${stint.teamColour ?? "ffffff"}`;

const compound = String(stint.compound ?? "UNKNOWN").toUpperCase();

const tyre = document.createElement("strong");
tyre.textContent = compound;
tyre.style.color = compoundColors[compound] ?? compoundColors.UNKNOWN;

driver.style.fontSize = "13px";
tyre.style.fontSize = "13px";

subtitle.append(
    driver,
    document.createTextNode(" · "),
    tyre
);

    const content = document.createElement("div");
    content.className = "lap-popup-content";

    function addInfo(label, value) {
        if (value === null || value === undefined || value === "") {
            return;
        }

        const item = document.createElement("div");
        item.className = "lap-popup-item";

        const name = document.createElement("span");
        name.textContent = label;

        const result = document.createElement("strong");
        result.textContent = value;

        item.append(name, result);
        content.appendChild(item);
    }

   function formatSector(value) {
    return value == null || value === "" || !Number.isFinite(Number(value))
        ? null
        : `${Number(value).toFixed(3)} s`;
}

function formatSpeed(value) {
    return value == null || value === "" || Number(value) <= 0 ||
        !Number.isFinite(Number(value))
        ? null
        : `${Number(value)} km/h`;
}

    // Tempo sul giro
    addInfo("Lap time", formatTime(lapData.time));

    // Settori
    addInfo("Sector 1", formatSector(lap.duration_sector_1));
    addInfo("Sector 2", formatSector(lap.duration_sector_2));
    addInfo("Sector 3", formatSector(lap.duration_sector_3));

    // Velocità
    addInfo("Speed trap", formatSpeed(lap.st_speed));
    addInfo("Intermediate 1", formatSpeed(lap.i1_speed));
    addInfo("Intermediate 2", formatSpeed(lap.i2_speed));

    // Informazioni sullo stint
    addInfo(
        "Stint",
        stint.stint_number != null
            ? String(stint.stint_number)
            : null
    );

    addInfo(
        "Lap within stint",
        `${lapData.lap - stint.start + 1} / ${stint.end - stint.start + 1}`
    );

    addInfo(
        "Tyre age at stint start",
        stint.tyre_age_at_start != null
            ? `${stint.tyre_age_at_start} laps`
            : null
    );

    addInfo(
        "Pit-out lap",
        lap.is_pit_out_lap === true ? "Yes" :
            lap.is_pit_out_lap === false ? "No" : null
    );

    // Composizione popup
    popup.append(
        closeButton,
        title,
        subtitle,
        content
    );

    overlay.appendChild(popup);
    document.body.appendChild(overlay);

    // Chiusura
    function closePopup() {
        overlay.remove();
        document.removeEventListener("keydown", handleKeydown);
    }

    function handleKeydown(event) {
        if (event.key === "Escape") {
            closePopup();
        }
    }

    closeButton.addEventListener("click", closePopup);

    overlay.addEventListener("click", event => {
        if (event.target === overlay) {
            closePopup();
        }
    });

    document.addEventListener("keydown", handleKeydown);
}

// Ricava SC, VSC e bandiere rosse dai messaggi della direzione gara
function getRaceEventOverlays(events = [], firstLap, lastLap) {
    const sorted = events
        .map((event, index) => ({
            ...event,
            lap: Number(event.lap_number),
            index,
            text: `${event.category ?? ""} ${event.message ?? ""} ${event.flag ?? ""}`
                .toLowerCase()
        }))
        .filter(event => Number.isFinite(event.lap))
        .sort((a, b) => a.lap - b.lap || a.index - b.index);

    const result = [];
    let active = null;

    for (const event of sorted) {
        const text = event.text;

        // Bandiera rossa: interrompe la neutralizzazione in corso
        const isSessionEnd =
            text.includes("session finished") ||
            text.includes("session ended") ||
            text.includes("chequered flag") ||
            text.includes("checkered flag") ||
            text.includes("race finished") ||
            text.includes("race ended");

        if (
            (text.includes("red flag") || text.includes("red_flag")) &&
            !isSessionEnd
        ) {
            if (event.lap >= firstLap && event.lap <= lastLap) {
                result.push({
                    type: "red-flag",
                    lap: event.lap,
                    label: "RED FLAG"
                });
            }

            if (active) {
                addNeutralization(active, event.lap);
                active = null;
            }

            continue;
        }

        const isVsc =
            text.includes("virtual safety car") ||
            /\bvsc\b/.test(text);

        const isSc =
            /\bsafety car\b/.test(text) && !isVsc;

        const type = isVsc ? "VSC" : isSc ? "SAFETY CAR" : null;

        if (!type) continue;

        const begins =
            text.includes("deployed") ||
            text.includes("started");

        const ends =
            text.includes("ending") ||
            text.includes("ended") ||
            text.includes("in this lap") ||
            text.includes("vsc clear") ||
            text.includes("clear");

        if (begins) {
            // Se cambia il regime, chiudi il precedente prima del giro in cui inizia quello nuovo
            if (active) {
                const endLap = active.label === type
                    ? event.lap
                    : event.lap - 1;

                addNeutralization(active, endLap);
            }

            active = {
                start: event.lap,
                label: type
            };
        } else if (ends && active && active.label === type) {
            addNeutralization(active, event.lap);
            active = null;
        }
    }

    if (active) {
        addNeutralization(active, lastLap);
    }

    function addNeutralization(event, endLap) {
        const start = Math.max(firstLap, event.start);
        const end = Math.min(lastLap, endLap);

        if (start <= end) {
            result.push({
                type: "neutralization",
                start,
                end,
                label: event.label
            });
        }
    }

    return result;
}


// Formatta i secondi in un tempo leggibile
function formatTime(seconds) {
    if (!Number.isFinite(seconds))
        return "-";

    const min =
        Math.floor(seconds / 60);

    const sec =
        (seconds - min * 60)
            .toFixed(3)
            .padStart(6, "0");

    return `${min}:${sec}`;
}


// STINT COMPARISON TABLE
// Tabella filtrabile e ordinabile degli stint
export function drawStintComparison(
    container,
    stintRows,
    onStintClick
) {
    container.innerHTML = "";

    if (!stintRows.length) {
        container.textContent = "No stint data available.";
        container.className = "comparison-empty";
        return;
    }

    const columns = [
        { key: "driver", label: "Driver" },
        { key: "compound", label: "Compound" },
        { key: "start", label: "Start lap" },
        { key: "end", label: "End lap" },
        { key: "duration", label: "Laps" },
        { key: "average", label: "Average lap" },
        { key: "degradation", label: "Degradation (s/lap)" }
    ];

    const originalRows = [...stintRows];

    let sortKey = null;
    let sortDirection = 1;
    let clickCount = 0;

    const root = d3.select(container);

    // FILTRI
    const filters = root.append("div")
        .attr("class", "comparison-filters");

    const driverFilter = filters.append("label")
        .attr("class", "comparison-filter")
        .text("Driver ");

    const driverSelect = driverFilter.append("select")
        .attr("aria-label", "Filter by driver");

    driverSelect.append("option")
        .attr("value", "")
        .text("All drivers");

    [...new Set(stintRows.map(d => d.driver))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
        .forEach(driver => {
            driverSelect.append("option")
                .attr("value", driver)
                .text(driver);
        });

    const compoundFilter = filters.append("label")
        .attr("class", "comparison-filter")
        .text("Compound ");

    const compoundSelect = compoundFilter.append("select")
        .attr("aria-label", "Filter by compound");

    compoundSelect.append("option")
        .attr("value", "")
        .text("All compounds");

    const compounds = [
        "SOFT",
        "MEDIUM",
        "HARD",
        "INTERMEDIATE",
        "WET",
        "UNKNOWN"
    ];

    compounds
        .filter(compound =>
            stintRows.some(d => d.compound === compound)
        )
        .forEach(compound => {
            compoundSelect.append("option")
                .attr("value", compound)
                .text(
                    compound.charAt(0) +
                    compound.slice(1).toLowerCase()
                );
        });

    const resultCount = filters.append("span")
        .attr("class", "comparison-count");

    // TABELLA
    const table = root.append("table")
        .attr("class", "comparison-table");

    const thead = table.append("thead");
    const tbody = table.append("tbody");

    const headers = thead.append("tr")
        .selectAll("th")
        .data(columns)
        .join("th");

    headers.append("button")
        .attr("type", "button")
        .text(d => d.label)
        .on("click", (event, column) => {
            if (sortKey !== column.key) {
                sortKey = column.key;
                sortDirection = 1;
                clickCount = 1;
            } else {
                clickCount++;

                if (clickCount === 2) {
                    // Secondo clic: decrescente
                    sortDirection = -1;
                } else {
                    // Terzo clic: ordine originale
                    sortKey = null;
                    sortDirection = 1;
                    clickCount = 0;
                }
            }

            renderRows();
        });

    function formatDegradation(value) {
        if (!Number.isFinite(value)) return "—";

        return `${value > 0 ? "+" : ""}${value.toFixed(3)}`;
    }

    function renderRows() {
        const selectedDriver = driverSelect.property("value");
        const selectedCompound = compoundSelect.property("value");

        // Applica entrambi i filtri
        let filtered = originalRows.filter(row => {
            const matchesDriver =
                !selectedDriver ||
                row.driver === selectedDriver;

            const matchesCompound =
                !selectedCompound ||
                row.compound === selectedCompound;

            return matchesDriver && matchesCompound;
        });

        // Ordina soltanto le righe filtrate
        let displayedRows = [...filtered];

        if (sortKey !== null) {
            displayedRows.sort((a, b) => {
                const aValue = a[sortKey];
                const bValue = b[sortKey];

                const aMissing =
                    aValue == null ||
                    (typeof aValue === "number" &&
                        !Number.isFinite(aValue));

                const bMissing =
                    bValue == null ||
                    (typeof bValue === "number" &&
                        !Number.isFinite(bValue));

                // I valori mancanti restano in fondo.
                if (aMissing && bMissing) return 0;
                if (aMissing) return 1;
                if (bMissing) return -1;

                const comparison =
                    typeof aValue === "string"
                        ? aValue.localeCompare(bValue)
                        : aValue - bValue;

                return comparison * sortDirection;
            });
        }

        // Aggiorna le frecce delle intestazioni
        headers.select("button")
            .text(column => {
                if (column.key !== sortKey) {
                    return column.label;
                }

                return column.label +
                    (sortDirection === 1 ? " ▲" : " ▼");
            });

        resultCount.text(
            `${displayedRows.length} of ${originalRows.length} stints`
        );

        // Aggiorna le righe della tabella
        const rows = tbody.selectAll("tr")
            .data(
                displayedRows,
                d => `${d.stint.driverNumber}-${d.stint.stint_number}`
            )
            .join(
                enter => enter.append("tr"),
                update => update,
                exit => exit.remove()
            )
            .on("click", (event, d) => onStintClick(d.stint));

        rows.each(function (row) {
            const values = [
                { value: row.driver },
                {
                    value: row.compound,
                    className: "compound-cell",
                    colour:
                        compoundColors[row.compound] ??
                        compoundColors.UNKNOWN
                },
                { value: row.start },
                { value: row.end },
                { value: row.duration },
                {
                    value: Number.isFinite(row.average)
                        ? formatTime(row.average)
                        : "—"
                },
                {
                    value: formatDegradation(row.degradation)
                }
            ];

            d3.select(this)
                .selectAll("td")
                .data(values)
                .join("td")
                .attr("class", d => d.className ?? null)
                .style("color", d => d.colour ?? null)
                .text(d => d.value);
        });
    }

    // Aggiorna la tabella quando cambia un filtro
    driverSelect.on("change", renderRows);
    compoundSelect.on("change", renderRows);

    renderRows();
}