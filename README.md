# F1 Tyre Strategy Explorer

Interactive data visualization for exploring Formula 1 race tyre strategies using data from the [OpenF1 API](https://openf1.org/).

The application allows users to explore tyre stints during a race, inspect lap-time data, and compare stint statistics to better understand how teams manage their tyres throughout a Grand Prix.

## Features

- **Race selection:** explore races by season and meeting.
- **Tyre strategy timeline:** visualize drivers' stints and the compounds used during a race.
- **Stint details:** select a stint to inspect its lap-by-lap data.
- **Stint comparison:** compare stints using statistics such as average lap time and tyre degradation.
- **Driver and compound filtering:** narrow the comparison to specific drivers or tyre compounds.
- **Interactive visualizations:** explore the data through interactive charts.

## Technologies

- **JavaScript** — application logic and data processing.
- **D3.js** — interactive data visualizations.
- **OpenF1 API** — Formula 1 timing and race data.
- **HTML and CSS** — application structure and styling.

## Project Structure

```text
.
├── index.html
├── app.js
├── api.js
├── data.js
├── charts.js
├── circuit-data.js
└── README.md
```

- `app.js`: coordinates the application, loads race data, and connects the interface to the visualizations.
- `api.js`: handles requests to the OpenF1 API.
- `data.js`: prepares race data and calculates stint statistics, lap data, and tyre degradation.
- `charts.js`: implements the visualizations and stint comparison interface.
- `circuit-data.js`: contains circuit characteristics and their corresponding labels.
- `index.html`: defines the application page.

## Getting Started

### Prerequisites

- A modern web browser.
- A local development server capable of serving JavaScript ES modules.

### Run Locally

1. Clone or download the repository.
2. Open the project directory in a terminal.
3. Start a local web server. For example, using Python:

   ```bash
   python -m http.server 8000
   ```

4. Open the following address in your browser:

   `http://localhost:8000`

If the project uses a different entry point or requires additional dependencies, adjust these instructions accordingly.

## Data Source

Race data is retrieved from the [OpenF1 API](https://openf1.org/). Data processing transforms the API responses into a format suitable for displaying tyre stints, lap times, and comparative statistics.

Data availability and completeness may vary depending on the session and the information provided by the API.

## Purpose

The goal of the project is to make Formula 1 tyre strategies easier to explore and compare through interactive visualizations, helping users investigate stint length, lap-time consistency, and tyre performance over the course of a race.