# YAP FIGHTER

> **Play directly in your browser (no install):** https://caponesilatha.github.io/Yap-Fighter-2/

A 2D **CPS-2 / SNK Neo Geo pixel-art fighting game** built with **Phaser 3 + TypeScript + Vite**, following the 11-step AI fighting game pipeline (concept mockups → pixel-art arenas → character sheets & portraits → **Character Gym** per-frame box editor → **Playground** stat tuner → full per-frame box combat engine) and implementing the complete **Yap Fighter v8** specification.

## Ways to Play

### 1. Play Online in Chrome / Edge (Recommended — Zero Setup)
Open **https://caponesilatha.github.io/Yap-Fighter-2/**, plug in **1 or 2 PS5 DualSense controllers** (or use keyboard), and play immediately.

### 2. Double-Click Launcher on Windows (`PLAY.bat`)
Download the repository (or `git clone`), then double-click **`PLAY.bat`** — it handles setup automatically and launches the game in your browser.

### 3. Build a Standalone Windows `.exe` (Optional)
```bash
npm install
npm install --save-dev electron electron-builder
npm run build:exe
```
This outputs a portable `Yap Fighter.exe` inside `release/` (no browser or Node.js required on the target PC).

### 4. Developer Mode (Local Hot-Reload)
```bash
git clone https://github.com/caponesilatha/Yap-Fighter-2.git
cd Yap-Fighter-2
npm install
npm run dev
```

## Features Included (Yap Fighter v8 Spec)
- **Crisp `640×360` Pixel Art** (`pixelArt: true`, nearest-neighbor scaling, zero blur, `128×128` 21-frame fighter sheets + automatic mirror-match palette swaps).
- **All 10 Fighters:** `ALLE`, `GERE`, `GABRI`, `NICK`, `ANDRE`, `THE MYSTERIOUS ONE` (no title), `ALE`, `MATTE`, `PIETRO`, and `TOMMI` — each with exact Section 5 stats (`HP`, `STR`, `DEX`, `STA`), unique heavy attack visuals, unique throwables with shout lines, and unique Supers with shout lines.
- **All 45 Pair-Specific Versus Quotes** (order-independent) + `"There can be only one."` for mirror matches.
- **Both Arenas with Moving Details:**
  - **Fly (`960 px`)**: Bar inside an Italian gallery, glowing green neon gecko that blinks on heavy hits, small wall gecko crawling across the wall, and the bar owner drying glasses and shaking his head at every K.O.
  - **SS80 — Santa Sofia 80 (`1280 px`)**: Seamless 3-zone apartment (night balcony in blue light, living room in warm orange light with Penny sleeping on the sofa when Alle is not fighting, live-mirror match TV, and scratched-out wall photo, plus bright white kitchen).
- **Exact Section 5 Mechanics (60 ticks/sec):** High/Mid/Low attacks & blocks, crouch dodges high, jump dodges low, wrong-height block takes 50% damage, block stamina cost `8 + 0.13 × damage`, 58-tick guard-break dizzy, 0.85× combo decay, 4th-hit knockdown, 30-tick interruptible super prep, projectile-vs-projectile clashes.
- **Built-in Dev Tools (Top Bar):**
  - **CHARACTER GYM**: Frame-by-frame animation inspector + interactive drag/scale gizmo editor for Hurtboxes (green), Active Hitboxes (red), and High/Mid/Low Guardboxes (cyan) with live save & `frames.json` export.
  - **PLAYGROUND**: Live training arena with dummy behavior selector (`Idle`, `Block High/Mid/Low`, `Jump`, `Counter Jab`) and real-time sliders for `HP/STR/DEX/STA` and Section 5 rules.
- **7 Original Arcade Synth Tracks** (vocal-like formant lead synth at exact Section 9 BPMs & moods) + cartoon sparks SFX (no blood).

## Controls

| Action | PS5 DualSense | Player 1 (Keyboard) | Player 2 (Keyboard) |
|---|---|---|---|
| Move Left / Right | D-Pad / Left Stick | `A` / `D` | `←` / `→` |
| Jump / Crouch | Up / Down | `W` / `S` | `↑` / `↓` |
| Normal Attack | Square (`□`) | `F` | `I` |
| Heavy Attack | Circle (`○`) | `T` | `U` |
| Super | Triangle (`△`) | `R` | `L` |
| Throwable | Cross (`✕`) | `H` | `P` |
| Block | `L1` / `R1` | `G` | `O` |
| Pause | `Options` | `Esc` | `Esc` |

Hold **Up** for High attacks/blocks, **Down** for Low, or neither for Middle.

## Swapping in Real Photos Later
See [ASSETS_PIPELINE.md](./ASSETS_PIPELINE.md) for exact folder paths, `128×128` frame indices, and how to re-run `python3 scripts/build_assets.py`.
