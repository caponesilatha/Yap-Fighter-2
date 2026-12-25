# Yap Fighter — Asset & Photo-Swap Pipeline

All visual assets live under `public/assets/` using clean per-fighter and per-arena folders so you can drop in photo-based pixel-art sprites or portraits at any time with **zero code changes**.

## Folder Layout

```
public/assets/
├── ui/
│   └── logo.png                      # Transparent pixel-art YAP FIGHTER title logo
├── arenas/
│   ├── fly/
│   │   ├── stage.png                 # 960x360 pixel-art bar background
│   │   ├── neon_gecko.png            # 960x360 additive glow mask (blinks on heavy hits)
│   │   ├── wall_gecko.png            # 2-frame (48x16) crawling wall gecko
│   │   └── owner.png                 # 3-frame (144x64) bartender drying glass / shaking head
│   └── ss80/
│       ├── stage.png                 # 1280x360 stitched 3-zone apartment stage
│       ├── meta.json                 # Exact TV screen rect & sofa coordinates
│       └── penny_sleep.png           # 2-frame (80x24) Penny sleeping on sofa
├── props/                            # Throwable pixel sprites (penny, claude_bot, banknotes, belt, drone, ...)
└── fighters/<id>/                    # alle, gere, gabri, nick, andre, mysterious, ale, matte, pietro, tommi
    ├── portrait.png                  # 128x128 CPS-2 Bayer-dithered character portrait
    ├── sheet.png                     # 2688x128 horizontal strip (21 frames x 128x128, facing RIGHT)
    ├── sheet_alt.png                 # 2688x128 mirror-match alternate outfit palette
    └── frames.json                   # Per-frame hurtbox/hitbox/guardbox JSON (editable in Character Gym!)
```

## 21-Frame Sprite Sheet Order (`128×128` each, facing right, feet baseline at `y = 120`)

| Index | Frame Name | Purpose |
|---:|---|---|
| 0–2 | `idle_0`, `idle_1`, `idle_2` | Guard stance breathing loop |
| 3–6 | `walk_0` – `walk_3` | 4-frame walk cycle |
| 7 | `crouch` | Crouching (avoids high attacks & chest throwables) |
| 8 | `jump` | Airborne pose (avoids low attacks & floor throwables) |
| 9 | `normal_mid` | Middle normal punch/kick |
| 10 | `normal_high` | High normal attack / air kick |
| 11 | `normal_low` | Low normal sweep |
| 12 | `heavy_windup` | Heavy attack windup holding fighter's unique weapon |
| 13 | `heavy_strike` | Heavy attack active strike with weapon |
| 14 | `block` | Guard pose (High / Mid / Low box checked via `frames.json`) |
| 15 | `hit` | Hitstun recoil |
| 16 | `dizzy` | Guard-break / camera-flash dizzy |
| 17 | `knockdown` | Knocked down on floor (invulnerable) |
| 18 | `throw` | Throwable release pose |
| 19 | `super_prep` | 30-tick interruptible super charge |
| 20 | `super_active` | Active super (pink worm, racing bike, laptop bolts, helmet & coat, etc.) |

## Replacing Art From Real Photos
1. Generate a `128×128` CPS-2 pixel-art portrait from your friend's photo and replace `public/assets/fighters/<id>/portrait.png`.
2. Replace `public/assets/fighters/<id>/sheet.png` (21 frames × `128×128`, transparent background, feet at `y = 120`).
3. Open **CHARACTER GYM** in the top bar to adjust per-frame Hurtboxes, Hitboxes, and Guardboxes visually and export the updated `frames.json`.
4. To regenerate default processed assets from raw images, run:
   ```bash
   python3 scripts/build_assets.py
   ```
