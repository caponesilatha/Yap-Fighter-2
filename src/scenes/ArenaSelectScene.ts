import Phaser from 'phaser';
import { ARENAS } from '../data/arenas';
import { SCREEN_H, SCREEN_W } from '../data/rules';
import { INPUT } from '../engine/InputManager';
import { AUDIO } from '../engine/SynthAudio';
import { GAME_STATE } from './GameState';

export class ArenaSelectScene extends Phaser.Scene {
  private selected = 0;
  private borders: Phaser.GameObjects.Rectangle[] = [];

  constructor() {
    super('ArenaSelectScene');
  }

  create(): void {
    this.selected = ARENAS.findIndex((a) => a.id === GAME_STATE.arenaId);
    if (this.selected < 0) this.selected = 0;

    this.add.rectangle(SCREEN_W / 2, SCREEN_H / 2, SCREEN_W, SCREEN_H, 0x0b1120);

    this.add
      .text(SCREEN_W / 2, 22, 'SELECT ARENA', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#fde047',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.borders = [];
    ARENAS.forEach((arena, idx) => {
      const cx = idx === 0 ? 168 : 472;
      const cy = 180;
      const card = this.add
        .rectangle(cx, cy, 282, 250, 0x111a2e)
        .setStrokeStyle(3, 0x334155)
        .setInteractive({ useHandCursor: true });
      this.borders.push(card);

      // Arena crisp pixel preview thumbnail
      const thumbKey = arena.id === 'fly' ? 'arena_fly_stage' : 'arena_ss80_stage';
      this.add.image(cx, cy - 42, thumbKey).setDisplaySize(262, 120);
      this.add.rectangle(cx, cy - 42, 262, 120).setStrokeStyle(1, 0x475569);

      this.add
        .text(cx, cy + 32, arena.name, {
          fontFamily: 'monospace',
          fontSize: '14px',
          color: '#ffffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5);

      this.add
        .text(cx, cy + 50, arena.subtitle, {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#38bdf8',
        })
        .setOrigin(0.5);

      this.add
        .text(cx, cy + 86, arena.description, {
          fontFamily: 'monospace',
          fontSize: '8.5px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: 258 },
        })
        .setOrigin(0.5);

      card.on('pointerover', () => {
        this.selected = idx;
        AUDIO.playUI(false);
        this.refresh();
      });
      card.on('pointerdown', () => {
        AUDIO.unlock();
        AUDIO.playUI(true);
        this.selected = idx;
        this.proceed();
      });
    });

    const back = this.add
      .text(24, 332, '← FIGHTERS (ESC)', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#cbd5e1',
        backgroundColor: '#1e293b',
        padding: { x: 8, y: 4 },
      })
      .setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => {
      AUDIO.playUI(false);
      this.scene.start('SelectScene');
    });

    const go = this.add
      .text(SCREEN_W - 24, 332, 'GO TO VERSUS →', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#090c14',
        backgroundColor: '#facc15',
        padding: { x: 12, y: 4 },
        fontStyle: 'bold',
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });
    go.on('pointerdown', () => {
      AUDIO.unlock();
      AUDIO.playUI(true);
      this.proceed();
    });

    this.refresh();
  }

  private refresh(): void {
    this.borders.forEach((b, idx) => {
      b.setStrokeStyle(3, idx === this.selected ? 0xfacc15 : 0x334155);
      b.setFillStyle(idx === this.selected ? 0x1a2744 : 0x111a2e);
    });
  }

  private proceed(): void {
    GAME_STATE.arenaId = ARENAS[this.selected].id;
    GAME_STATE.wins = [0, 0];
    this.scene.start('VersusScene');
  }

  update(): void {
    const p1 = INPUT.getPlayerInput(0, true);
    if (
      INPUT.isKeyJustPressed('KeyA') ||
      INPUT.isKeyJustPressed('ArrowLeft') ||
      INPUT.isKeyJustPressed('KeyD') ||
      INPUT.isKeyJustPressed('ArrowRight')
    ) {
      this.selected = (this.selected + 1) % ARENAS.length;
      AUDIO.playUI(false);
      this.refresh();
    }
    if (INPUT.isKeyJustPressed('Enter') || INPUT.isKeyJustPressed('Space') || p1.normalPressed || p1.throwPressed) {
      AUDIO.unlock();
      AUDIO.playUI(true);
      this.proceed();
    }
    if (INPUT.isKeyJustPressed('Escape')) {
      AUDIO.playUI(false);
      this.scene.start('SelectScene');
    }
    INPUT.endFrame();
  }
}
