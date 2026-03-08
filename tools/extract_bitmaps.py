"""
Extract bitmap resources from NE DLLs and standalone BMP files,
saving them as PNGs into the tyk-clone/assets/ tree.

Usage:
    python tools/extract_bitmaps.py
"""

from __future__ import annotations

import io
import struct
import sys
from pathlib import Path

# Pillow for BMP→PNG conversion (faster than shelling out to sips)
from PIL import Image

# Ensure we can import ne_parser from the same directory
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ne_parser import NEParser

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
REPO_ROOT = Path(__file__).resolve().parent.parent
TYK_DIR = REPO_ROOT / "TYK"
ASSETS_DIR = REPO_ROOT / "tyk-clone" / "assets"

# DLL → output subdirectory mapping
DLL_MAP: dict[str, str] = {
    "CHDOORS.DLL": "sprites",
    "MAZE.DLL": "maze",
    "ANIMATE.DLL": "categories",
    "INTRFACE.DLL": "ui",
    "MAZELOGO.DLL": "logo",
    "EVALUATE.DLL": "ui",
    "DEFRESA.DLL": "ui",
}

# Standalone BMP files → output subdirectory
STANDALONE_BMPS = ["BOOK.BMP", "FACE.BMP", "PIC1.BMP", "TIME.BMP", "W_CARD.BMP"]
STANDALONE_OUT = "ui"


# ---------------------------------------------------------------------------
# DIB → BMP conversion
# ---------------------------------------------------------------------------

def dib_to_bmp(dib_data: bytes) -> bytes:
    """
    Prepend a 14-byte BITMAPFILEHEADER to raw DIB data (BITMAPINFOHEADER +
    colour table + pixel data) to produce a valid .bmp file in memory.
    """
    if len(dib_data) < 40:
        raise ValueError(f"DIB data too short ({len(dib_data)} bytes)")

    # Parse key fields from BITMAPINFOHEADER
    header_size = struct.unpack_from("<I", dib_data, 0)[0]
    bpp = struct.unpack_from("<H", dib_data, 14)[0]
    compression = struct.unpack_from("<I", dib_data, 16)[0]
    colors_used = struct.unpack_from("<I", dib_data, 32)[0]

    # Determine colour table entries
    if bpp <= 8:
        palette_entries = colors_used if colors_used > 0 else (1 << bpp)
    else:
        # 16/24/32-bpp: colour table only when BI_BITFIELDS (compression == 3)
        if compression == 3:
            palette_entries = 3  # 3 DWORD masks
        else:
            palette_entries = 0

    colour_table_size = palette_entries * 4  # each entry is RGBQUAD (4 bytes)
    pixel_data_offset = 14 + header_size + colour_table_size
    file_size = 14 + len(dib_data)

    # Build BITMAPFILEHEADER: signature(2) + file_size(4) + reserved(4) + offset(4)
    file_header = struct.pack(
        "<2sIHHI",
        b"BM",
        file_size,
        0,
        0,
        pixel_data_offset,
    )
    return file_header + dib_data


def save_as_png(bmp_bytes: bytes, out_path: Path) -> bool:
    """Convert in-memory BMP bytes to PNG and save. Returns True on success."""
    try:
        img = Image.open(io.BytesIO(bmp_bytes))
        img.save(out_path, "PNG")
        return True
    except Exception as exc:
        print(f"  WARNING: failed to convert to PNG ({out_path.name}): {exc}")
        return False


# ---------------------------------------------------------------------------
# Extraction
# ---------------------------------------------------------------------------

def extract_dll_bitmaps(dll_name: str, subdir: str) -> tuple[int, int]:
    """
    Extract all BITMAP resources from *dll_name* and save as PNGs.
    Returns (success_count, failure_count).
    """
    dll_path = TYK_DIR / dll_name
    out_dir = ASSETS_DIR / subdir
    out_dir.mkdir(parents=True, exist_ok=True)

    parser = NEParser(dll_path)
    bitmaps = parser.get_resources("BITMAP")

    if not bitmaps:
        print(f"  {dll_name}: no BITMAP resources found")
        return 0, 0

    ok = 0
    fail = 0
    for res in bitmaps:
        # Build filename from resource name (lowercase, sanitised)
        name = res.resource_name
        safe_name = name.replace("\\", "_").replace("/", "_").lower()
        # Prefix with DLL stem to avoid collisions when multiple DLLs share
        # the same output directory (e.g. INTRFACE, EVALUATE, DEFRESA → ui/)
        dll_stem = dll_name.split(".")[0].lower()
        out_path = out_dir / f"{dll_stem}_{safe_name}.png"

        dib = res.data
        try:
            bmp_bytes = dib_to_bmp(dib)
        except Exception as exc:
            print(f"  WARNING: failed to build BMP for {dll_name}/{name}: {exc}")
            fail += 1
            continue

        if save_as_png(bmp_bytes, out_path):
            ok += 1
        else:
            fail += 1

    return ok, fail


def convert_standalone_bmps() -> tuple[int, int]:
    """Copy standalone BMP files from TYK/ → assets/ui/ as PNGs."""
    out_dir = ASSETS_DIR / STANDALONE_OUT
    out_dir.mkdir(parents=True, exist_ok=True)

    ok = 0
    fail = 0
    for bmp_name in STANDALONE_BMPS:
        bmp_path = TYK_DIR / bmp_name
        if not bmp_path.exists():
            print(f"  WARNING: {bmp_name} not found in TYK/")
            fail += 1
            continue

        stem = bmp_path.stem.lower()
        out_path = out_dir / f"{stem}.png"

        try:
            img = Image.open(bmp_path)
            img.save(out_path, "PNG")
            ok += 1
        except Exception as exc:
            print(f"  WARNING: failed to convert {bmp_name}: {exc}")
            fail += 1

    return ok, fail


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    print("=" * 60)
    print("Bitmap Extraction: NE DLLs → PNG")
    print("=" * 60)

    grand_ok = 0
    grand_fail = 0

    for dll_name, subdir in DLL_MAP.items():
        print(f"\n[{dll_name}] → assets/{subdir}/")
        ok, fail = extract_dll_bitmaps(dll_name, subdir)
        print(f"  extracted {ok} PNGs, {fail} failures")
        grand_ok += ok
        grand_fail += fail

    print(f"\n[Standalone BMPs] → assets/{STANDALONE_OUT}/")
    ok, fail = convert_standalone_bmps()
    print(f"  converted {ok} PNGs, {fail} failures")
    grand_ok += ok
    grand_fail += fail

    # Summary: count files per output subdirectory
    print("\n" + "=" * 60)
    print("Summary — PNG files per output directory:")
    print("=" * 60)
    for subdir in sorted(set(DLL_MAP.values()) | {STANDALONE_OUT}):
        d = ASSETS_DIR / subdir
        if d.exists():
            count = len(list(d.glob("*.png")))
            print(f"  assets/{subdir}/: {count} PNGs")

    print(f"\nTotal: {grand_ok} succeeded, {grand_fail} failed")


if __name__ == "__main__":
    main()
