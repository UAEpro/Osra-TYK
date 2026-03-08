"""
Extract Maze Door Layout from MAZE.DLL

Parses DOOR resources from the NE-format MAZE.DLL and writes a JSON file
containing door positions and raw hex data for further analysis.

MAZE.DLL contains:
  - 2 BITMAP resources (MAZE11, MAZE12) — maze background images
  - 101 DOOR resources — M1_INI (initial position) + 50 question pairs (A/B)

Each DOOR resource is 512 bytes of structured binary data.  We parse the
entire resource as a sequence of little-endian int16 values and also store
the first 32 bytes as hex for manual inspection.

Usage:
    python tools/extract_maze.py
"""

from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

# Ensure the repo root is on sys.path so we can import ne_parser
REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "tools"))

from ne_parser import NEParser  # noqa: E402


def parse_door_resource(res) -> dict:
    """Parse a single DOOR resource into a dict of metadata and values."""
    raw = res.data
    # Parse all int16 values from the 512-byte resource
    n_values = len(raw) // 2
    values = list(struct.unpack(f"<{n_values}h", raw[: n_values * 2]))
    return {
        "name": res.resource_name,
        "values": values,
        "raw_hex": raw[:32].hex(),
    }


def main() -> None:
    maze_dll = REPO_ROOT / "TYK" / "MAZE.DLL"
    if not maze_dll.is_file():
        print(f"ERROR: {maze_dll} not found", file=sys.stderr)
        sys.exit(1)

    parser = NEParser(maze_dll)
    print(parser.summary())
    print()

    # ------------------------------------------------------------------
    # Extract DOOR resources
    # ------------------------------------------------------------------
    door_resources = parser.get_resources("DOOR")
    if not door_resources:
        print("ERROR: No DOOR resources found in MAZE.DLL", file=sys.stderr)
        sys.exit(1)

    # Separate M1_INI from question doors
    ini_entry = None
    doors = []

    for res in door_resources:
        entry = parse_door_resource(res)
        if res.resource_name == "M1_INI":
            ini_entry = entry
        else:
            doors.append(entry)

    # Sort doors for consistent output: first by question number, then A/B
    def door_sort_key(d):
        name = d["name"]
        # Extract number from names like M1_Q12A or M1_Q5B
        try:
            suffix = name.split("_Q")[1]  # e.g. "12A" or "5B"
            num = int(suffix[:-1])
            letter = suffix[-1]
            return (num, letter)
        except (IndexError, ValueError):
            return (9999, name)

    doors.sort(key=door_sort_key)

    result = {
        "ini": ini_entry,
        "doors": doors,
    }

    # ------------------------------------------------------------------
    # Write JSON
    # ------------------------------------------------------------------
    output_path = REPO_ROOT / "tyk-clone" / "data" / "maze_layout.json"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w") as f:
        json.dump(result, f, indent=2)

    print(f"Wrote {output_path}")
    print(f"  INI entry: 1")
    print(f"  Door entries: {len(doors)}")
    print(f"  Total DOOR resources: {len(door_resources)}")
    print()

    # ------------------------------------------------------------------
    # Report: sample values
    # ------------------------------------------------------------------
    print("=== M1_INI ===")
    print(f"  values (first 16): {ini_entry['values'][:16]}")
    print(f"  raw_hex (32B):     {ini_entry['raw_hex']}")
    print()

    # Find the last non-zero value index to show effective data length
    nz = [i for i, v in enumerate(ini_entry["values"]) if v != 0]
    if nz:
        print(f"  Last non-zero value at index {nz[-1]} "
              f"(of {len(ini_entry['values'])} total)")
    print()

    print("=== First 6 doors ===")
    for d in doors[:6]:
        nz = [i for i, v in enumerate(d["values"]) if v != 0]
        last_nz = nz[-1] if nz else -1
        print(f"  {d['name']:10s}  first 16: {d['values'][:16]}")
        print(f"             raw_hex: {d['raw_hex']}")
        print(f"             last non-zero idx: {last_nz}")
    print()

    # ------------------------------------------------------------------
    # Summary statistics
    # ------------------------------------------------------------------
    # Count how many doors have data beyond certain offsets
    active_counts = {}
    for threshold in [7, 14, 21, 28]:
        count = sum(
            1 for d in doors
            if any(v != 0 for v in d["values"][threshold:])
        )
        active_counts[threshold] = count
    print("=== Data density (doors with non-zero values beyond index N) ===")
    for t, c in active_counts.items():
        print(f"  Beyond index {t:3d}: {c}/{len(doors)} doors")

    # Show BITMAP resources too
    print()
    bitmaps = parser.get_resources("BITMAP")
    print(f"=== BITMAP resources: {len(bitmaps)} ===")
    for b in bitmaps:
        print(f"  {b.resource_name}: {b.size} bytes (offset {b.offset:#x})")


if __name__ == "__main__":
    main()
