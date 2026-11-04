# F1 Tyre Strategy Explorer

Interactive data visualization for exploring Formula 1 race tyre strategies using data from the [OpenF1 API](https://openf1.org/).

The application allows users to explore tyre stints during a race, inspect lap-time data, and compare stint statistics to better understand how teams manage their tyres throughout a Grand Prix.

## Features

- **Race selection:** Explore races by season and Grand Prix.
- **Online and offline modes:** Retrieve race data directly from OpenF1 or load previously downloaded race data from a local archive.
- **Offline data management:** Download race data for individual Grand Prix and build a local archive.
- **Tyre strategy timeline:** Visualize drivers' stints and the compounds used during a race.
- **Stint details:** Select a stint to inspect its lap-by-lap data.
- **Stint comparison:** Compare stints using statistics such as average lap time and tyre degradation.
- **Driver and compound filtering:** Narrow the comparison to specific drivers or tyre compounds.
- **Interactive visualizations:** Explore race data through interactive charts.
- **Race events:** Visualize Safety Car, Virtual Safety Car, and Red Flag events.

## Technologies

- **JavaScript** — Application logic and data processing.
- **D3.js** — Interactive data visualizations.
- **OpenF1 API** — Formula 1 timing and race data.
- **HTML and CSS** — Application structure and styling.
- **Python** — Offline race data downloading and archive management.

## Project Structure

```text
.
├── index.html
├── style.css
├── js/
│   ├── app.js
│   ├── api.js
│   ├── data.js
│   ├── charts.js
│   └── circuit-data.js
├── scripts/
│   └── download_offline_data.py
├── data/
│   └── offline/
│       ├── index.json
│       └── YEAR/
│           ├── meetings.json
│           └── MEETING_KEY/
│               ├── manifest.json
│               ├── sessions.json
│               └── race/
│                   ├── drivers.json
│                   ├── stints.json
│                   ├── laps.json
│                   ├── positions.json
│                   ├── race-control.json
│                   ├── weather.json
│                   └── results.json
└── README.md
```

- `js/app.js`: Coordinates the application, loads race data, and connects the interface to the visualizations.
- `js/api.js`: Handles online API requests and offline data retrieval.
- `js/data.js`: Prepares race data and calculates stint statistics, lap data, and tyre degradation.
- `js/charts.js`: Implements the visualizations and stint comparison interface.
- `js/circuit-data.js`: Contains circuit characteristics and their corresponding labels.
- `scripts/download_offline_data.py`: Downloads race data and manages the offline archive.
- `data/offline/`: Stores downloaded race data and the offline archive index.

## Getting Started

### Prerequisites

- Python 3.
- A modern web browser.
- A local development server capable of serving JavaScript ES modules.
- Internet connection for online mode and downloading offline data.

### Run Locally

1. Clone or download the repository.
2. Open the project directory in a terminal.
3. Start a local web server:

   ```bash
   python -m http.server 8000
   ```

4. Open the following address in your browser:

   [http://localhost:8000](http://localhost:8000)

The application starts in **ONLINE** mode by default. The data source can be changed using the toggle in the interface.

## Online and Offline Data

### Online Mode

In online mode, race data is retrieved directly from the OpenF1 API.

Available races depend on the data provided by the API and the selected season.

### Offline Mode

Offline mode allows users to explore previously downloaded races without making additional requests to the OpenF1 API.

Downloaded data is stored locally in the `data/offline/` directory.

The archive contains:
- `meetings.json`: List of Grand Prix meetings available for a given season.
- `manifest.json`: Information about the downloaded race datasets.
- `sessions.json`: Session information for the selected meeting.
- `race/`: Race datasets, including drivers, stints, laps, positions, race control, weather, and results.
- `index.json`: Catalog of downloaded Grand Prix available in offline mode.

### Downloading Race Data

Run the following commands from the project root directory.

**1. Download the list of meetings for a season:**

```bash
python scripts/download_offline_data.py YEAR
```

Example:

```bash
python scripts/download_offline_data.py 2025
```

This downloads the meeting list for the selected season.

**2. Download a specific Grand Prix:**

```bash
python scripts/download_offline_data.py YEAR MEETING_KEY
```

Example:

```bash
python scripts/download_offline_data.py 2025 1266
```

This downloads the available race datasets for the selected meeting and adds the Grand Prix to the offline archive index.

**3. Rebuild the offline index:**

```bash
python scripts/download_offline_data.py --rebuild-index
```

This rebuilds `data/offline/index.json` using the manifests of the downloaded races. It is useful when recovering or updating the archive index without downloading the race data again.

**Note:** Downloading a season's meeting list does not download the individual race datasets. To make a Grand Prix available in offline mode, its race data must also be downloaded.

## Data Source

Race data is retrieved from the [OpenF1 API](https://openf1.org/).

The application processes API responses into a format suitable for displaying tyre stints, lap times, race events, and comparative statistics.

Data availability and completeness may vary depending on the session and the information provided by the API.

## Purpose

The goal of the project is to make Formula 1 tyre strategies easier to explore and compare through interactive visualizations, helping users investigate stint length, lap-time consistency, tyre degradation, and race events throughout a Grand Prix.