# Osra TYK

Web-based recreation of the 1994 Sakhr game `اختبر معلوماتك` / `Test Your Knowledge`, reverse engineered from the original Windows resources and game data.

This repository contains:

- `tyk-clone/`: the playable web app
- `tools/`: extraction and reverse-engineering scripts used to decode the original assets and data

The original installer dump and raw game binaries are intentionally not committed. Keep them locally in `TYK/` when you need to regenerate data or re-extract resources.

## Current Scope

- Original maze flow reconstructed from `MAZE.DLL`
- Question/category data regenerated from the original question DLLs
- Category-specific answer animations and sounds
- Mobile support for portrait and landscape play
- Original-style ending scene rebuilt from `EVALUATE.DLL`
- Static deployment ready for any simple web host

## Repository Layout

```text
.
├── README.md
├── tools/
│   ├── extract_audio.py
│   ├── extract_bitmaps.py
│   ├── extract_maze.py
│   ├── extract_questions.py
│   ├── ne_parser.py
│   └── sakhr_decode.py
└── tyk-clone/
    ├── assets/
    ├── css/
    ├── data/
    ├── js/
    └── index.html
```

## Run Locally

Serve the app as static files from `tyk-clone/`.

```bash
cd tyk-clone
python3 -m http.server 8123
```

Then open `http://127.0.0.1:8123/`.

## Reverse-Engineering Workflow

Place the original extracted Sakhr files in a local `TYK/` directory at the repository root, then run the extraction tools from the repo root.

Examples:

```bash
python3 tools/extract_bitmaps.py
python3 tools/extract_audio.py
python3 tools/extract_maze.py
python3 tools/extract_questions.py
```

The scripts regenerate assets and data used by the web clone in `tyk-clone/assets/` and `tyk-clone/data/`.

## Main Web App Files

- `tyk-clone/js/game.js`: screen flow, question handling, answer feedback, ending scene
- `tyk-clone/js/maze.js`: maze renderer, player movement, door interaction, responsive canvas sizing
- `tyk-clone/js/audio.js`: sound loading and category sound mapping
- `tyk-clone/js/questions.js`: question loading and category/type selection
- `tyk-clone/css/style.css`: responsive UI styling for desktop and mobile
- `tyk-clone/data/maze_layout.json`: decoded maze states and door layout

## Deployment

The app is a static site. Any host that can serve the `tyk-clone/` directory will work.

Typical local smoke checks before deployment:

```bash
cd tyk-clone
node --check js/game.js
node --check js/maze.js
node --check js/audio.js
python3 -m http.server 8123
```

## Notes

- This project uses reverse-engineered data and extracted assets from the original game for compatibility work.
- Raw installer media and binary dumps are kept out of the Git history on purpose.
