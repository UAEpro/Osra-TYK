# TYK "Test Your Knowledge" — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a 1:1 web-based clone of the 1994 Sakhr Arabic trivia maze game "Test Your Knowledge" that runs in any browser.

**Architecture:** Single-page HTML/CSS/JS app with no frameworks. Python scripts extract assets from original 16-bit NE DLLs. All game data (questions, sprites, audio) loaded as static files.

**Tech Stack:** Vanilla HTML/CSS/JS, Canvas API for maze rendering, Web Audio API for sound, Python 3 for asset extraction.

---

## Phase 1: Asset Extraction

### Task 1: NE Resource Extractor — Core Parser

**Files:**
- Create: `tools/ne_parser.py`

**Step 1: Write the NE header parser**

```python
#!/usr/bin/env python3
"""Parse 16-bit Windows NE (New Executable) files and extract resources."""

import struct
import os

class NEParser:
    def __init__(self, filepath):
        self.filepath = filepath
        with open(filepath, 'rb') as f:
            self.data = f.read()
        self._parse()

    def _parse(self):
        # MZ header - get NE offset at 0x3C
        if self.data[0:2] != b'MZ':
            raise ValueError("Not a valid MZ executable")
        self.ne_offset = struct.unpack_from('<I', self.data, 0x3C)[0]

        # NE header
        if self.data[self.ne_offset:self.ne_offset+2] != b'NE':
            raise ValueError("Not a valid NE executable")

        ne = self.ne_offset
        self.num_segments = struct.unpack_from('<H', self.data, ne + 0x1C)[0]
        self.res_table_off = struct.unpack_from('<H', self.data, ne + 0x24)[0] + ne
        self.resident_name_off = struct.unpack_from('<H', self.data, ne + 0x26)[0] + ne

        # Parse resource table
        self.resources = {}
        self._parse_resource_table()

    def _parse_resource_table(self):
        pos = self.res_table_off
        self.shift_count = struct.unpack_from('<H', self.data, pos)[0]
        pos += 2
        shift = self.shift_count  # offset/size multiplier = 1 << shift

        while True:
            type_id = struct.unpack_from('<H', self.data, pos)[0]
            if type_id == 0:
                break
            count = struct.unpack_from('<H', self.data, pos + 2)[0]
            pos += 8  # type_id(2) + count(2) + reserved(4)

            # Resolve type name
            if type_id & 0x8000:
                type_name = self._builtin_type(type_id & 0x7FFF)
            else:
                type_name = self._read_res_name(self.res_table_off + type_id)

            if type_name not in self.resources:
                self.resources[type_name] = []

            for _ in range(count):
                offset = struct.unpack_from('<H', self.data, pos)[0] << shift
                length = struct.unpack_from('<H', self.data, pos + 2)[0] << shift
                flags = struct.unpack_from('<H', self.data, pos + 4)[0]
                res_id = struct.unpack_from('<H', self.data, pos + 6)[0]
                pos += 12

                if res_id & 0x8000:
                    name = str(res_id & 0x7FFF)
                else:
                    name = self._read_res_name(self.res_table_off + res_id)

                self.resources[type_name].append({
                    'name': name,
                    'offset': offset,
                    'length': length,
                    'flags': flags,
                    'data': self.data[offset:offset+length]
                })

    def _read_res_name(self, offset):
        length = self.data[offset]
        return self.data[offset+1:offset+1+length].decode('ascii', errors='replace')

    def _builtin_type(self, type_num):
        types = {
            1: 'CURSOR', 2: 'BITMAP', 3: 'ICON', 4: 'MENU',
            5: 'DIALOG', 6: 'STRING', 7: 'FONTDIR', 8: 'FONT',
            9: 'ACCELERATOR', 10: 'RCDATA', 12: 'GROUP_CURSOR',
            14: 'GROUP_ICON', 16: 'VERSION'
        }
        return types.get(type_num, f'UNKNOWN_{type_num}')

    def get_resources(self, type_name):
        return self.resources.get(type_name, [])

    def list_types(self):
        return {t: len(r) for t, r in self.resources.items()}
```

**Step 2: Run it on all DLLs to verify**

```bash
cd /Users/majedalateibi/code/osra
python3 -c "
from tools.ne_parser import NEParser
for f in ['TYK/MCL1S1.DLL','TYK/MUSIC1.DLL','TYK/CHDOORS.DLL','TYK/MAZE.DLL','TYK/INTRFACE.DLL']:
    ne = NEParser(f)
    print(f'{f}: {ne.list_types()}')
"
```

Expected: Each DLL prints its resource types and counts (QUESTION:537, WAVE:8, BITMAP:140, etc.)

**Step 3: Commit**

```bash
git add tools/ne_parser.py
git commit -m "feat: add NE resource parser for 16-bit Windows DLLs"
```

---

### Task 2: Extract Bitmaps from DLLs

**Files:**
- Create: `tools/extract_bitmaps.py`

**Step 1: Write bitmap extractor**

The bitmaps in NE resources are stored as DIB (Device Independent Bitmap) data without the BMP file header. We need to add a 14-byte BITMAPFILEHEADER to make valid BMP files, then convert to PNG.

```python
#!/usr/bin/env python3
"""Extract bitmap resources from NE DLLs and save as PNG."""

import struct
import os
import subprocess
from ne_parser import NEParser

# DLLs containing bitmaps and their output subdirectories
BITMAP_DLLS = {
    'CHDOORS.DLL': 'sprites',      # Boy walking, doors, cracks, main frames
    'MAZE.DLL': 'maze',            # Maze backgrounds
    'ANIMATE.DLL': 'categories',   # Category animations
    'INTRFACE.DLL': 'ui',          # UI elements
    'MAZELOGO.DLL': 'logo',        # Logo screen
    'EVALUATE.DLL': 'ui',          # Evaluation screen
    'DEFRESA.DLL': 'ui',           # Default resources
}

def dib_to_bmp(dib_data):
    """Convert DIB data to BMP file by adding BITMAPFILEHEADER."""
    # Parse BITMAPINFOHEADER to get image dimensions and color table size
    header_size = struct.unpack_from('<I', dib_data, 0)[0]
    width = struct.unpack_from('<i', dib_data, 4)[0]
    height = struct.unpack_from('<i', dib_data, 8)[0]
    bpp = struct.unpack_from('<H', dib_data, 14)[0]
    compression = struct.unpack_from('<I', dib_data, 16)[0]
    colors_used = struct.unpack_from('<I', dib_data, 32)[0]

    # Calculate color table size
    if colors_used == 0 and bpp <= 8:
        colors_used = 1 << bpp
    color_table_size = colors_used * 4  # RGBQUAD is 4 bytes

    # BMP file header
    pixel_offset = 14 + header_size + color_table_size
    file_size = pixel_offset + len(dib_data) - header_size - color_table_size
    bmp_header = struct.pack('<2sIHHI', b'BM', 14 + len(dib_data), 0, 0, pixel_offset)

    return bmp_header + dib_data

def extract_bitmaps(tyk_dir, output_dir):
    """Extract all bitmaps from DLLs."""
    os.makedirs(output_dir, exist_ok=True)

    for dll_name, subdir in BITMAP_DLLS.items():
        dll_path = os.path.join(tyk_dir, dll_name)
        if not os.path.exists(dll_path):
            print(f"  Skipping {dll_name} (not found)")
            continue

        out_subdir = os.path.join(output_dir, subdir)
        os.makedirs(out_subdir, exist_ok=True)

        ne = NEParser(dll_path)
        bitmaps = ne.get_resources('BITMAP')
        print(f"  {dll_name}: {len(bitmaps)} bitmaps")

        for res in bitmaps:
            name = res['name'].lower()
            bmp_data = dib_to_bmp(res['data'])
            bmp_path = os.path.join(out_subdir, f'{name}.bmp')
            with open(bmp_path, 'wb') as f:
                f.write(bmp_data)

            # Convert to PNG using sips (macOS) or ImageMagick
            png_path = os.path.join(out_subdir, f'{name}.png')
            try:
                subprocess.run(['sips', '-s', 'format', 'png', bmp_path,
                              '--out', png_path],
                             capture_output=True, check=True)
                os.remove(bmp_path)  # Remove BMP after PNG conversion
            except (subprocess.CalledProcessError, FileNotFoundError):
                print(f"    Warning: Could not convert {name}.bmp to PNG")

if __name__ == '__main__':
    tyk_dir = os.path.join(os.path.dirname(__file__), '..', 'TYK')
    output_dir = os.path.join(os.path.dirname(__file__), '..', 'tyk-clone', 'assets')
    extract_bitmaps(tyk_dir, output_dir)
    print("Done.")
```

**Step 2: Run and verify**

```bash
cd /Users/majedalateibi/code/osra
python3 tools/extract_bitmaps.py
ls -la tyk-clone/assets/sprites/ | head -20
ls -la tyk-clone/assets/ui/ | head -20
ls -la tyk-clone/assets/maze/ | head -5
```

Expected: PNG files in sprites/, ui/, maze/, categories/, logo/ directories.

**Step 3: Also copy the standalone BMP files**

```bash
cd /Users/majedalateibi/code/osra
mkdir -p tyk-clone/assets/ui
for f in TYK/BOOK.BMP TYK/FACE.BMP TYK/PIC1.BMP TYK/TIME.BMP TYK/W_CARD.BMP; do
    name=$(basename "$f" .BMP | tr 'A-Z' 'a-z')
    sips -s format png "$f" --out "tyk-clone/assets/ui/${name}.png"
done
```

**Step 4: Commit**

```bash
git add tools/extract_bitmaps.py tyk-clone/assets/
git commit -m "feat: extract bitmap assets from original DLLs"
```

---

### Task 3: Extract Audio from DLLs

**Files:**
- Create: `tools/extract_audio.py`

**Step 1: Write audio extractor**

WAV resources are stored as raw RIFF/WAV data inside the DLLs. We just need to extract and save them.

```python
#!/usr/bin/env python3
"""Extract WAV audio resources from NE DLLs."""

import os
from ne_parser import NEParser

AUDIO_DLLS = ['MUSIC1.DLL', 'MUSIC2.DLL', 'MAZELOGO.DLL']

def extract_audio(tyk_dir, output_dir):
    os.makedirs(output_dir, exist_ok=True)

    for dll_name in AUDIO_DLLS:
        dll_path = os.path.join(tyk_dir, dll_name)
        if not os.path.exists(dll_path):
            print(f"  Skipping {dll_name} (not found)")
            continue

        ne = NEParser(dll_path)
        waves = ne.get_resources('WAVE')
        print(f"  {dll_name}: {len(waves)} WAV resources")

        for res in waves:
            name = res['name'].lower()
            wav_path = os.path.join(output_dir, f'{name}.wav')
            with open(wav_path, 'wb') as f:
                f.write(res['data'])
            print(f"    Saved {name}.wav ({len(res['data'])} bytes)")

if __name__ == '__main__':
    tyk_dir = os.path.join(os.path.dirname(__file__), '..', 'TYK')
    output_dir = os.path.join(os.path.dirname(__file__), '..', 'tyk-clone', 'assets', 'audio')
    extract_audio(tyk_dir, output_dir)
    print("Done.")
```

**Step 2: Run and verify**

```bash
cd /Users/majedalateibi/code/osra
python3 tools/extract_audio.py
file tyk-clone/assets/audio/*.wav | head -10
```

Expected: WAV files (RIFF, PCM, mono, 11025 Hz, 8-bit)

**Step 3: Commit**

```bash
git add tools/extract_audio.py tyk-clone/assets/audio/
git commit -m "feat: extract WAV audio from original DLLs"
```

---

### Task 4: Extract Questions from DLLs

**Files:**
- Create: `tools/extract_questions.py`
- Create: `tools/sakhr_decode.py`

**Step 1: Write Sakhr decoder**

```python
#!/usr/bin/env python3
"""Decode Sakhr proprietary Arabic encoding to Unicode."""

# Sakhr byte -> Unicode mapping (derived from empirical analysis)
SAKHR_TO_UNICODE = {
    # Arabic letters
    0xAB: '\u0627',  # ا alef
    0xA7: '\u0623',  # أ alef+hamza above
    0xA9: '\u0625',  # إ alef+hamza below
    0xA5: '\u0622',  # آ alef+madda
    0xA8: '\u0624',  # ؤ waw+hamza
    0xAA: '\u0626',  # ئ yaa+hamza
    0xAC: '\u0628',  # ب ba
    0xAD: '\u0629',  # ة taa marbuta
    0x9D: '\u0644\u0627',  # لا lam-alef ligature
    0xE0: '\u062A',  # ت ta
    0xE1: '\u062B',  # ث tha
    0xE2: '\u062C',  # ج jeem
    0xE3: '\u062D',  # ح haa
    0xE4: '\u062E',  # خ khaa
    0xE5: '\u062F',  # د dal
    0xE6: '\u0630',  # ذ thal
    0xE7: '\u0631',  # ر ra
    0xE8: '\u0632',  # ز zain
    0xE9: '\u0633',  # س seen
    0xEA: '\u0634',  # ش sheen
    0xEB: '\u0635',  # ص sad
    0xEC: '\u0636',  # ض dad
    0xED: '\u0637',  # ط tah
    0xEE: '\u0638',  # ظ zah
    0xEF: '\u0639',  # ع ain
    0xF0: '\u063A',  # غ ghain
    0xF1: '\u0641',  # ف fa
    0xF2: '\u0642',  # ق qaf
    0xF3: '\u0643',  # ك kaf
    0xF4: '\u0644',  # ل lam
    0xF5: '\u0645',  # م meem
    0xF6: '\u0646',  # ن noon
    0xF7: '\u0647',  # ه heh
    0xF9: '\u0648',  # و waw
    0xFA: '\u0649',  # ى alef maqsura
    0xFB: '\u064A',  # ي ya
    # Diacritics
    0x84: '\u064E',  # فتحة fatha
    0x85: '\u064F',  # ضمة damma
    0x86: '\u0650',  # كسرة kasra
    0x87: '\u064B',  # تنوين فتح tanwin fath
    0x88: '\u064C',  # تنوين ضم tanwin damm
    0x89: '\u064D',  # تنوين كسر tanwin kasr
    0x8A: '\u0651',  # شدة shadda
    0x8B: '\u0652',  # سكون sukun
    # Arabic punctuation
    0x3F: '\u061F',  # ؟ Arabic question mark
    0xA1: '\u060C',  # ، Arabic comma
    0xA2: '\u061B',  # ؛ Arabic semicolon
    # Standard ASCII (digits, Latin, punctuation)
    0x20: ' ',
    0x21: '!',
    0x22: '"',
    0x28: '(',
    0x29: ')',
    0x2C: ',',
    0x2D: '-',
    0x2E: '.',
    0x2F: '/',
    0x3A: ':',
}
# Add digits 0-9
for i in range(10):
    SAKHR_TO_UNICODE[0x30 + i] = chr(0x30 + i)
# Add uppercase Latin A-Z
for i in range(26):
    SAKHR_TO_UNICODE[0x41 + i] = chr(0x41 + i)
# Add lowercase Latin a-z
for i in range(26):
    SAKHR_TO_UNICODE[0x61 + i] = chr(0x61 + i)

def decode_sakhr(data):
    """Decode Sakhr-encoded bytes to Unicode string.
    Text is stored in visual RTL order, so we reverse to get logical order."""
    chars = []
    for b in data:
        if b == 0x00 or b == 0xAE:  # null terminator or field terminator
            break
        ch = SAKHR_TO_UNICODE.get(b)
        if ch:
            chars.append(ch)
        elif b > 0x20:
            chars.append(f'[{b:02X}]')  # placeholder for unknown bytes
    # Text is in visual RTL order — reverse to logical order
    result = ''.join(chars)
    return result[::-1]
```

**Step 2: Write question extractor**

```python
#!/usr/bin/env python3
"""Extract questions from MCL/TFL DLLs into JSON."""

import json
import os
import struct
from ne_parser import NEParser
from sakhr_decode import decode_sakhr

# Question DLL sets
QUESTION_SETS = {
    'questions_mcl1': {
        'type': 'multiple_choice',
        'level': 1,
        'dlls': ['MCL1S1.DLL', 'MCL1S2.DLL', 'MCL1S3.DLL'],
    },
    'questions_mcl2': {
        'type': 'multiple_choice',
        'level': 2,
        'dlls': ['MCL2S1.DLL', 'MCL2S2.DLL'],
    },
    'questions_tfl1': {
        'type': 'true_false',
        'level': 1,
        'dlls': ['TFL1S1.DLL', 'TFL1S2.DLL'],
    },
    'questions_tfl2': {
        'type': 'true_false',
        'level': 2,
        'dlls': ['TFL2S1.DLL', 'TFL2S2.DLL'],
    },
}

def parse_question_resource(data, q_type):
    """Parse a 512-byte question resource block.
    Format:
      byte 0: always 0x01
      byte 1: category/topic index (1-9)
      byte 2: correct answer index (1-based) for MCL, or 1/2 for T/F
      byte 3+: null-terminated fields separated by 0xAE terminator
        - Field 1: question text
        - Field 2: answer 1 (or True text)
        - Field 3: answer 2 (or False text)
        - Field 4: answer 3 (MCL only)
    """
    if len(data) < 10:
        return None

    # Header bytes
    correct_answer = data[2]

    # Parse fields — split on 0xAE terminator
    fields = []
    field_start = 3
    for i in range(3, min(len(data), 512)):
        if data[i] == 0xAE or data[i] == 0x00:
            if i > field_start:
                field_data = data[field_start:i]
                fields.append(decode_sakhr(field_data))
            field_start = i + 1
            if data[i] == 0x00 and (i + 1 >= len(data) or data[i+1] == 0x00):
                break

    if not fields:
        return None

    question = {
        'question': fields[0] if len(fields) > 0 else '',
        'correct': correct_answer,
    }

    if q_type == 'multiple_choice':
        question['answers'] = fields[1:4] if len(fields) >= 4 else fields[1:]
    else:
        question['answers'] = fields[1:3] if len(fields) >= 3 else fields[1:]

    return question

def extract_questions(tyk_dir, output_dir):
    os.makedirs(output_dir, exist_ok=True)

    for set_name, config in QUESTION_SETS.items():
        all_questions = []

        for dll_name in config['dlls']:
            dll_path = os.path.join(tyk_dir, dll_name)
            if not os.path.exists(dll_path):
                print(f"  Skipping {dll_name} (not found)")
                continue

            ne = NEParser(dll_path)
            q_resources = ne.get_resources('QUESTION')
            print(f"  {dll_name}: {len(q_resources)} questions")

            for res in q_resources:
                q = parse_question_resource(res['data'], config['type'])
                if q:
                    q['id'] = res['name']
                    q['source'] = dll_name
                    all_questions.append(q)

        out_path = os.path.join(output_dir, f'{set_name}.json')
        with open(out_path, 'w', encoding='utf-8') as f:
            json.dump({
                'type': config['type'],
                'level': config['level'],
                'count': len(all_questions),
                'questions': all_questions,
            }, f, ensure_ascii=False, indent=2)
        print(f"  Saved {set_name}.json ({len(all_questions)} questions)")

if __name__ == '__main__':
    tyk_dir = os.path.join(os.path.dirname(__file__), '..', 'TYK')
    output_dir = os.path.join(os.path.dirname(__file__), '..', 'tyk-clone', 'data')
    extract_questions(tyk_dir, output_dir)
    print("Done.")
```

**Step 3: Run and verify sample questions**

```bash
cd /Users/majedalateibi/code/osra
python3 tools/extract_questions.py
python3 -c "
import json
with open('tyk-clone/data/questions_mcl1.json', encoding='utf-8') as f:
    d = json.load(f)
print(f'Total: {d[\"count\"]} questions')
for q in d['questions'][:5]:
    print(f'  Q: {q[\"question\"]}')
    for i, a in enumerate(q.get('answers', []), 1):
        marker = '✓' if i == q['correct'] else ' '
        print(f'    {marker} {i}. {a}')
"
```

Expected: Arabic questions printed correctly with answers.

**Step 4: Commit**

```bash
git add tools/sakhr_decode.py tools/extract_questions.py tyk-clone/data/
git commit -m "feat: extract Arabic questions from original DLLs with Sakhr decoding"
```

---

### Task 5: Extract Maze Door Layout

**Files:**
- Create: `tools/extract_maze.py`

**Step 1: Write maze layout extractor**

```python
#!/usr/bin/env python3
"""Extract maze door positions and layout from MAZE.DLL."""

import json
import os
import struct
from ne_parser import NEParser

def parse_door_resource(data):
    """Parse a DOOR resource (512 bytes) containing door position data.
    Structure contains x, y coordinates, width, height, and door parameters."""
    if len(data) < 16:
        return None
    # Door data appears to be structured as int16 pairs
    values = []
    for i in range(0, min(len(data), 64), 2):
        val = struct.unpack_from('<h', data, i)[0]
        values.append(val)
    return values

def extract_maze(tyk_dir, output_dir):
    os.makedirs(output_dir, exist_ok=True)

    dll_path = os.path.join(tyk_dir, 'MAZE.DLL')
    ne = NEParser(dll_path)

    # Extract door positions
    doors = ne.get_resources('DOOR')
    print(f"  MAZE.DLL: {len(doors)} door resources")

    maze_data = {'doors': [], 'ini': None}

    for res in doors:
        name = res['name']
        values = parse_door_resource(res['data'])

        if name == 'M1_INI':
            maze_data['ini'] = {'name': name, 'data': values}
        else:
            # Parse name: M1_Q1A, M1_Q1B, etc.
            maze_data['doors'].append({
                'name': name,
                'data': values,
                'raw_hex': res['data'][:32].hex()
            })

    out_path = os.path.join(output_dir, 'maze_layout.json')
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(maze_data, f, indent=2)
    print(f"  Saved maze_layout.json ({len(maze_data['doors'])} doors)")

if __name__ == '__main__':
    tyk_dir = os.path.join(os.path.dirname(__file__), '..', 'TYK')
    output_dir = os.path.join(os.path.dirname(__file__), '..', 'tyk-clone', 'data')
    extract_maze(tyk_dir, output_dir)
    print("Done.")
```

**Step 2: Run and verify**

```bash
cd /Users/majedalateibi/code/osra
python3 tools/extract_maze.py
python3 -c "
import json
with open('tyk-clone/data/maze_layout.json') as f:
    d = json.load(f)
print(f'Doors: {len(d[\"doors\"])}')
print(f'First door: {d[\"doors\"][0]}')
"
```

**Step 3: Commit**

```bash
git add tools/extract_maze.py tyk-clone/data/maze_layout.json
git commit -m "feat: extract maze door layout from MAZE.DLL"
```

---

## Phase 2: Web App Foundation

### Task 6: HTML Shell and Win3.1 CSS

**Files:**
- Create: `tyk-clone/index.html`
- Create: `tyk-clone/css/style.css`

**Step 1: Create the HTML shell**

```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>اختبر معلوماتك - Test Your Knowledge</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
    <div id="game-container">
        <!-- LOGO screen -->
        <div id="screen-logo" class="screen active">
            <div class="win-window">
                <div class="win-titlebar">Test Your Knowledge</div>
                <div class="win-content" id="logo-content"></div>
            </div>
        </div>

        <!-- SETTINGS screen -->
        <div id="screen-settings" class="screen">
            <div class="win-window">
                <div class="win-titlebar">إعدادات اللعبة</div>
                <div class="win-content" id="settings-content"></div>
            </div>
        </div>

        <!-- COIN TOSS screen -->
        <div id="screen-toss" class="screen">
            <div class="win-window">
                <div class="win-titlebar">القرعة</div>
                <div class="win-content" id="toss-content"></div>
            </div>
        </div>

        <!-- MAZE screen -->
        <div id="screen-maze" class="screen">
            <canvas id="maze-canvas"></canvas>
            <div id="maze-hud">
                <div id="hud-player1" class="hud-score"></div>
                <div id="hud-timer"></div>
                <div id="hud-player2" class="hud-score"></div>
            </div>
        </div>

        <!-- QUESTION popup -->
        <div id="screen-question" class="screen overlay">
            <div class="win-window question-window">
                <div class="win-titlebar" id="question-category"></div>
                <div class="win-content">
                    <div id="question-text"></div>
                    <div id="question-answers"></div>
                    <div id="question-image"></div>
                </div>
            </div>
        </div>

        <!-- GAME OVER screen -->
        <div id="screen-gameover" class="screen">
            <div class="win-window">
                <div class="win-titlebar">انتهت اللعبة</div>
                <div class="win-content" id="gameover-content"></div>
            </div>
        </div>

        <!-- EVALUATION screen -->
        <div id="screen-eval" class="screen">
            <div class="win-window">
                <div class="win-titlebar">النتائج</div>
                <div class="win-content" id="eval-content"></div>
            </div>
        </div>
    </div>

    <script src="js/arabic.js"></script>
    <script src="js/audio.js"></script>
    <script src="js/questions.js"></script>
    <script src="js/maze.js"></script>
    <script src="js/game.js"></script>
</body>
</html>
```

**Step 2: Create Win3.1-faithful CSS**

```css
/* Win3.1 faithful styling */
@font-face {
    font-family: 'Win31';
    src: local('MS Sans Serif'), local('Tahoma'), local('Arial');
}

* { margin: 0; padding: 0; box-sizing: border-box; }

body {
    background: #008080;  /* Win3.1 teal desktop */
    font-family: 'Win31', 'Tahoma', 'Arial', sans-serif;
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 100vh;
    direction: rtl;
}

#game-container {
    width: 640px;
    height: 480px;
    position: relative;
    background: #C0C0C0;
    border: 2px outset #FFFFFF;
}

/* Screens */
.screen { display: none; position: absolute; inset: 0; }
.screen.active { display: flex; justify-content: center; align-items: center; }
.screen.overlay { background: rgba(0,0,0,0.5); z-index: 10; }

/* Win3.1 Window */
.win-window {
    background: #C0C0C0;
    border: 2px outset #FFFFFF;
    box-shadow: 1px 1px 0 #000;
    max-width: 100%;
    max-height: 100%;
}

.win-titlebar {
    background: #000080;
    color: #FFFFFF;
    font-size: 12px;
    font-weight: bold;
    padding: 2px 4px;
    text-align: center;
    font-family: 'Win31', 'Tahoma', sans-serif;
}

.win-content {
    padding: 8px;
}

/* Win3.1 Buttons */
.win-btn {
    background: #C0C0C0;
    border: 2px outset #FFFFFF;
    padding: 4px 16px;
    font-family: 'Win31', 'Tahoma', sans-serif;
    font-size: 12px;
    cursor: pointer;
    min-width: 75px;
    text-align: center;
}
.win-btn:active {
    border-style: inset;
}
.win-btn.selected {
    border-style: inset;
    background: #A0A0A0;
}

/* Win3.1 Sunken panel */
.win-sunken {
    border: 2px inset #FFFFFF;
    background: #FFFFFF;
    padding: 4px;
}

/* Win3.1 Raised panel */
.win-raised {
    border: 2px outset #FFFFFF;
    padding: 4px;
}

/* Settings screen */
.settings-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 6px 0;
    padding: 4px;
}
.settings-icon {
    width: 140px;
    height: auto;
    image-rendering: pixelated;
}
.settings-options {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
}

/* Category buttons */
.cat-btn {
    width: 60px;
    height: 40px;
    image-rendering: pixelated;
    cursor: pointer;
    border: 2px outset #FFFFFF;
}
.cat-btn.selected {
    border-style: inset;
}

/* Question screen */
.question-window { width: 500px; }
#question-text {
    font-size: 16px;
    padding: 12px;
    text-align: center;
    border: 2px inset #FFFFFF;
    background: #FFFFFF;
    margin-bottom: 8px;
    line-height: 1.6;
}
#question-answers {
    display: flex;
    flex-direction: column;
    gap: 4px;
}
.answer-btn {
    background: #C0C0C0;
    border: 2px outset #FFFFFF;
    padding: 8px;
    font-size: 14px;
    cursor: pointer;
    text-align: right;
}
.answer-btn:hover { background: #D0D0D0; }
.answer-btn.correct { background: #00AA00; color: white; }
.answer-btn.wrong { background: #AA0000; color: white; }

/* HUD */
#maze-hud {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 40px;
    background: #C0C0C0;
    border-top: 2px outset #FFFFFF;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 8px;
    font-size: 14px;
    font-weight: bold;
}
.hud-score {
    border: 2px inset #FFFFFF;
    padding: 2px 8px;
    background: #FFFFFF;
    min-width: 120px;
    text-align: center;
}
#hud-timer {
    font-size: 18px;
    color: #AA0000;
}

/* Maze canvas */
#maze-canvas {
    display: block;
    image-rendering: pixelated;
}

/* Evaluation */
.eval-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
}
.eval-table td, .eval-table th {
    border: 1px solid #808080;
    padding: 4px;
    text-align: center;
}
.eval-table th {
    background: #000080;
    color: white;
}

/* Logo */
#logo-content {
    text-align: center;
    padding: 20px;
}
#logo-content img {
    image-rendering: pixelated;
    max-width: 100%;
}
```

**Step 3: Verify the HTML loads**

Open `tyk-clone/index.html` in browser — should show teal background with grey container.

**Step 4: Commit**

```bash
git add tyk-clone/index.html tyk-clone/css/style.css
git commit -m "feat: add HTML shell and Win3.1-faithful CSS"
```

---

### Task 7: Audio Manager

**Files:**
- Create: `tyk-clone/js/audio.js`

**Step 1: Write audio manager**

```javascript
/**
 * Audio manager - loads and plays WAV sound effects.
 */
const AudioManager = {
    context: null,
    buffers: {},
    enabled: true,

    sounds: {
        mopen: 'assets/audio/mopen.wav',
        mslam: 'assets/audio/mslam.wav',
        dopen: 'assets/audio/dopen.wav',
        crack: 'assets/audio/crack.wav',
        pass: 'assets/audio/pass.wav',
        knock: 'assets/audio/knock.wav',
        click: 'assets/audio/click.wav',
        logo: 'assets/audio/to.wav',
    },

    async init() {
        this.context = new (window.AudioContext || window.webkitAudioContext)();
        const loads = Object.entries(this.sounds).map(async ([name, path]) => {
            try {
                const resp = await fetch(path);
                const buf = await resp.arrayBuffer();
                this.buffers[name] = await this.context.decodeAudioData(buf);
            } catch (e) {
                console.warn(`Could not load sound: ${name}`, e);
            }
        });
        await Promise.all(loads);
    },

    play(name) {
        if (!this.enabled || !this.buffers[name]) return;
        if (this.context.state === 'suspended') this.context.resume();
        const source = this.context.createBufferSource();
        source.buffer = this.buffers[name];
        source.connect(this.context.destination);
        source.start(0);
    },

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }
};
```

**Step 2: Commit**

```bash
git add tyk-clone/js/audio.js
git commit -m "feat: add audio manager with WAV loading"
```

---

### Task 8: Question Manager

**Files:**
- Create: `tyk-clone/js/questions.js`

**Step 1: Write question manager**

```javascript
/**
 * Question manager - loads question JSON and serves random questions by category.
 */
const QuestionManager = {
    questions: { mcl1: [], mcl2: [], tfl1: [], tfl2: [] },
    usedIds: new Set(),

    // 9 categories matching original
    categories: [
        { id: 1, nameAr: 'تاريخ', nameEn: 'HISTORY' },
        { id: 2, nameAr: 'جغرافيا', nameEn: 'GEOGRAPHY' },
        { id: 3, nameAr: 'أدب', nameEn: 'LITERATURE' },
        { id: 4, nameAr: 'فنون', nameEn: 'ARTS' },
        { id: 5, nameAr: 'علوم', nameEn: 'SCIENCE' },
        { id: 6, nameAr: 'رياضة', nameEn: 'SPORTS' },
        { id: 7, nameAr: 'شخصيات', nameEn: 'CHARACTERS' },
        { id: 8, nameAr: 'دين', nameEn: 'RELIGION' },
        { id: 9, nameAr: 'اختراعات', nameEn: 'INVENTIONS' },
    ],

    async init() {
        const files = {
            mcl1: 'data/questions_mcl1.json',
            mcl2: 'data/questions_mcl2.json',
            tfl1: 'data/questions_tfl1.json',
            tfl2: 'data/questions_tfl2.json',
        };
        for (const [key, path] of Object.entries(files)) {
            try {
                const resp = await fetch(path);
                const data = await resp.json();
                this.questions[key] = data.questions;
            } catch (e) {
                console.warn(`Could not load questions: ${key}`, e);
            }
        }
    },

    getQuestion(level, type) {
        // type: 'mcl' or 'tfl'
        const key = type + level;
        const pool = this.questions[key].filter(q => !this.usedIds.has(q.id));
        if (pool.length === 0) return null;
        const idx = Math.floor(Math.random() * pool.length);
        const q = pool[idx];
        this.usedIds.add(q.id);
        return q;
    },

    reset() {
        this.usedIds.clear();
    },

    getTotalCount() {
        return Object.values(this.questions).reduce((sum, arr) => sum + arr.length, 0);
    }
};
```

**Step 2: Commit**

```bash
git add tyk-clone/js/questions.js
git commit -m "feat: add question manager with category support"
```

---

### Task 9: Arabic Text Utilities

**Files:**
- Create: `tyk-clone/js/arabic.js`

**Step 1: Write Arabic utilities**

```javascript
/**
 * Arabic text utilities for RTL display.
 * Modern browsers handle Arabic shaping natively, so this is minimal.
 */
const ArabicUtil = {
    // Category names in Arabic
    categoryNames: {
        1: 'تاريخ',
        2: 'جغرافيا',
        3: 'أدب',
        4: 'فنون',
        5: 'علوم',
        6: 'رياضة',
        7: 'شخصيات',
        8: 'دين',
        9: 'اختراعات',
    },

    // UI strings
    strings: {
        gameTitle: 'اختبر معلوماتك',
        settings: 'إعدادات اللعبة',
        chooseSubjects: 'اختيار المواد',
        chooseCharacter: 'اختيار الشخصية',
        chooseTime: 'اختيار الزمن',
        useSound: 'استخدام الصوت',
        whiteCard: 'البطاقة البيضاء',
        startGame: 'ابدأ اللعبة',
        player1: 'اللاعب الأول',
        player2: 'اللاعب الثاني',
        score: 'النتيجة',
        time: 'الوقت',
        correct: 'إجابة صحيحة',
        wrong: 'إجابة خاطئة',
        gameOver: 'انتهت اللعبة',
        results: 'النتائج',
        playAgain: 'لعب مرة أخرى',
        coinToss: 'القرعة',
        joker: 'جوكر',
        true_: 'صح',
        false_: 'خطأ',
        level1: 'المستوى الأول',
        level2: 'المستوى الثاني',
        minutes: 'دقيقة',
        soundOn: 'تشغيل',
        soundOff: 'إيقاف',
    },

    formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    },
};
```

**Step 2: Commit**

```bash
git add tyk-clone/js/arabic.js
git commit -m "feat: add Arabic text utilities and UI strings"
```

---

## Phase 3: Game Screens

### Task 10: Maze Renderer

**Files:**
- Create: `tyk-clone/js/maze.js`

**Step 1: Write maze renderer**

```javascript
/**
 * Maze renderer and player movement on canvas.
 * Uses extracted maze background bitmap and door positions.
 */
const MazeRenderer = {
    canvas: null,
    ctx: null,
    mazeImg: null,
    playerSprites: { a: [], b: [] },
    doorSprites: { open: [], closed: [] },
    crackSprites: [],
    doors: [],
    player: { x: 0, y: 0, dir: 'a', frame: 0, moving: false },
    animFrame: 0,

    async init(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        canvas.width = 640;
        canvas.height = 440;  // 480 - 40 for HUD

        // Load maze background
        this.mazeImg = await this.loadImage('assets/maze/maze11.png');

        // Load player sprites (boy walking animation)
        for (let dir of ['a', 'b']) {
            for (let i = 1; i <= 15; i++) {
                const name = `boy${dir}${i}m1`;
                try {
                    const img = await this.loadImage(`assets/sprites/${name}.png`);
                    this.playerSprites[dir].push(img);
                } catch (e) {
                    // Some frames may not exist
                }
            }
        }

        // Load door sprites
        for (let i = 1; i <= 6; i++) {
            try {
                const open = await this.loadImage(`assets/sprites/odoor${i}.png`);
                this.doorSprites.open.push(open);
            } catch (e) {}
            try {
                const closed = await this.loadImage(`assets/sprites/cdoor${i}.png`);
                this.doorSprites.closed.push(closed);
            } catch (e) {}
        }

        // Load crack sprites
        for (let i = 1; i <= 8; i++) {
            try {
                const crack = await this.loadImage(`assets/sprites/crack${i}.png`);
                this.crackSprites.push(crack);
            } catch (e) {}
        }

        // Load door positions from maze layout
        try {
            const resp = await fetch('data/maze_layout.json');
            const data = await resp.json();
            this.doors = data.doors.map(d => ({
                name: d.name,
                x: d.data[0],
                y: d.data[1],
                w: d.data[2] || 32,
                h: d.data[3] || 48,
                open: false,
                questionId: null,
            }));
        } catch (e) {
            console.warn('Could not load maze layout, using defaults');
            this.generateDefaultDoors();
        }

        // Set initial player position
        this.player.x = 320;
        this.player.y = 400;

        // Start render loop
        this.render();
    },

    generateDefaultDoors() {
        // Fallback: generate a simple maze with doors
        const positions = [];
        for (let i = 0; i < 25; i++) {
            positions.push({
                name: `door_${i}`,
                x: 60 + (i % 5) * 120,
                y: 60 + Math.floor(i / 5) * 80,
                w: 32, h: 48,
                open: false,
                questionId: null,
            });
        }
        this.doors = positions;
    },

    loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });
    },

    render() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw maze background
        if (this.mazeImg) {
            ctx.drawImage(this.mazeImg, 0, 0, this.canvas.width, this.canvas.height);
        } else {
            ctx.fillStyle = '#C0C0C0';
            ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // Draw doors
        for (const door of this.doors) {
            const sprites = door.open ? this.doorSprites.open : this.doorSprites.closed;
            if (sprites.length > 0) {
                ctx.drawImage(sprites[0], door.x, door.y, door.w, door.h);
            } else {
                ctx.fillStyle = door.open ? '#00AA00' : '#8B4513';
                ctx.fillRect(door.x, door.y, door.w, door.h);
            }
        }

        // Draw player
        const p = this.player;
        const sprites = this.playerSprites[p.dir];
        if (sprites.length > 0) {
            const frame = sprites[p.frame % sprites.length];
            ctx.drawImage(frame, p.x - 16, p.y - 24, 32, 48);
        } else {
            ctx.fillStyle = '#0000AA';
            ctx.fillRect(p.x - 8, p.y - 16, 16, 32);
        }

        requestAnimationFrame(() => this.render());
    },

    movePlayer(dx, dy) {
        const newX = this.player.x + dx * 4;
        const newY = this.player.y + dy * 4;

        // Bounds check
        if (newX < 16 || newX > this.canvas.width - 16) return null;
        if (newY < 16 || newY > this.canvas.height - 16) return null;

        this.player.x = newX;
        this.player.y = newY;
        this.player.dir = dx > 0 ? 'b' : dx < 0 ? 'a' : this.player.dir;
        this.player.frame = (this.player.frame + 1) % 15;

        // Check door collision
        for (const door of this.doors) {
            if (!door.open &&
                Math.abs(newX - (door.x + door.w/2)) < door.w/2 + 8 &&
                Math.abs(newY - (door.y + door.h/2)) < door.h/2 + 8) {
                return door;
            }
        }
        return null;
    },

    openDoor(door) {
        door.open = true;
    },

    showCrack(door) {
        // Flash crack animation at door position
        if (this.crackSprites.length > 0) {
            const ctx = this.ctx;
            let frame = 0;
            const interval = setInterval(() => {
                if (frame < this.crackSprites.length) {
                    ctx.drawImage(this.crackSprites[frame], door.x - 8, door.y - 8,
                                  door.w + 16, door.h + 16);
                    frame++;
                } else {
                    clearInterval(interval);
                }
            }, 100);
        }
    },
};
```

**Step 2: Commit**

```bash
git add tyk-clone/js/maze.js
git commit -m "feat: add maze renderer with sprite animation and door collision"
```

---

### Task 11: Main Game Controller

**Files:**
- Create: `tyk-clone/js/game.js`

**Step 1: Write main game state machine**

```javascript
/**
 * Main game controller - state machine managing all screens.
 */
const Game = {
    state: 'LOGO',
    settings: {
        categories: [1,2,3,4,5,6,7,8,9],  // all selected by default
        level: 1,
        timeMinutes: 15,
        soundEnabled: true,
        jokerCount: 3,
    },
    players: [
        { name: ArabicUtil.strings.player1, score: 0, correct: 0, wrong: 0 },
        { name: ArabicUtil.strings.player2, score: 0, correct: 0, wrong: 0 },
    ],
    currentPlayer: 0,
    timer: null,
    timeRemaining: 0,
    currentDoor: null,

    async init() {
        // Load all assets in parallel
        await Promise.all([
            AudioManager.init(),
            QuestionManager.init(),
        ]);

        // Bind keyboard
        document.addEventListener('keydown', (e) => this.onKey(e));

        // Show logo
        this.showScreen('logo');
        AudioManager.play('logo');

        // Auto-advance from logo after 3 seconds
        setTimeout(() => {
            if (this.state === 'LOGO') this.showSettings();
        }, 3000);

        // Click logo to skip
        document.getElementById('screen-logo').addEventListener('click', () => {
            if (this.state === 'LOGO') this.showSettings();
        });

        console.log(`TYK loaded: ${QuestionManager.getTotalCount()} questions`);
    },

    showScreen(name) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(`screen-${name}`).classList.add('active');
    },

    // --- LOGO ---
    buildLogo() {
        const el = document.getElementById('logo-content');
        const logoImg = document.createElement('img');
        logoImg.src = 'assets/logo/logo.png';
        logoImg.onerror = () => {
            el.innerHTML = `
                <div style="padding:40px; text-align:center;">
                    <h1 style="font-size:32px; color:#000080; margin-bottom:20px;">اختبر معلوماتك</h1>
                    <h2 style="font-size:18px; color:#808080;">Test Your Knowledge</h2>
                    <p style="margin-top:30px; color:#808080;">صخر 1994-1996</p>
                </div>
            `;
        };
        logoImg.onload = () => { el.innerHTML = ''; el.appendChild(logoImg); };
        el.appendChild(logoImg);
    },

    // --- SETTINGS ---
    showSettings() {
        this.state = 'SETTINGS';
        this.buildSettings();
        this.showScreen('settings');
    },

    buildSettings() {
        const el = document.getElementById('settings-content');
        const S = ArabicUtil.strings;
        const cats = QuestionManager.categories;

        el.innerHTML = `
            <!-- Subjects -->
            <div class="settings-row">
                <img src="assets/ui/book.png" class="settings-icon" onerror="this.style.display='none'">
                <div>
                    <div style="font-weight:bold; margin-bottom:4px;">${S.chooseSubjects}</div>
                    <div class="settings-options" id="cat-buttons">
                        ${cats.map(c => `
                            <button class="win-btn cat-toggle selected" data-cat="${c.id}">
                                ${c.nameAr}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>

            <!-- Level -->
            <div class="settings-row">
                <img src="assets/ui/face.png" class="settings-icon" onerror="this.style.display='none'">
                <div>
                    <div style="font-weight:bold; margin-bottom:4px;">${S.chooseCharacter}</div>
                    <div class="settings-options">
                        <button class="win-btn level-btn selected" data-level="1">${S.level1}</button>
                        <button class="win-btn level-btn" data-level="2">${S.level2}</button>
                    </div>
                </div>
            </div>

            <!-- Time -->
            <div class="settings-row">
                <img src="assets/ui/time.png" class="settings-icon" onerror="this.style.display='none'">
                <div>
                    <div style="font-weight:bold; margin-bottom:4px;">${S.chooseTime}</div>
                    <div class="settings-options">
                        ${[10,15,20,30,45,60].map(t => `
                            <button class="win-btn time-btn ${t===15?'selected':''}" data-time="${t}">
                                ${t} ${S.minutes}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>

            <!-- Sound -->
            <div class="settings-row">
                <img src="assets/ui/pic1.png" class="settings-icon" onerror="this.style.display='none'">
                <div>
                    <div style="font-weight:bold; margin-bottom:4px;">${S.useSound}</div>
                    <div class="settings-options">
                        <button class="win-btn sound-btn selected" data-sound="on">${S.soundOn}</button>
                        <button class="win-btn sound-btn" data-sound="off">${S.soundOff}</button>
                    </div>
                </div>
            </div>

            <!-- Joker -->
            <div class="settings-row">
                <img src="assets/ui/w_card.png" class="settings-icon" onerror="this.style.display='none'">
                <div>
                    <div style="font-weight:bold; margin-bottom:4px;">${S.whiteCard}</div>
                    <div class="settings-options">
                        ${[0,1,2,3,5].map(j => `
                            <button class="win-btn joker-btn ${j===3?'selected':''}" data-joker="${j}">${j}</button>
                        `).join('')}
                    </div>
                </div>
            </div>

            <!-- Start -->
            <div style="text-align:center; margin-top:12px;">
                <button class="win-btn" id="btn-start" style="font-size:16px; padding:8px 32px;">
                    ${S.startGame}
                </button>
            </div>
        `;

        // Bind category toggles
        el.querySelectorAll('.cat-toggle').forEach(btn => {
            btn.addEventListener('click', () => {
                btn.classList.toggle('selected');
                AudioManager.play('click');
                const catId = parseInt(btn.dataset.cat);
                if (btn.classList.contains('selected')) {
                    if (!this.settings.categories.includes(catId))
                        this.settings.categories.push(catId);
                } else {
                    this.settings.categories = this.settings.categories.filter(c => c !== catId);
                }
            });
        });

        // Bind radio-style buttons
        this.bindRadioButtons(el, '.level-btn', (val) => { this.settings.level = parseInt(val); }, 'level');
        this.bindRadioButtons(el, '.time-btn', (val) => { this.settings.timeMinutes = parseInt(val); }, 'time');
        this.bindRadioButtons(el, '.sound-btn', (val) => {
            this.settings.soundEnabled = val === 'on';
            AudioManager.enabled = this.settings.soundEnabled;
        }, 'sound');
        this.bindRadioButtons(el, '.joker-btn', (val) => { this.settings.jokerCount = parseInt(val); }, 'joker');

        // Start button
        document.getElementById('btn-start').addEventListener('click', () => {
            AudioManager.play('click');
            this.showCoinToss();
        });
    },

    bindRadioButtons(container, selector, callback, dataAttr) {
        container.querySelectorAll(selector).forEach(btn => {
            btn.addEventListener('click', () => {
                container.querySelectorAll(selector).forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                AudioManager.play('click');
                callback(btn.dataset[dataAttr]);
            });
        });
    },

    // --- COIN TOSS ---
    showCoinToss() {
        this.state = 'COIN_TOSS';
        const el = document.getElementById('toss-content');
        const S = ArabicUtil.strings;

        el.innerHTML = `
            <div style="text-align:center; padding:20px;">
                <h2>${S.coinToss}</h2>
                <div id="coin" style="font-size:48px; margin:20px;">🪙</div>
                <p id="toss-result" style="font-size:18px; margin:10px;"></p>
                <button class="win-btn" id="btn-toss" style="font-size:14px; padding:8px 24px;">
                    اقلب العملة
                </button>
            </div>
        `;

        this.showScreen('toss');

        document.getElementById('btn-toss').addEventListener('click', () => {
            this.currentPlayer = Math.random() < 0.5 ? 0 : 1;
            document.getElementById('toss-result').textContent =
                `${this.players[this.currentPlayer].name} يبدأ أولاً`;
            AudioManager.play('click');

            setTimeout(() => this.startMaze(), 1500);
        });
    },

    // --- MAZE ---
    async startMaze() {
        this.state = 'MAZE_PLAY';
        this.showScreen('maze');

        // Init maze
        const canvas = document.getElementById('maze-canvas');
        await MazeRenderer.init(canvas);

        // Init timer
        this.timeRemaining = this.settings.timeMinutes * 60;
        this.updateHUD();
        this.timer = setInterval(() => {
            this.timeRemaining--;
            this.updateHUD();
            if (this.timeRemaining <= 0) {
                this.endGame();
            }
        }, 1000);

        // Init jokers
        this.players[0].jokers = this.settings.jokerCount;
        this.players[1].jokers = this.settings.jokerCount;
    },

    updateHUD() {
        const p1 = this.players[0];
        const p2 = this.players[1];
        document.getElementById('hud-player1').textContent = `${p1.name}: ${p1.score}`;
        document.getElementById('hud-player2').textContent = `${p2.name}: ${p2.score}`;
        document.getElementById('hud-timer').textContent = ArabicUtil.formatTime(this.timeRemaining);
    },

    onKey(e) {
        if (this.state !== 'MAZE_PLAY') return;

        let dx = 0, dy = 0;
        switch(e.key) {
            case 'ArrowUp': case 'w': dy = -1; break;
            case 'ArrowDown': case 's': dy = 1; break;
            case 'ArrowLeft': case 'a': dx = -1; break;
            case 'ArrowRight': case 'd': dx = 1; break;
            case 'j': case 'J': this.useJoker(); return;
            default: return;
        }
        e.preventDefault();

        const hitDoor = MazeRenderer.movePlayer(dx, dy);
        if (hitDoor) {
            AudioManager.play('knock');
            this.showQuestion(hitDoor);
        }
    },

    // --- QUESTION ---
    showQuestion(door) {
        this.state = 'QUESTION';
        this.currentDoor = door;

        const qType = Math.random() < 0.6 ? 'mcl' : 'tfl';
        const q = QuestionManager.getQuestion(this.settings.level, qType);

        if (!q) {
            // No more questions
            this.endGame();
            return;
        }

        const S = ArabicUtil.strings;
        document.getElementById('question-category').textContent = S.gameTitle;
        document.getElementById('question-text').textContent = q.question;

        const answersEl = document.getElementById('question-answers');
        answersEl.innerHTML = '';

        const answers = q.answers || [];
        answers.forEach((ans, i) => {
            const btn = document.createElement('button');
            btn.className = 'answer-btn';
            btn.textContent = ans;
            btn.addEventListener('click', () => {
                this.answerQuestion(q, i + 1, btn, answersEl);
            });
            answersEl.appendChild(btn);
        });

        // Joker button
        const player = this.players[this.currentPlayer];
        if (player.jokers > 0) {
            const jokerBtn = document.createElement('button');
            jokerBtn.className = 'win-btn';
            jokerBtn.style.marginTop = '8px';
            jokerBtn.textContent = `${S.joker} (${player.jokers})`;
            jokerBtn.addEventListener('click', () => {
                this.useJoker();
            });
            answersEl.appendChild(jokerBtn);
        }

        this.showScreen('question');
    },

    answerQuestion(question, answerIdx, clickedBtn, container) {
        const correct = answerIdx === question.correct;
        const player = this.players[this.currentPlayer];

        // Highlight correct/wrong
        container.querySelectorAll('.answer-btn').forEach((btn, i) => {
            btn.disabled = true;
            if (i + 1 === question.correct) btn.classList.add('correct');
        });

        if (correct) {
            player.score++;
            player.correct++;
            AudioManager.play('pass');
            if (this.currentDoor) {
                MazeRenderer.openDoor(this.currentDoor);
                AudioManager.play('dopen');
            }
        } else {
            clickedBtn.classList.add('wrong');
            player.wrong++;
            AudioManager.play('mslam');
            if (this.currentDoor) {
                MazeRenderer.showCrack(this.currentDoor);
                AudioManager.play('crack');
            }
        }

        // Switch player and return to maze
        setTimeout(() => {
            this.currentPlayer = 1 - this.currentPlayer;
            this.currentDoor = null;
            this.state = 'MAZE_PLAY';
            this.showScreen('maze');
            this.updateHUD();
        }, 1500);
    },

    useJoker() {
        const player = this.players[this.currentPlayer];
        if (player.jokers <= 0) return;
        player.jokers--;
        AudioManager.play('click');

        // Skip question, switch player
        this.currentPlayer = 1 - this.currentPlayer;
        this.currentDoor = null;
        this.state = 'MAZE_PLAY';
        this.showScreen('maze');
        this.updateHUD();
    },

    // --- GAME OVER ---
    endGame() {
        this.state = 'GAME_OVER';
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }

        AudioManager.play('mslam');

        setTimeout(() => this.showEvaluation(), 2000);
    },

    // --- EVALUATION ---
    showEvaluation() {
        this.state = 'EVALUATION';
        const S = ArabicUtil.strings;
        const p1 = this.players[0];
        const p2 = this.players[1];

        const winner = p1.score > p2.score ? p1.name :
                       p2.score > p1.score ? p2.name : 'تعادل';

        const el = document.getElementById('eval-content');
        el.innerHTML = `
            <div style="text-align:center; padding:10px;">
                <h2 style="color:#000080; margin-bottom:15px;">${S.results}</h2>
                <table class="eval-table">
                    <tr>
                        <th></th>
                        <th>${p1.name}</th>
                        <th>${p2.name}</th>
                    </tr>
                    <tr>
                        <td>${S.correct}</td>
                        <td>${p1.correct}</td>
                        <td>${p2.correct}</td>
                    </tr>
                    <tr>
                        <td>${S.wrong}</td>
                        <td>${p1.wrong}</td>
                        <td>${p2.wrong}</td>
                    </tr>
                    <tr>
                        <td><strong>${S.score}</strong></td>
                        <td><strong>${p1.score}</strong></td>
                        <td><strong>${p2.score}</strong></td>
                    </tr>
                </table>
                <p style="font-size:18px; margin-top:15px; color:#000080;">
                    الفائز: <strong>${winner}</strong>
                </p>
                <button class="win-btn" id="btn-replay" style="margin-top:15px; font-size:14px; padding:8px 24px;">
                    ${S.playAgain}
                </button>
            </div>
        `;

        this.showScreen('eval');

        document.getElementById('btn-replay').addEventListener('click', () => {
            this.resetGame();
        });
    },

    resetGame() {
        this.players[0].score = 0; this.players[0].correct = 0; this.players[0].wrong = 0;
        this.players[1].score = 0; this.players[1].correct = 0; this.players[1].wrong = 0;
        QuestionManager.reset();
        this.showSettings();
    },
};

// Boot
window.addEventListener('DOMContentLoaded', () => {
    Game.buildLogo();
    Game.init();
});
```

**Step 2: Commit**

```bash
git add tyk-clone/js/game.js
git commit -m "feat: add main game controller with full state machine"
```

---

## Phase 4: Integration & Polish

### Task 12: Run Extraction and Verify

**Step 1: Run all extraction scripts**

```bash
cd /Users/majedalateibi/code/osra
python3 tools/extract_bitmaps.py
python3 tools/extract_audio.py
python3 tools/extract_questions.py
python3 tools/extract_maze.py
```

**Step 2: Verify extracted assets**

```bash
find tyk-clone/assets -type f | wc -l  # Should be 100+ files
find tyk-clone/data -type f | wc -l    # Should be 5 JSON files
python3 -c "
import json
for f in ['questions_mcl1','questions_mcl2','questions_tfl1','questions_tfl2']:
    with open(f'tyk-clone/data/{f}.json', encoding='utf-8') as fh:
        d = json.load(fh)
        print(f'{f}: {d[\"count\"]} questions')
"
```

**Step 3: Fix any extraction issues**

Iterate on the Sakhr decoder if question text has `[XX]` placeholders (unknown bytes).

**Step 4: Commit all extracted assets**

```bash
git add tyk-clone/assets/ tyk-clone/data/
git commit -m "feat: add all extracted game assets (sprites, audio, questions)"
```

---

### Task 13: Test Full Game in Browser

**Step 1: Serve the game locally**

```bash
cd /Users/majedalateibi/code/osra/tyk-clone
python3 -m http.server 8080
```

**Step 2: Open in browser and test each screen**

- Logo → Settings → Coin Toss → Maze → Question → Evaluation
- Verify Arabic text displays correctly RTL
- Verify sounds play
- Verify sprites render
- Verify questions load and answers work

**Step 3: Fix any issues found during testing**

Common fixes:
- Adjust Sakhr decoder for remaining unknown bytes
- Fix sprite positioning/sizing
- Adjust maze door collision detection
- Fix CSS layout for different window sizes

**Step 4: Final commit**

```bash
git add -A
git commit -m "feat: complete TYK game clone — fully playable"
```

---

## Summary

| Phase | Tasks | Description |
|-------|-------|-------------|
| 1: Extraction | 1-5 | NE parser, bitmaps, audio, questions, maze layout |
| 2: Foundation | 6-9 | HTML/CSS, audio manager, question manager, Arabic utils |
| 3: Screens | 10-11 | Maze renderer, game controller |
| 4: Integration | 12-13 | Run extraction, test, polish |

**Total: 13 tasks, ~50 steps**
