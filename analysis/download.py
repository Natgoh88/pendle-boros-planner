"""Get the Boros historical exports into analysis/data/raw/.

Option A (always works): on https://historical-data.boros.finance use
"Download folder as ZIP" for `market-data`, `settlement` and the funding
folder, and save the zips into analysis/data/raw/. Then run:

    python download.py --check

Option B (faster once confirmed): if the site serves files at a stable URL,
put the pattern in BASE_URL below and list the files in FILES, then run:

    python download.py

Week 1 task for Chengye: open the site, watch the browser's network tab while
it loads, and confirm the real URL pattern before using option B.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from boros_data import RAW_DIR, iter_records

# Fill in after checking the site. Example shape only, not confirmed:
BASE_URL = ""  # e.g. "https://historical-data.boros.finance/<folder>/<file>"
FILES: list[str] = []  # e.g. ["settlement/<market>/2025-09.ndjson.zip"]


def fetch() -> None:
    import requests

    if not BASE_URL or not FILES:
        sys.exit("BASE_URL and FILES are empty. Use option A, or fill them in first.")
    for rel in FILES:
        dest = RAW_DIR / rel
        if dest.exists():
            print(f"skip  {rel}")
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        url = f"{BASE_URL.rstrip('/')}/{rel}"
        resp = requests.get(url, timeout=60)
        resp.raise_for_status()
        dest.write_bytes(resp.content)
        print(f"saved {rel} ({len(resp.content):,} bytes)")


def check() -> None:
    if not RAW_DIR.exists():
        sys.exit(f"{RAW_DIR} doesn't exist yet. Download the zips into it first.")
    for item in sorted(RAW_DIR.iterdir()):
        count = sum(1 for _ in iter_records(item))
        print(f"{item.name}: {count:,} records")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="count records in what's already downloaded")
    args = parser.parse_args()
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    check() if args.check else fetch()
