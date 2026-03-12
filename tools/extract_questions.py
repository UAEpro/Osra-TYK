#!/usr/bin/env python3
"""
Extract questions from TYK question DLLs into JSON files.

Reads QUESTION resources from NE-format DLLs, decodes the Sakhr Arabic
encoding, and writes structured JSON for each question set.

Usage:
    python -m tools.extract_questions          # from repo root
    python tools/extract_questions.py          # direct invocation
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

# Ensure the repo root is on sys.path so we can import sibling modules
REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT))

from tools.ne_parser import NEParser
from tools.sakhr_decode import decode_sakhr, split_fields

# ── Configuration ─────────────────────────────────────────────────────

TYK_DIR = REPO_ROOT / "TYK"
OUTPUT_DIR = REPO_ROOT / "tyk-clone" / "data"

# Question DLL sets and their output files
QUESTION_SETS: list[dict[str, Any]] = [
    {
        "output": "questions_mcl1.json",
        "type": "multiple_choice",
        "level": 1,
        "dlls": ["MCL1S1.DLL", "MCL1S2.DLL", "MCL1S3.DLL"],
    },
    {
        "output": "questions_mcl2.json",
        "type": "multiple_choice",
        "level": 2,
        "dlls": ["MCL2S1.DLL", "MCL2S2.DLL"],
    },
    {
        "output": "questions_tfl1.json",
        "type": "true_false",
        "level": 1,
        "dlls": ["TFL1S1.DLL", "TFL1S2.DLL"],
    },
    {
        "output": "questions_tfl2.json",
        "type": "true_false",
        "level": 2,
        "dlls": ["TFL2S1.DLL", "TFL2S2.DLL"],
    },
]

# ── Field merging helpers ─────────────────────────────────────────────


def _merge_mcl_fields(raw_fields: list[bytes]) -> tuple[str, list[str]]:
    """
    Merge MCL (multiple-choice) fields into (question, [answer1, answer2, answer3]).

    Normal format: 4 fields (Q + 3 answers).
    Overflow:      5 fields — one field was split by a line-wrap 0xAE.
    Special:       2 fields — answers are null-separated in field 2.
    """
    decoded = [decode_sakhr(f) for f in raw_fields]
    n = len(decoded)

    if n == 4:
        # Normal case
        return decoded[0], decoded[1:]

    if n == 2:
        # Special case: all answers are in the second field,
        # separated by null bytes within the raw data.
        question = decoded[0]
        # Split the raw answer field by null bytes
        answer_parts = raw_fields[1].split(b"\x00")
        answers = [decode_sakhr(p) for p in answer_parts if any(b != 0 for b in p)]
        # Remove empty strings
        answers = [a for a in answers if a.strip()]
        return question, answers

    if n == 5:
        # Overflow: need to figure out where the split happened.
        # Strategy: try merging F0+F1 (question overflow) first.
        # If the merged question contains a question mark or colon at the end,
        # that's likely correct.
        merged_q = decoded[0] + " " + decoded[1]
        # Check if merging first two gives a question ending in ? or :
        q_end_chars = {"?", ":", "\u061F"}  # ASCII ?, colon, Arabic ?
        last_non_space = merged_q.rstrip()[-1] if merged_q.strip() else ""

        if last_non_space in q_end_chars:
            return merged_q, decoded[2:]

        # Try merging F3+F4 (answer overflow) — the last answer got split
        merged_a3 = decoded[3] + " " + decoded[4]
        candidate_q = decoded[0]
        candidate_answers = [decoded[1], decoded[2], merged_a3]

        # Check if F0 ends with question mark/colon
        f0_end = candidate_q.rstrip()[-1] if candidate_q.strip() else ""
        if f0_end in q_end_chars:
            return candidate_q, candidate_answers

        # Try merging F2+F3 (middle answer overflow)
        merged_a2 = decoded[2] + " " + decoded[3]
        candidate_answers2 = [decoded[1], merged_a2, decoded[4]]

        # Default: try question overflow (merge F0+F1)
        return merged_q, decoded[2:]

    if n >= 6:
        # Very rare — merge everything between first and last 3 as question
        question = " ".join(decoded[: n - 3])
        answers = decoded[n - 3 :]
        return question, answers

    # n == 3: treat as Q + 2 answers (shouldn't happen for MCL, but handle)
    return decoded[0], decoded[1:]


def _merge_tfl_fields(raw_fields: list[bytes]) -> tuple[str, str]:
    """
    Merge TFL (true/false) fields into (question, answer).

    Normal format: 2 fields (Q + "صواب"/"خطأ").
    Overflow:      3+ fields — question was split by line-wrap 0xAE.
    The last field is always the answer ("صواب" or "خطأ").
    """
    decoded = [decode_sakhr(f) for f in raw_fields]

    if len(decoded) == 2:
        return decoded[0], decoded[1]

    # Last field is the answer; everything before is the question
    answer = decoded[-1]
    question = " ".join(decoded[:-1])
    return question, answer


# ── Extraction ────────────────────────────────────────────────────────


def extract_mcl(dll_path: Path) -> list[dict[str, Any]]:
    """Extract multiple-choice questions from a single DLL."""
    parser = NEParser(dll_path)
    resources = parser.get_resources("QUESTION")
    questions = []
    previous_category = 10

    for res in resources:
        data = res.data
        category = data[2] if len(data) > 2 else 0
        if category <= 0:
            category = previous_category
        else:
            previous_category = category
        raw_fields = split_fields(data[3:])
        question_text, answers = _merge_mcl_fields(raw_fields)

        questions.append(
            {
                "id": res.resource_name,
                "source": dll_path.name,
                "category": category,
                "question": question_text.strip(),
                "answers": [a.strip() for a in answers],
                "correct": 1,  # correct answer is always the first one
            }
        )

    return questions


def extract_tfl(dll_path: Path) -> list[dict[str, Any]]:
    """Extract true/false questions from a single DLL."""
    parser = NEParser(dll_path)
    resources = parser.get_resources("QUESTION")
    questions = []
    previous_category = 10

    for res in resources:
        data = res.data
        category = data[2] if len(data) > 2 else 0
        if category <= 0:
            category = previous_category
        else:
            previous_category = category
        raw_fields = split_fields(data[3:])
        question_text, answer_text = _merge_tfl_fields(raw_fields)

        # Determine correct answer: "صواب" = true (1), "خطأ" = false (2)
        answer_stripped = answer_text.strip()
        if answer_stripped == "\u0635\u0648\u0627\u0628":  # صواب
            correct = 1
        elif answer_stripped == "\u062E\u0637\u0623":  # خطأ
            correct = 2
        else:
            # Fallback: keep the text as-is
            correct = 1

        questions.append(
            {
                "id": res.resource_name,
                "source": dll_path.name,
                "category": category,
                "question": question_text.strip(),
                "answers": ["\u0635\u0648\u0627\u0628", "\u062E\u0637\u0623"],  # صواب، خطأ
                "correct": correct,
            }
        )

    return questions


def process_question_set(qset: dict[str, Any]) -> dict[str, Any]:
    """Process a question set (multiple DLLs) and return the JSON structure."""
    all_questions: list[dict[str, Any]] = []
    is_mcl = qset["type"] == "multiple_choice"

    for dll_name in qset["dlls"]:
        dll_path = TYK_DIR / dll_name
        if not dll_path.exists():
            print(f"  WARNING: {dll_path} not found, skipping")
            continue

        if is_mcl:
            questions = extract_mcl(dll_path)
        else:
            questions = extract_tfl(dll_path)

        print(f"  {dll_name}: {len(questions)} questions extracted")
        all_questions.extend(questions)

    return {
        "type": qset["type"],
        "level": qset["level"],
        "count": len(all_questions),
        "questions": all_questions,
    }


# ── Main ──────────────────────────────────────────────────────────────


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    total_questions = 0
    all_outputs: list[tuple[str, dict[str, Any]]] = []

    for qset in QUESTION_SETS:
        print(f"\nProcessing {qset['output']}:")
        result = process_question_set(qset)
        total_questions += result["count"]

        output_path = OUTPUT_DIR / qset["output"]
        with open(output_path, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)
        print(f"  -> Wrote {result['count']} questions to {output_path}")
        all_outputs.append((qset["output"], result))

    print(f"\n{'='*60}")
    print(f"Total questions extracted: {total_questions}")
    print(f"{'='*60}")

    # Print first 5 questions from each file for verification
    for filename, result in all_outputs:
        print(f"\n--- Sample from {filename} ({result['type']}, level {result['level']}) ---")
        for q in result["questions"][:5]:
            print(f"  [{q['id']}] {q['question']}")
            if result["type"] == "multiple_choice":
                for i, a in enumerate(q["answers"], 1):
                    marker = " *" if i == q["correct"] else ""
                    print(f"    {i}. {a}{marker}")
            else:
                correct_label = "صواب" if q["correct"] == 1 else "خطأ"
                print(f"    Answer: {correct_label}")
            print()

    # Check for any unknown byte placeholders
    print("\n--- Checking for unmapped bytes ---")
    unknown_found = False
    for filename, result in all_outputs:
        for q in result["questions"]:
            for field in [q["question"]] + q["answers"]:
                if "[" in field and "]" in field:
                    # Check if it's a hex placeholder like [XX]
                    import re
                    matches = re.findall(r"\[[0-9A-F]{2}\]", field)
                    if matches:
                        print(f"  {filename} {q['id']}: {matches} in: {field[:80]}")
                        unknown_found = True
    if not unknown_found:
        print("  None found! All bytes decoded successfully.")


if __name__ == "__main__":
    main()
