import Phaser from 'phaser';
import { ARENA_MAP } from '../data/arenas';
import { FIGHTER_MAP } from '../data/fighters';
import { getVersusQuote } from '../data/quotes';
import { SCREEN_H, SCREEN_W } from '../data/rules';
import { INPUT } from '../engine/InputManager';
import { AUDIO } from '../engine/SynthAudio';
import { GAME_STATE } from './GameState';

export class VersusScene extends Phaser.Scene {
  private elapsedTicks = 0;

  constructor() {
    super('VersusScene');
  }

  create(): void {
    AUDIO.playBgm('versus');
    this.elapsedTicks = 0;

    const f1 = FIGHTER_MAP[GAME_STATE.p1Id];
    const f2 = FIGHTER_MAP[GAME_STATE.p2Id];
    const arena = ARENA_MAP[GAME_STATE.arenaId];
    const quote = getVersusQuote(f1.id, f2.id);

    // Dramatic CPS-2 diagonal split backdrop
    this.add.rectangle(SCREEN_W / 2, SCREEN_H / 2, SCREEN_W, SCREEN_H, 0x090d1a);
    const gfx = this.add.graphics();
    gfx.fillStyle(0x162442, 0.9);
    gfx.fillTriangle(0, 0, SCREEN_W * 0.56, 0, SCREEN_W * 0.44, SCREEN_H);
    gfx.fillStyle(0x2d1822, 0.9);
    gfx.fillTriangle(SCREEN_W, 0, SCREEN_W * 0.56, 0, SCREEN_W * 0.44, SCREEN_H);
    gfx.lineStyle(3, 0xfacc15, 1);
    gfx.lineBetween(SCREEN_W * 0.56, 0, SCREEN_W * 0.44, SCREEN_H);

    // P1 Portrait & Name
    this.add.rectangle(138, 124, 134, 134, 0x020617).setStrokeStyle(3, 0x38bdf8);
    this.add.image(138, 124, `portrait_${f1.id}`).setDisplaySize(128, 128);
    this.add
      .text(138, 202, f1.name, {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    if (f1.title) {
      this.add
        .text(138, 219, f1.title, { fontFamily: 'monospace', fontSize: '9px', color: '#38bdf8' })
        .setOrigin(0.5);
    }

    // P2 Portrait & Name
    this.add.rectangle(SCREEN_W - 138, 124, 134, 134, 0x020617).setStrokeStyle(3, 0xf97316);
    this.add.image(SCREEN_W - 138, 124, `portrait_${f2.id}`).setDisplaySize(128, 128).setFlipX(true);
    this.add
      .text(SCREEN_W - 138, 202, f2.name, {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    if (f2.title) {
      this.add
        .text(SCREEN_W - 138, 219, f2.title, { fontFamily: 'monospace', fontSize: '9px', color: '#fb923c' })
        .setOrigin(0.5);
    }

    // Center VS emblem
    this.add
      .text(SCREEN_W / 2, 126, 'VS', {
        fontFamily: 'monospace',
        fontSize: '42px',
        color: '#fde047',
        fontStyle: 'bold',
        stroke: '#09090b',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(SCREEN_W / 2, 24, `ARENA: ${arena.name}`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#e2e8f0',
        backgroundColor: '#0f172a',
        padding: { x: 10, y: 3 },
      })
      .setOrigin(0.5);

    // Pair-specific Versus Quote Banner (Section 7!)
    this.add
      .rectangle(SCREEN_W / 2, 278, SCREEN_W - 44, 62, 0x090c14, 0.92)
      .setStrokeStyle(2, 0xf59e0b);
    this.add
      .text(SCREEN_W / 2, 278, `“${quote}”`, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#fef08a',
        align: 'center',
        wordWrap: { width: SCREEN_W - 76 },
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.add
      .text(SCREEN_W / 2, 336, 'PRESS ANY BUTTON OR CLICK TO FIGHT', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    this.input.once('pointerdown', () => this.startFight());
  }

  private startFight(): void {
    AUDIO.playUI(true);
    this.scene.start('FightScene');
  }

  update(): void {
    this.elapsedTicks++;
    const p1 = INPUT.getPlayerInput(0, true);
    if (
      this.elapsedTicks > 240 || // Auto-advance after 4s swagger
      INPUT.isKeyJustPressed('Enter') ||
      INPUT.isKeyJustPressed('Space') ||
      p1.normalPressed ||
      p1.throwPressed
    ) {
      this.startFight();
    }
    INPUT.endFrame();
  }
}
