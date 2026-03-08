"""
NE Resource Extractor — Core Parser

Parses 16-bit Windows NE (New Executable) files and extracts embedded
resources. Supports both numeric (built-in) resource types and named
(custom) types such as QUESTION, WAVE, and DOOR.

Usage:
    from tools.ne_parser import NEParser

    parser = NEParser("path/to/file.dll")
    print(parser.list_types())
    for res in parser.get_resources("BITMAP"):
        data = res.data
"""

from __future__ import annotations

import struct
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Union

# Standard NE resource type IDs (RT_xxx constants)
BUILTIN_TYPES: Dict[int, str] = {
    1: "CURSOR",
    2: "BITMAP",
    3: "ICON",
    4: "MENU",
    5: "DIALOG",
    6: "STRING",
    7: "FONTDIR",
    8: "FONT",
    9: "ACCELERATOR",
    10: "RCDATA",
    12: "GROUP_CURSOR",
    14: "GROUP_ICON",
    16: "VERSION",
}


@dataclass
class NEResource:
    """A single resource entry extracted from an NE file."""

    type_name: str          # Resolved type name (e.g. "BITMAP", "QUESTION")
    type_id: int            # Raw type identifier from the resource table
    resource_id: int        # Raw resource identifier
    resource_name: str      # Resolved resource name/id string
    offset: int             # Absolute byte offset of resource data in the file
    size: int               # Size of resource data in bytes
    flags: int              # Resource flags word
    _file_path: str = ""    # Path to the source file (private, for lazy loading)
    _data: Optional[bytes] = field(default=None, repr=False)

    @property
    def data(self) -> bytes:
        """Lazily load and return the raw resource data."""
        if self._data is None:
            with open(self._file_path, "rb") as f:
                f.seek(self.offset)
                self._data = f.read(self.size)
        return self._data


class NEParserError(Exception):
    """Raised when the NE file cannot be parsed."""


class NEParser:
    """
    Parser for 16-bit Windows NE (New Executable) resource files.

    Reads the MZ/NE headers, locates the resource table, and enumerates
    all resource types and entries. Resource data is loaded lazily on
    first access via ``NEResource.data``.
    """

    def __init__(self, file_path: Union[str, Path]) -> None:
        self.file_path = str(file_path)
        self._resources: Dict[str, List[NEResource]] = {}
        self._type_order: List[str] = []  # preserve order from the file
        self._parse()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def list_types(self) -> List[str]:
        """Return a list of resource type names found in the file."""
        return list(self._type_order)

    def get_resources(self, type_name: str) -> List[NEResource]:
        """
        Return all resources of the given type.

        ``type_name`` is matched case-insensitively against both built-in
        type names (e.g. "BITMAP") and custom named types (e.g. "QUESTION").
        """
        key = type_name.upper()
        return list(self._resources.get(key, []))

    def resource_count(self) -> int:
        """Return the total number of resources across all types."""
        return sum(len(v) for v in self._resources.values())

    def summary(self) -> str:
        """Return a human-readable summary of the resource table."""
        lines = [f"NE resources in {Path(self.file_path).name}:"]
        for tname in self._type_order:
            entries = self._resources[tname]
            lines.append(f"  {tname}: {len(entries)} resource(s)")
        lines.append(f"  Total: {self.resource_count()}")
        return "\n".join(lines)

    # ------------------------------------------------------------------
    # Internal parsing
    # ------------------------------------------------------------------

    def _read(self, f, fmt: str, offset: Optional[int] = None) -> tuple:
        """Read and unpack binary data from *f* at an optional offset."""
        if offset is not None:
            f.seek(offset)
        size = struct.calcsize(fmt)
        raw = f.read(size)
        if len(raw) < size:
            raise NEParserError(
                f"Unexpected EOF reading {size} bytes at offset "
                f"{f.tell() - len(raw):#x}"
            )
        return struct.unpack(fmt, raw)

    def _resolve_name(self, f, value: int, res_table_abs: int) -> str:
        """
        Resolve a resource type or ID value.

        If the high bit is set the low 15 bits are a numeric ID.
        Otherwise *value* is a byte offset (relative to the resource table
        start) pointing to a length-prefixed ASCII string.
        """
        if value & 0x8000:
            num = value & 0x7FFF
            return BUILTIN_TYPES.get(num, str(num))
        # Named: read length-prefixed string from the resource table
        pos = f.tell()
        f.seek(res_table_abs + value)
        (name_len,) = self._read(f, "<B")
        name_bytes = f.read(name_len)
        f.seek(pos)
        return name_bytes.decode("ascii", errors="replace")

    def _resolve_type_name(self, f, value: int, res_table_abs: int) -> str:
        """Resolve a type id to a canonical upper-case name."""
        raw = self._resolve_name(f, value, res_table_abs)
        # For numeric built-in types, raw is already the mapped name or a
        # number string.  For named types, uppercase for consistency.
        return raw.upper()

    def _resolve_resource_name(self, f, value: int, res_table_abs: int) -> str:
        """Resolve a resource id to its name string."""
        return self._resolve_name(f, value, res_table_abs)

    def _parse(self) -> None:
        with open(self.file_path, "rb") as f:
            # --- MZ header ---
            (mz_sig,) = self._read(f, "<2s", 0)
            if mz_sig != b"MZ":
                raise NEParserError(
                    f"{self.file_path}: not an MZ executable "
                    f"(signature {mz_sig!r})"
                )

            (ne_offset,) = self._read(f, "<I", 0x3C)

            # --- NE header ---
            (ne_sig,) = self._read(f, "<2s", ne_offset)
            if ne_sig != b"NE":
                raise NEParserError(
                    f"{self.file_path}: not an NE executable at offset "
                    f"{ne_offset:#x} (signature {ne_sig!r})"
                )

            # Resource table offset (relative to NE header)
            (res_table_off,) = self._read(f, "<H", ne_offset + 0x24)
            # Resident name table offset — marks end of resource table
            (name_table_off,) = self._read(f, "<H", ne_offset + 0x26)

            res_table_abs = ne_offset + res_table_off

            # If the resource table and resident name table share the
            # same offset, the file contains no resources.
            if res_table_off == name_table_off:
                return

            # --- Resource table ---
            f.seek(res_table_abs)
            (shift_count,) = self._read(f, "<H")

            # Walk type blocks
            while True:
                (type_id,) = self._read(f, "<H")
                if type_id == 0x0000:
                    break  # end of type list

                (count,) = self._read(f, "<H")
                _reserved = f.read(4)  # 4 bytes reserved per type block

                type_name = self._resolve_type_name(f, type_id, res_table_abs)

                entries: List[NEResource] = []
                for _ in range(count):
                    (r_offset, r_length, r_flags, r_id) = self._read(
                        f, "<HHHH"
                    )
                    _r_reserved = f.read(4)  # 4 bytes reserved per entry

                    abs_offset = r_offset << shift_count
                    abs_length = r_length << shift_count
                    res_name = self._resolve_resource_name(
                        f, r_id, res_table_abs
                    )

                    entries.append(
                        NEResource(
                            type_name=type_name,
                            type_id=type_id,
                            resource_id=r_id,
                            resource_name=res_name,
                            offset=abs_offset,
                            size=abs_length,
                            flags=r_flags,
                            _file_path=self.file_path,
                        )
                    )

                if type_name not in self._resources:
                    self._resources[type_name] = []
                    self._type_order.append(type_name)
                self._resources[type_name].extend(entries)


# ----------------------------------------------------------------------
# CLI: scan all DLLs/EXEs and print resource summaries
# ----------------------------------------------------------------------
if __name__ == "__main__":
    import sys
    from pathlib import Path

    if len(sys.argv) > 1:
        targets = [Path(p) for p in sys.argv[1:]]
    else:
        # Default: scan TYK/ directory relative to repo root
        repo = Path(__file__).resolve().parent.parent
        tyk = repo / "TYK"
        targets = sorted(tyk.glob("*"))

    total_files = 0
    total_resources = 0

    for path in targets:
        if not path.is_file():
            continue
        # Quick check for MZ signature
        with open(path, "rb") as fh:
            if fh.read(2) != b"MZ":
                continue
        try:
            parser = NEParser(path)
        except NEParserError as exc:
            print(f"SKIP {path.name}: {exc}")
            continue

        if parser.resource_count() == 0:
            print(f"{path.name}: NE file, no resources")
        else:
            print(parser.summary())
        total_files += 1
        total_resources += parser.resource_count()
        print()

    print(f"--- Scanned {total_files} NE files, "
          f"{total_resources} total resources ---")
