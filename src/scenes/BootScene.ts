import Phaser from 'phaser';
import { FIGHTERS } from '../data/fighters';
import { SCREEN_H, SCREEN_W } from '../data/rules';
import type { FighterFramesFile } from '../engine/FighterEntity';
import { FRAMES_STORE } from './GameState';

const PROP_NAMES = [
  'penny',
  'claude_bot',
  'banknotes',
  'belt',
  'drone',
  'cigarette',
  'bottle',
  'sickle',
  'hammer',
  'physics_book',
  'mozzarella',
  'mp40_bullet',
];

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    const barBg = this.add.rectangle(SCREEN_W / 2, SCREEN_H / 2, 260, 14, 0x1e293b).setStrokeStyle(2, 0xf59e0b);
    const barFill = this.add.rectangle(SCREEN_W / 2 - 126, SCREEN_H / 2, 4, 8, 0xfacc15).setOrigin(0, 0.5);
    const txt = this.add
      .text(SCREEN_W / 2, SCREEN_H / 2 - 22, 'LOADING YAP FIGHTER ASSETS...', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#fde047',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.load.on('progress', (p: number) => {
      barFill.width = Math.max(4, Math.round(252 * p));
    });
    this.load.on('complete', () => {
      barBg.destroy();
      barFill.destroy();
      txt.destroy();
    });

    // UI Logo
    this.load.image('ui_logo', 'assets/ui/logo.png');

    // Arenas
    this.load.image('arena_fly_stage', 'assets/arenas/fly/stage.png');
    this.load.image('arena_fly_neon', 'assets/arenas/fly/neon_gecko.png');
    this.load.spritesheet('arena_fly_gecko', 'assets/arenas/fly/wall_gecko.png', {
      frameWidth: 24,
      frameHeight: 16,
    });
    this.load.spritesheet('arena_fly_owner', 'assets/arenas/fly/owner.png', {
      frameWidth: 48,
      frameHeight: 64,
    });

    this.load.image('arena_ss80_stage', 'assets/arenas/ss80/stage.png');
    this.load.json('arena_ss80_meta', 'assets/arenas/ss80/meta.json');
    this.load.spritesheet('arena_ss80_penny', 'assets/arenas/ss80/penny_sleep.png', {
      frameWidth: 40,
      frameHeight: 24,
    });

    // Throwable props
    for (const p of PROP_NAMES) {
      this.load.image(`prop_${p}`, `assets/props/${p}.png`);
    }

    // All 10 Fighters: portrait, 21-frame 128x128 sheet, mirror alt sheet, and Character Gym frames.json
    for (const f of FIGHTERS) {
      this.load.image(`portrait_${f.id}`, `assets/fighters/${f.id}/portrait.png`);
      this.load.spritesheet(`fighter_${f.id}`, `assets/fighters/${f.id}/sheet.png`, {
        frameWidth: 128,
        frameHeight: 128,
      });
      this.load.spritesheet(`fighter_${f.id}_alt`, `assets/fighters/${f.id}/sheet_alt.png`, {
        frameWidth: 128,
        frameHeight: 128,
      });
      this.load.json(`frames_${f.id}`, `assets/fighters/${f.id}/frames.json`);
    }
  }

  create(): void {
    // Hydrate FRAMES_STORE (preferring localStorage overrides saved from Character Gym!)
    for (const f of FIGHTERS) {
      const saved = localStorage.getItem(`yap_frames_${f.id}`);
      if (saved) {
        try {
          FRAMES_STORE[f.id] = JSON.parse(saved) as FighterFramesFile;
          continue;
        } catch {
          // fallback to bundled json
        }
      }
      const loaded = this.cache.json.get(`frames_${f.id}`) as FighterFramesFile | undefined;
      if (loaded) FRAMES_STORE[f.id] = loaded;
    }

    this.scene.start('IntroScene');
  }
}
