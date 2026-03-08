"""
Sakhr Arabic Encoding Decoder

Converts raw bytes from Sakhr-encoded NE resources into Unicode strings.
Sakhr was a Saudi/Arab software company that used a proprietary 8-bit
encoding for Arabic text in their 1990s Windows applications.

The encoding stores text in logical order (no reversal needed).
"""

from __future__ import annotations

# ── Sakhr byte → Unicode mapping ──────────────────────────────────────

SAKHR_MAP: dict[int, str] = {
    # Arabic letters
    0xAB: "\u0627",  # ا  alef
    0xA7: "\u0623",  # أ  alef with hamza above
    0xA9: "\u0625",  # إ  alef with hamza below
    0xA5: "\u0621",  # ء  hamza (standalone)
    0xA6: "\u0622",  # آ  alef with madda
    0xA8: "\u0624",  # ؤ  waw with hamza
    0xAA: "\u0626",  # ئ  ya with hamza
    0xAC: "\u0628",  # ب  ba
    0xAD: "\u0629",  # ة  ta marbuta
    0xE0: "\u062A",  # ت  ta
    0xE1: "\u062B",  # ث  tha
    0xE2: "\u062C",  # ج  jim
    0xE3: "\u062D",  # ح  ha
    0xE4: "\u062E",  # خ  kha
    0xE5: "\u062F",  # د  dal
    0xE6: "\u0630",  # ذ  dhal
    0xE7: "\u0631",  # ر  ra
    0xE8: "\u0632",  # ز  zay
    0xE9: "\u0633",  # س  sin
    0xEA: "\u0634",  # ش  shin
    0xEB: "\u0635",  # ص  sad
    0xEC: "\u0636",  # ض  dad
    0xED: "\u0637",  # ط  ta (emphatic)
    0xEE: "\u0638",  # ظ  za (emphatic)
    0xEF: "\u0639",  # ع  ain
    0xF0: "\u063A",  # غ  ghain
    0xF1: "\u0641",  # ف  fa
    0xF2: "\u0642",  # ق  qaf
    0xF3: "\u0643",  # ك  kaf
    0xF4: "\u0644",  # ل  lam
    0xF5: "\u0645",  # م  mim
    0xF6: "\u0646",  # ن  nun
    0xF7: "\u0647",  # ه  ha
    0xF9: "\u0648",  # و  waw
    0xFA: "\u0649",  # ى  alef maksura
    0xFB: "\u064A",  # ي  ya

    # Diacritics (tanween fath stored as 0x9D in these files)
    0x9D: "\u064B",  # ً  tanween fath (fathatan)

    # Punctuation
    0x3F: "\u061F",  # ؟  Arabic question mark
    0xA1: "\u060C",  # ،  Arabic comma
    0xA2: "\u061B",  # ؛  Arabic semicolon

    # Tatweel (kashida)
    0xFC: "\u0640",  # ـ  tatweel

    # Non-breaking / special spaces
    0xAF: " ",       # rendered as space
}

# Bytes that act as diacritics in the question data but are rare
# and can safely be stripped without losing meaning.
# (The spec lists 0x84-0x8B as diacritics but they are never used;
# instead 0xA0-0xA4 and 0x9F appear as diacritics in practice.)
IGNORABLE_BYTES: set[int] = {0xA0, 0xA3, 0xA4, 0x9F}

# 0xAE is the field terminator (handled at a higher level)
FIELD_TERMINATOR = 0xAE


def decode_sakhr(data: bytes, *, strip_nulls: bool = True) -> str:
    """
    Decode a Sakhr-encoded byte sequence into a Unicode string.

    Parameters
    ----------
    data : bytes
        Raw Sakhr-encoded bytes.
    strip_nulls : bool
        If True (default), skip 0x00 bytes.

    Returns
    -------
    str
        The decoded Unicode string.
    """
    chars: list[str] = []
    for b in data:
        if strip_nulls and b == 0x00:
            continue
        if b == FIELD_TERMINATOR:
            continue
        if b in IGNORABLE_BYTES:
            continue
        if b in SAKHR_MAP:
            chars.append(SAKHR_MAP[b])
        elif 0x20 <= b <= 0x7E:
            # ASCII printable range — preserve as-is
            # 0x24 ($) is used as a line-wrap marker; map to space
            if b == 0x24:
                chars.append(" ")
            else:
                chars.append(chr(b))
        else:
            # Unknown byte — include a placeholder for debugging
            chars.append(f"[{b:02X}]")
    return "".join(chars)


def split_fields(data: bytes) -> list[bytes]:
    """
    Split a question record's payload (from byte 3 onward) into fields
    delimited by the 0xAE terminator.

    Trailing all-zero fields are dropped.
    """
    parts = data.split(bytes([FIELD_TERMINATOR]))
    result: list[bytes] = []
    for part in parts:
        if any(b != 0 for b in part):
            result.append(part)
    return result
