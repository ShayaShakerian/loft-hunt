#!/usr/bin/env python3
"""Merge today's raw search results (data/raw/*.json) into the cumulative inventory.

Usage: python3 scripts/merge.py [YYYY-MM-DD] [raw-file-stem ...]
       e.g. python3 scripts/merge.py 2026-12-10 manhattan-loft manhattan-apartment watchlist-a

- Existing listings keep their firstSeen date and price history.
- A changed rent appends to priceHistory.
- Listings missing from today's raw files are kept untouched (never deleted).
- The previous inventory is snapshotted to data/history/ before writing.
"""
import json
import re
import shutil
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW = DATA / "raw"
INVENTORY = DATA / "inventory.json"
HISTORY = DATA / "history"
LISTS = ["manhattan-loft", "manhattan-apartment", "brooklyn-loft", "brooklyn-apartment"]
STATUSES = {"Available", "Rented", "In Contract", "Delisted", "Status Unverified"}


def norm_key(item):
    addr = re.sub(r"[^a-z0-9]", "", (item.get("address") or "").lower())
    unit = re.sub(r"[^a-z0-9]", "", str(item.get("unit") or "").lower())
    return f"{item.get('list')}|{addr}|{unit}" if addr else item["id"]


def main():
    today = sys.argv[1] if len(sys.argv) > 1 else date.today().isoformat()

    had_previous = INVENTORY.exists()
    if had_previous:
        inv = json.loads(INVENTORY.read_text())
        prev_date = inv.get("searchDate", "previous")
        HISTORY.mkdir(parents=True, exist_ok=True)
        snap = HISTORY / f"inventory-{prev_date}.json"
        if not snap.exists():
            shutil.copy(INVENTORY, snap)
    else:
        inv = {"listings": []}

    by_id = {l["id"]: l for l in inv["listings"]}
    by_key = {norm_key(l): l for l in inv["listings"]}

    meta_path = RAW / "meta.json"
    meta = json.loads(meta_path.read_text()) if meta_path.exists() else {}

    # Optional extra args pick which raw files to merge (e.g. only Manhattan); default = everything.
    sources = sys.argv[2:] or LISTS + sorted(p.stem for p in RAW.glob("watchlist*.json"))
    batches = []
    for name in sources:
        path = RAW / f"{name}.json"
        if not path.exists():
            continue
        for item in json.loads(path.read_text()):
            list_name = name if name in LISTS else item.get("list")
            if list_name in LISTS:
                batches.append((list_name, item))

    added = updated = 0
    for name, item in batches:
            item["list"] = name
            item["borough"] = "Manhattan" if name.startswith("manhattan") else "Brooklyn"
            item["category"] = "loft" if name.endswith("loft") else "apartment"
            if item.get("status") not in STATUSES:
                item["status"] = "Status Unverified"
            item["lastChecked"] = today

            existing = by_id.get(item["id"]) or by_key.get(norm_key(item))
            if existing:
                history = existing.get("priceHistory") or []
                if item.get("rent") and (not history or history[-1].get("rent") != item["rent"]):
                    history.append({"date": today, "rent": item["rent"]})
                first_seen = existing.get("firstSeen", today)
                existing.update(item)
                existing["id"] = existing.get("id") or item["id"]
                existing["firstSeen"] = first_seen
                existing["priceHistory"] = history
                updated += 1
            else:
                item["firstSeen"] = item.get("firstSeen") or today
                item["priceHistory"] = item.get("priceHistory") or (
                    [{"date": today, "rent": item["rent"]}] if item.get("rent") else []
                )
                inv["listings"].append(item)
                by_id[item["id"]] = item
                by_key[norm_key(item)] = item
                added += 1

    inv["searchDate"] = today
    inv["lastUpdated"] = meta.get("lastUpdated") or today
    inv["listingsReviewed"] = {**inv.get("listingsReviewed", {}), **meta.get("reviewed", {})}
    inv["summary"] = meta.get("summary", inv.get("summary", ""))
    inv["watchlist"] = meta.get("watchlist", inv.get("watchlist", []))
    inv["comparisonNote"] = (
        meta.get("comparisonNote")
        or ("Compared against previous inventory." if had_previous
            else "First report — no previous records, so no day-over-day comparison was possible.")
    )

    INVENTORY.write_text(json.dumps(inv, indent=2, ensure_ascii=False) + "\n")
    print(f"{today}: {added} new, {updated} updated, {len(inv['listings'])} total")


if __name__ == "__main__":
    main()
