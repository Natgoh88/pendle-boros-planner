"""Get the Boros historical exports into analysis/data/raw/.

    python download.py          # download everything the backtest reads
    python download.py --check  # count records in what's already there

The site lists every export at https://historical-data.boros.finance/files.json
and serves each one at https://historical-data.boros.finance/<path>. This script
saves the same nested zips as the site's "Download folder as ZIP" button, plus the
market settings and assets from the official API. Files that already exist are kept,
so delete or move them first for a clean download.

Later downloads include newer markets and the settings as they are on that day, so the
file fingerprints change. The backtest only uses markets that matured by 30 Nov 2026.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import quote

from boros_data import RAW_DIR, iter_records

DATA_URL = "https://historical-data.boros.finance"
API_URL = "https://api-boros.pendle.finance/apis/v1"
FOLDERS = ("market-data", "settlement")
WORKERS = 8


def get(url: str, params: dict | None = None):
    import requests

    for attempt in range(4):
        try:
            resp = requests.get(url, params=params, timeout=60)
            resp.raise_for_status()
            return resp
        except requests.RequestException:
            if attempt == 3:
                raise
            time.sleep(2**attempt)


def folder_files(listing: list[dict], folder: str) -> list[dict]:
    """The listed files in one top-level folder, in a fixed order."""
    files = sorted((f for f in listing if f["path"].startswith(folder + "/")), key=lambda f: f["path"])
    if not files:
        raise ValueError(f"no files listed under {folder}")
    return files


def save_folder(folder: str, listing: list[dict], dest: Path, fetch) -> int:
    """Save one folder as a zip of zips. Stops if any file is missing or the wrong size."""
    files = folder_files(listing, folder)
    with ThreadPoolExecutor(WORKERS) as pool:
        contents = list(pool.map(lambda f: fetch(f["path"]), files))
    for item, data in zip(files, contents, strict=True):
        if len(data) != item["size"]:
            raise ValueError(f"{item['path']}: expected {item['size']} bytes, got {len(data)}")
    part = dest.with_suffix(".part")
    with zipfile.ZipFile(part, "w") as archive:
        for item, data in zip(files, contents, strict=True):
            archive.writestr(item["path"].removeprefix(folder + "/"), data)
    part.replace(dest)
    return len(files)


def matured_markets(fetch_page) -> list[dict]:
    """Every page of matured markets, following the API's resume token."""
    pages, token, seen = [], None, set()
    while True:
        params = {"isMatured": "true", "limit": 100}
        if token:
            params["resumeToken"] = token
        response = fetch_page(params)
        pages.append({"params": params, "response": response})
        token = response.get("resumeToken")
        if not token or not response["results"]:
            return pages
        if token in seen:
            raise ValueError("the API returned the same page token twice")
        seen.add(token)


def write_json(dest: Path, payload: dict) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(payload, indent=1), encoding="utf-8")


def now() -> str:
    return datetime.now(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def download() -> None:
    listing = None
    for folder in FOLDERS:
        dest = RAW_DIR / f"{folder}.zip"
        if dest.exists():
            print(f"skip  {dest.name}, already there")
            continue
        listing = listing or get(f"{DATA_URL}/files.json").json()
        count = save_folder(folder, listing, dest, lambda path: get(f"{DATA_URL}/{quote(path)}").content)
        print(f"saved {dest.name}: {count} files")

    dest = RAW_DIR / "metadata/markets-matured.json"
    if dest.exists():
        print(f"skip  {dest.name}, already there")
    else:
        retrieved = now()
        pages = matured_markets(lambda params: get(f"{API_URL}/markets", params).json())
        write_json(dest, {"source": f"{API_URL}/markets", "retrievedAtUtc": retrieved, "pages": pages})
        print(f"saved {dest.name}: {sum(len(p['response']['results']) for p in pages)} markets")

    dest = RAW_DIR / "metadata/assets.json"
    if dest.exists():
        print(f"skip  {dest.name}, already there")
    else:
        retrieved = now()
        response = get(f"{API_URL}/assets").json()
        write_json(dest, {"source": f"{API_URL}/assets", "retrievedAtUtc": retrieved, "response": response})
        print(f"saved {dest.name}: {len(response['results'])} assets")


def check() -> None:
    archives = sorted(RAW_DIR.glob("*.zip"))
    if not archives:
        sys.exit(f"No exports in {RAW_DIR} yet. Run python download.py first.")
    for item in archives:
        print(f"{item.name}: {sum(1 for _ in iter_records(item)):,} records")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="count records in what's already downloaded")
    args = parser.parse_args()
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    check() if args.check else download()
