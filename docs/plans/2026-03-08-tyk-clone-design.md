# TYK "Test Your Knowledge" — Web Clone Design

## Overview

A 1:1 web-based clone of the 1994 Sakhr educational game "Test Your Knowledge" (اختبر معلوماتك). Single-page HTML/CSS/JS app with no frameworks — runs in any browser on any OS.

## Original Game Summary

- Arabic maze-based trivia board game by Sakhr Software (1994-1996)
- 2-player hot-seat multiplayer
- ~4,115 questions across 9 categories: History, Geography, Literature, Arts, Science, Sports, Characters, Religion, Inventions
- Question types: Multiple Choice (~2,419) and True/False (~1,696), each with 2 difficulty levels
- Players navigate a maze, encounter doors, answer questions to progress
- Features: coin toss, joker/wild cards, configurable timer, score evaluation
- Original platform: 16-bit Windows 3.1 (NE format), MFC 2.50

## Architecture

```
tyk-clone/
├── index.html              # Single page app
├── css/
│   └── style.css           # Win3.1-faithful styling
├── js/
│   ├── game.js             # Main game controller & state machine
│   ├── maze.js             # Maze rendering & navigation
│   ├── questions.js        # Question display & evaluation
│   ├── audio.js            # Sound manager
│   └── arabic.js           # Arabic text utilities
├── data/
│   ├── questions_mcl1.json # Multiple choice Level 1 (~1,393 questions)
│   ├── questions_mcl2.json # Multiple choice Level 2 (~1,026 questions)
│   ├── questions_tfl1.json # True/False Level 1 (~999 questions)
│   ├── questions_tfl2.json # True/False Level 2 (~697 questions)
│   └── maze_layout.json    # Maze structure & door positions
├── assets/
│   ├── sprites/            # Character, door, crack animation PNGs
│   ├── ui/                 # UI buttons, panels, settings icons
│   ├── categories/         # Category-specific animated graphics
│   ├── logo/               # Splash/logo screen
│   └── audio/              # WAV sound effects and music
└── tools/
    └── extract_assets.py   # Asset extraction from original DLLs
```

## Game Flow (State Machine)

```
LOGO → SETTINGS → COIN_TOSS → MAZE_PLAY ↔ QUESTION → GAME_OVER → EVALUATION
```

1. **LOGO** — Splash screen with TYK logo + startup sound from MAZELOGO.DLL
2. **SETTINGS** — Configure game:
   - Subjects (BOOK.BMP) — pick from 9 knowledge categories
   - Character (FACE.BMP) — choose player character
   - Sound (PIC1.BMP) — toggle sound on/off
   - Time (TIME.BMP) — choose limit: 10/15/20/30/45/60 minutes
   - White Card (W_CARD.BMP) — joker/wild card settings
3. **COIN_TOSS** — Determines which player goes first
4. **MAZE_PLAY** — Top-down maze with animated boy character, doors, walls
5. **QUESTION** — Door triggers question popup:
   - Multiple Choice: question + answer options (ID_A format)
   - True/False: statement to judge (ID_B format)
   - Correct → door opens animation + pass sound
   - Wrong → crack effect + slam sound
6. **GAME_OVER** — Timer expires or maze completed
7. **EVALUATION** — Final score display, breakdown by category

## Asset Extraction Strategy

### Source: 16-bit NE (New Executable) DLLs

Write Python extraction script (`tools/extract_assets.py`) that:

1. **Parses NE format** — reads NE header, resource table, name table
2. **Extracts bitmaps** from:
   - MAZE.DLL — maze backgrounds (MAZE11/12), door graphics, 50 question positions
   - CHDOORS.DLL — boy walking (15 frames × 2 dirs × 2 sizes), doors (open 6 frames, closed 5 frames), cracks (8 patterns), main screen frames
   - ANIMATE.DLL — category-specific animations (per topic)
   - INTRFACE.DLL — all UI elements (topic buttons, arrows, score display, question panels, game over screen)
   - MAZELOGO.DLL — splash logo bitmap
3. **Extracts WAV audio** from:
   - MUSIC1.DLL — MOPEN, MSLAM, DOPEN, CRACK, PASS, KNOCK, CLICK
   - MUSIC2.DLL — TOPCH11-102 (topic choice sounds)
   - MAZELOGO.DLL — startup sound
4. **Extracts question text** from:
   - MCL1S1/S2/S3.DLL — Multiple Choice Level 1 (1,393 questions)
   - MCL2S1/S2.DLL — Multiple Choice Level 2 (1,026 questions)
   - TFL1S1/S2.DLL — True/False Level 1 (999 questions)
   - TFL2S1/S2.DLL — True/False Level 2 (697 questions)

### Arabic Encoding

Original uses proprietary Sakhr encoding. Extraction converts:
- Parse mapping tables from SKRSYS.BIN, TABLE1.BIN, TABLE2.BIN
- Map Sakhr character codes → Unicode Arabic code points
- Output all text as UTF-8 JSON

## Rendering

### Maze (Canvas-based)
- Maze walls from extracted bitmap or reconstructed grid
- Character sprite animation (15 frames × 2 directions)
- Door open/close animations (5-6 frames each)
- Wall crack effects (8 patterns, multiple frames each)
- Smooth movement via requestAnimationFrame

### UI (DOM + CSS)
- Windows 3.1 faithful styling: raised/sunken borders, system colors, bitmap buttons
- RTL layout using native browser Arabic support (dir="rtl")
- Settings panel with original BMP icons
- Question popup with answer buttons
- Score display, timer, joker counter

### Audio
- Web Audio API for sound effects
- Extracted WAV files converted to web-compatible format
- Sound toggle from settings

## Scoring & Multiplayer

- 2 players, hot-seat (alternating turns)
- Score: correct/incorrect per player
- Timer: countdown from selected duration
- Joker: skip question (limited count)
- Evaluation: final scores with category breakdown, mirrors original EVALUATE.DLL output

## Visual Style

Pixel-perfect Windows 3.1 aesthetic:
- Original extracted bitmaps (converted to PNG)
- 16-color palette faithful to originals
- System font approximation (MS Sans Serif / Arabic fonts)
- Raised/sunken 3D borders, grey backgrounds
- No modern UI embellishments
