"""
Extract WAV audio resources from NE DLLs.

Reads WAVE resources from MUSIC1.DLL, MUSIC2.DLL, MAZELOGO.DLL, and
EVALUATE.DLL, then writes them as .wav files to:
    tyk-clone/assets/audio/

WAV resources are raw RIFF/WAV data — no conversion needed.
"""

from __future__ import annotations

import sys
from pathlib import Path

# Resolve paths relative to the repository root
REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT))

from tools.ne_parser import NEParser, NEParserError

TYK_DIR = REPO_ROOT / "TYK"
OUTPUT_DIR = REPO_ROOT / "tyk-clone" / "assets" / "audio"

# DLLs known to contain WAVE resources
AUDIO_DLLS = [
    "MUSIC1.DLL",
    "MUSIC2.DLL",
    "MAZELOGO.DLL",
    "EVALUATE.DLL",
]


def extract_audio() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    total_files = 0
    total_bytes = 0

    for dll_name in AUDIO_DLLS:
        dll_path = TYK_DIR / dll_name
        if not dll_path.is_file():
            print(f"WARNING: {dll_path} not found, skipping")
            continue

        try:
            parser = NEParser(dll_path)
        except NEParserError as exc:
            print(f"ERROR parsing {dll_name}: {exc}")
            continue

        waves = parser.get_resources("WAVE")
        if not waves:
            print(f"{dll_name}: no WAVE resources found")
            continue

        print(f"{dll_name}: {len(waves)} WAVE resource(s)")

        for res in waves:
            data = res.data

            # Sanity check: must start with RIFF header
            if not data[:4] == b"RIFF" or data[8:12] != b"WAVE":
                print(f"  WARNING: {res.resource_name} does not look like a "
                      f"valid WAV file (header: {data[:12]!r}), skipping")
                continue

            # Use lowercase resource name for the filename
            filename = f"{res.resource_name.lower()}.wav"
            out_path = OUTPUT_DIR / filename

            out_path.write_bytes(data)
            size = len(data)
            total_files += 1
            total_bytes += size
            print(f"  {filename}: {size:,} bytes")

    print(f"\nDone: {total_files} WAV files written to {OUTPUT_DIR}")
    print(f"Total size: {total_bytes:,} bytes ({total_bytes / 1024:.1f} KB)")


if __name__ == "__main__":
    extract_audio()
