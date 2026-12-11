# GrooveLab AI — Intelligent Drum Composition Studio

**GrooveLab AI** is a full-stack AI-powered drum composition, MIDI programming, and rhythm education workstation tailored for bass players, music producers, and advanced drum programmers using **Superior Drummer 3 (SD3)**, **REAPER**, and **Reason**.

---

## Key Features

- **16-Row Interactive Drum Sequencer (`Drum Studio`)**: High-resolution **960 PPQN** grid supporting straight (`1/4`, `1/8`, `1/16`, `1/32`), triplet (`1/8T`, `1/16T`), quintuplet (`1/16Q`), and sextuplet (`1/16S`) subdivisions; add/remove/drag notes across time and kit pieces; Shift+Click and Alt+Drag multi-selection; copy/paste; duplicate bars; undo/redo; quantization; zoom; and per-instrument volume, mute, and solo.
- **Synchronized Velocity & Micro-Timing Editor**: Sculpt MIDI velocities (`1–127`) and micro-timing pocket offsets (`-60` to `+60` ticks) directly underneath the drum grid.
- **Reversible Musical Humanization Engine**: Seed-reproducible, non-destructive humanization with global feel presets (*Natural Live*, *Tight Modern Metal*, *Behind the Beat*, *Ahead of Beat*, *Funk Pocket*, *Jazz Flow*, *Loose Vintage*), natural hi-hat dynamics, alternating hand/foot dynamics, and individual per-drum controls.
- **AI Drum Groove Composer (`Local` / `Gemini AI` / `Hybrid`)**: Generate 3–6 original variations across **18 genres** (*Progressive Metal, Djent, Metalcore, Thrash Metal, Death Metal, Funk Rock, Jazz Fusion, Latin Rock, Salsa, Cumbia, Merengue, Classic Rock, Hard Rock, Reggae, Blues, Pop, R&B, Hip-Hop*), **24 advanced drum programming techniques**, tempo `40–300 BPM`, odd time signatures (`5/4`, `7/8`, `9/8`, `11/8`, `12/8`, `7/16`, `15/16`), natural-language prompts, and 4-limb realism enforcement. Works 100% offline in Local mode and upgrades seamlessly with Google Gemini API structured JSON output.
- **Song Arranger**: Drag-and-drop song timeline (*Intro, Verse, Pre-Chorus, Chorus, Bridge, Breakdown, Instrumental, Solo, Outro*) with repetitions, section complexity overrides, transition fills, and individual-section or complete-song MIDI export.
- **AI Groove Analyzer**: Import any `.mid` drum file or analyze your active groove for tempo, meter, subdivisions, syncopation, ghost notes, velocity distribution, pocket feel, and physical limb conflicts — with musical explanations, bass-interaction insights, and one-click groove transformations (*More Interesting, Heavier, Simpler, Funkier, More Realistic*).
- **Drum Academy**: 10-module interactive curriculum covering rhythm theory, rudiments, pocket, swing, syncopation, polyrhythms, polymeter, odd meters, metric modulation, fills, groove construction, and kick/bass interaction — complete with **Simple vs. Expressive** A/B MIDI comparison and an interactive AI Drum Instructor.
- **Superior Drummer 3 Compatibility & Custom MIDI Mapper**: Built-in **Superior Drummer 3 (Core Library)**, **SD3 Metal/Prog Extended**, and **General MIDI** profiles, plus an interactive MIDI Mapping Editor with articulation-specific overrides (rimshots, flams, drags, tight/half-open hats, cymbal chokes), JSON profile import/export, and automatic pre-export MIDI validation.
- **Local IndexedDB Groove Library**: Save, rename, favorite, tag, organize into collections, search by genre/BPM/time signature, import `.mid` files, and export/restore full `.json` project backups.

> **Audio Preview Notice**: Browser audio playback uses an original, procedural Web Audio API acoustic drum synthesizer (zero copyrighted or proprietary Superior Drummer samples). Browser audio is intended strictly for composition preview; drag exported `.mid` files into REAPER or Reason for final Superior Drummer 3 rendering.

---

## Tech Stack

- **Framework**: Next.js (App Router), React, TypeScript
- **Styling**: Tailwind CSS
- **MIDI Engine**: `@tonejs/midi` (deterministic Standard MIDI File import/export at 960 PPQN)
- **Audio Engine**: Web Audio API lookahead scheduler + multi-layer drum synthesis
- **AI Engine**: Google Gemini API (`@google/genai`) server-side structured JSON output + **Zod** strict event validation + graceful local fallback
- **Persistence**: Browser IndexedDB (grooves, collections, song arrangements, custom MIDI profiles)
- **Testing**: Vitest

---

## Installation & Local Startup

### Prerequisites
- **Node.js 20+ LTS** (tested with Node.js v26.15.0 LTS)
- **npm 10+**

### Setup
```bash
cd groovelab-ai
npm install
```

### Environment Variables (Optional — Required Only for Live Gemini AI Mode)
Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Edit `.env.local`:
```env
# Server-side only — NEVER prefix with NEXT_PUBLIC_
GEMINI_API_KEY=your_google_ai_studio_api_key_here
GEMINI_MODEL=gemini-2.5-flash
```

> GrooveLab AI runs completely offline without `GEMINI_API_KEY` using its built-in **Local Algorithmic Engine** for groove generation, analysis, and coaching. When `GEMINI_API_KEY` is provided on the server, **Gemini AI** and **Hybrid** modes become live automatically. API keys are never sent to the browser.

### Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build & Run Production
```bash
npm run build
npm run start
```

### Run Automated Tests & Typecheck
```bash
npm run typecheck
npm test
```

---

## Superior Drummer 3, REAPER & Reason Integration

### Drag-and-Drop into REAPER + Superior Drummer 3
1. In GrooveLab AI's top transport bar (or **Settings** tab), select **Map: Superior Drummer 3 (Core Library)** or **Map: Superior Drummer 3 (Metal / Prog Extended)** — or create your own custom SDX mapping profile.
2. Compose or humanize your groove (or build a full track in **Song Arranger**).
3. Click **Export MIDI**. GrooveLab AI automatically validates velocity bounds (`1–127`), MIDI note range (`0–127`), timing integrity, and cymbal choke compatibility.
4. Drag the downloaded `.mid` file directly onto your **Superior Drummer 3 VSTi** track in **REAPER**.
5. When REAPER prompts to import tempo and time signature metadata, click **OK** so odd meters (such as `7/8`, `5/4`, or `12/8`) align cleanly to your project grid.
6. Verify Superior Drummer 3's MIDI In/E-Drums preset is set to **Toontrack Standard / Default** (or match your custom notes inside GrooveLab's **Settings → MIDI Mapping Editor**).

### Using with Reason
1. Select **General MIDI (GM Standard)** or clone a custom profile in **Settings** to match your Reason Kong / Redrum / Superior Drummer VST mapping.
2. Export your groove or full arrangement as `.mid` and drag it directly into Reason's Sequencer track.

---

## Vercel Deployment

GrooveLab AI is 100% compatible with Vercel:
1. Push the `groovelab-ai` repository to GitHub/GitLab/Bitbucket.
2. Import the project in the [Vercel Dashboard](https://vercel.com/new).
3. Under **Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` (optional, enables server-side Gemini AI routes)
   - `GEMINI_MODEL` (optional, default `gemini-2.5-flash`)
4. Click **Deploy**.

---

## Future Expansion Architecture

Typed architectural contracts in `src/lib/types/future.ts` prepare GrooveLab AI's 960 PPQN engine for planned modules (not yet operational):
- Bass guitar MIDI riff analysis & automatic kick-to-riff synchronization
- Bass and guitar audio uploads for transient/groove extraction
- AI drum accompaniment synced to uploaded stems
- Electronic drum MIDI input & Web MIDI output to external hardware/DAWs
