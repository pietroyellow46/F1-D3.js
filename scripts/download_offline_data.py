
# Scarica i dati da OpenF1 per usare il sito offline
import json
import sys
import time
import urllib.request
import urllib.error

from pathlib import Path
from datetime import datetime, timezone

# python scripts/download_offline_data.py ANNO
# python scripts/download_offline_data.py ANNO MEETING_KEY
# python scripts/download_offline_data.py --rebuild-index

API = "https://api.openf1.org/v1"

ROOT = Path(__file__).resolve().parent.parent
OFFLINE_DIR = ROOT / "data" / "offline"
INDEX_FILE = OFFLINE_DIR / "index.json"

MIN_REQUEST_INTERVAL = 0.35
MAX_RETRIES = 4

last_request_at = 0


# API REQUEST

# Richiesta con pausa minima e tentativi ripetuti
def fetch_json(endpoint):
    global last_request_at

    url = API + endpoint

    for attempt in range(MAX_RETRIES + 1):

        elapsed = time.time() - last_request_at
        delay = max(0, MIN_REQUEST_INTERVAL - elapsed)

        if delay > 0:
            time.sleep(delay)

        last_request_at = time.time()

        try:
            request = urllib.request.Request(
                url,
                headers={"User-Agent": "F1-Tyre-Stint-Explorer"}
            )

            with urllib.request.urlopen(request, timeout=60) as response:
                return json.loads(response.read().decode("utf-8"))

        except urllib.error.HTTPError as error:

            if error.code == 429 and attempt < MAX_RETRIES:

                retry_after = error.headers.get("Retry-After")

                try:
                    delay = float(retry_after)
                except (TypeError, ValueError):
                    delay = 2 ** attempt

                print(f"Rate limit. Retry in {delay} seconds.")
                time.sleep(delay)
                continue

            raise
    
        except Exception:
            if attempt >= MAX_RETRIES:
                raise

            delay = 2 ** attempt

            print(f"Network error. Retry in {delay} seconds.")
            time.sleep(delay)


# FILE MANAGEMENT

# Lettura e scrittura dei file JSON
def write_json(file_path, data):

    file_path.parent.mkdir(parents=True, exist_ok=True)

    with open(file_path, "w", encoding="utf-8") as file:
        json.dump(
            data,
            file,
            indent=2,
            ensure_ascii=False
        )

    print(f"Saved: {file_path.relative_to(ROOT)}")


def read_json(file_path):

    with open(file_path, "r", encoding="utf-8") as file:
        return json.load(file)


def meeting_directory(year, meeting_key):
    return OFFLINE_DIR / str(year) / str(meeting_key)


# OFFLINE INDEX

def update_offline_index(meeting, year):

    OFFLINE_DIR.mkdir(parents=True, exist_ok=True)

    if INDEX_FILE.exists():
        index = read_json(INDEX_FILE)
    else:
        index = {
            "version": 1,
            "grand_prix": []
        }

    entries = index.setdefault("grand_prix", [])

    entry = {
        "year": int(year),
        "meeting_key": int(meeting["meeting_key"]),
        "meeting_name": meeting["meeting_name"],
        "meeting": meeting
    }

    # Evita duplicati quando si riscarica lo stesso GP.
    entries[:] = [
        item for item in entries
        if not (
            int(item["year"]) == int(year)
            and int(item["meeting_key"]) == int(meeting["meeting_key"])
        )
    ]

    entries.append(entry)

    entries.sort(
        key=lambda item: (
            int(item["year"]),
            str(item["meeting_name"])
        )
    )

    index["version"] = 1

    write_json(INDEX_FILE, index)

    print(
        f"Offline index updated: "
        f"{len(entries)} Grand Prix available."
    )


# Ricostruisce l'indice dalle cartelle esistenti
def rebuild_offline_index():

    print("\nRebuilding offline index...")

    entries = []

    if not OFFLINE_DIR.exists():
        raise FileNotFoundError("Offline data directory not found.")

    for manifest_path in OFFLINE_DIR.glob("*/*/manifest.json"):

        try:
            manifest = read_json(manifest_path)

            year = int(manifest["year"])
            meeting_key = int(manifest["meeting_key"])

            meetings_path = OFFLINE_DIR / str(year) / "meetings.json"

            if not meetings_path.exists():
                print(f"Skipped: missing {meetings_path}")
                continue

            meetings = read_json(meetings_path)

            meeting = next(
                (
                    item for item in meetings
                    if int(item["meeting_key"]) == meeting_key
                ),
                None
            )

            if meeting is None:
                print(f"Skipped: meeting {meeting_key} not found.")
                continue

            entries.append({
                "year": year,
                "meeting_key": meeting_key,
                "meeting_name": meeting["meeting_name"],
                "meeting": meeting
            })

        except Exception as error:
            print(f"Skipped {manifest_path}: {error}")

    entries.sort(
        key=lambda item: (
            int(item["year"]),
            str(item["meeting_name"])
        )
    )

    index = {
        "version": 1,
        "grand_prix": entries
    }

    write_json(INDEX_FILE, index)

    print("OFFLINE INDEX REBUILT")
    print(f"Available Grand Prix: {len(entries)}")
    print(f"Destination: {INDEX_FILE}")


# DOWNLOAD MEETINGS

def download_meetings(year):

    print(f"\nDownloading meetings for {year}...")

    meetings = fetch_json(f"/meetings?year={year}")

    write_json(
        OFFLINE_DIR / str(year) / "meetings.json",
        meetings
    )

    return meetings


# DOWNLOAD ONE GRAND PRIX

# Scarica un singolo GP e aggiorna l'indice
def download_grand_prix(year, meeting_key):

    print("F1 OFFLINE DATA DOWNLOADER")

    print(f"Season: {year}")
    print(f"Meeting key: {meeting_key}")

    meetings = download_meetings(year)

    # Necessario per i suggerimenti dei circuiti simili.
    download_meetings(year - 1)

    meeting = next(
        (
            item for item in meetings
            if int(item["meeting_key"]) == meeting_key
        ),
        None
    )

    if meeting is None:
        raise ValueError(
            f"Meeting {meeting_key} not found in season {year}."
        )

    print(f"\nSelected: {meeting['meeting_name']}")

    base_dir = meeting_directory(year, meeting_key)

    # 1. Session metadata.
    print("\nDownloading sessions...")

    sessions = fetch_json(
        f"/sessions?meeting_key={meeting_key}"
    )

    write_json(
        base_dir / "sessions.json",
        sessions
    )

    race = next(
        (
            session for session in sessions
            if session["session_name"] == "Race"
        ),
        None
    )

    if race is None:
        raise ValueError("Race session not found.")

    session_key = race["session_key"]

    print(f"Race session key: {session_key}")

    # Race datasets.
    datasets = {
        "drivers": f"/drivers?session_key={session_key}",
        "stints": f"/stints?session_key={session_key}",
        "laps": f"/laps?session_key={session_key}",
        "positions": f"/position?session_key={session_key}",
        "race-control": f"/race_control?session_key={session_key}",
        "weather": f"/weather?session_key={session_key}",
        "results": f"/session_result?session_key={session_key}"
    }

    downloaded = {}

    for index, (name, endpoint) in enumerate(datasets.items(), 1):

        print(
            f"\n[{index}/{len(datasets)}] Downloading {name}..."
        )

        data = fetch_json(endpoint)

        write_json(
            base_dir / "race" / f"{name}.json",
            data
        )

        downloaded[name] = len(data)

    # Manifest.
    manifest = {
        "year": year,
        "meeting_key": meeting_key,
        "meeting_name": meeting["meeting_name"],
        "session_key": session_key,
        "downloaded_at": datetime.now(timezone.utc).isoformat(),
        "datasets": downloaded
    }

    write_json(
        base_dir / "manifest.json",
        manifest
    )

    # Aggiorna il catalogo SOLO dopo il completamento.
    update_offline_index(meeting, year)

    print("DOWNLOAD COMPLETED")

    print(f"Grand Prix: {meeting['meeting_name']}")
    print(f"Year: {year}")
    print(f"Session key: {session_key}")

    print("\nDownloaded records:")

    for name, count in downloaded.items():
        print(f"  {name}: {count}")

    print(f"\nDestination: {base_dir}")


# MAIN

# Gestisce gli argomenti da riga di comando

def main():

    if len(sys.argv) == 2 and sys.argv[1] == "--rebuild-index":
        try:
            rebuild_offline_index()
        except Exception as error:
            print("\nINDEX REBUILD FAILED:")
            print(error)
            sys.exit(1)

        return

    if len(sys.argv) not in (2, 3):
        print(
            "\nUsage:"
            "\n  python scripts/download_offline_data.py <year>"
            "\n  python scripts/download_offline_data.py <year> <meeting_key>"
            "\n  python scripts/download_offline_data.py --rebuild-index"
        )
        sys.exit(1)

    try:
        year = int(sys.argv[1])

        # Solo anno: mostra l'elenco dei meetings
        if len(sys.argv) == 2:

            print(f"\nAvailable Grand Prix — {year}\n")

            meetings = fetch_json(f"/meetings?year={year}")

            if not meetings:
                print(f"No meetings found for {year}.")
                return

            meetings.sort(
                key=lambda item: item.get("date_start", "")
            )

            for meeting in meetings:
                print(
                    f"Meeting key: {meeting['meeting_key']} | "
                    f"{meeting['meeting_name']} | "
                    f"{meeting.get('location', 'Unknown location')}"
                )

            print(f"\nTotal meetings: {len(meetings)}")
            return

        # Anno + meeting key: scarica il GP
        meeting_key = int(sys.argv[2])
        download_grand_prix(year, meeting_key)

    except Exception as error:
        print("\nDOWNLOAD FAILED:")
        print(error)
        sys.exit(1)


if __name__ == "__main__":
    main()