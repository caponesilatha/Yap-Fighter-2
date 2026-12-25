import Phaser from 'phaser';
import { SCREEN_H, SCREEN_W } from '../data/rules';
import type { CpuDifficulty } from '../engine/AIController';
import { INPUT } from '../engine/InputManager';
import { AUDIO } from '../engine/SynthAudio';
import { GAME_STATE } from './GameState';

export class IntroScene extends Phaser.Scene {
  private selectedIndex = 0; // 0 = 1P, 1 = 2P
  private diffIndex = 1; // 0 = easy, 1 = normal, 2 = hard
  private buttons: Phaser.GameObjects.Container[] = [];
  private diffButtons: Phaser.GameObjects.Text[] = [];
  private cursorTri!: Phaser.GameObjects.Text;
  private bgPan = 0;
  private bgImg!: Phaser.GameObjects.Image;

  constructor() {
    super('IntroScene');
  }

  create(): void {
    AUDIO.playBgm('intro');
    GAME_STATE.isPlayground = false;

    // Live panning Fly bar background under arcade vignette
    this.bgImg = this.add.image(0, 0, 'arena_fly_stage').setOrigin(0, 0);
    this.add.rectangle(SCREEN_W / 2, SCREEN_H / 2, SCREEN_W, SCREEN_H, 0x090c14, 0.56);

    // Flanked idle fighters on intro screen (SS80 arcade tribute!)
    this.add.sprite(110, 326, 'fighter_alle', 0).setOrigin(0.5, 0.94);
    this.add.sprite(SCREEN_W - 110, 326, 'fighter_gere', 0).setOrigin(0.5, 0.94).setFlipX(true);

    // Subtle arcade header tag
    this.add
      .text(SCREEN_W / 2, 24, 'SANTA SOFIA 80 & FLY PRESENTS', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#fde047',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    // Crisp Pixel-Art YAP FIGHTER Logo
    const logo = this.add.image(SCREEN_W / 2, 102, 'ui_logo').setScale(0.95);
    this.tweens.add({
      targets: logo,
      y: 106,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .text(SCREEN_W / 2, 178, '10 FIGHTERS • 2 ARENAS • 45 VERSUS QUOTES', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    // 1 PLAYER vs 2 PLAYERS menu buttons
    this.buttons = [];
    const labels = ['1 PLAYER  (VS CPU)', '2 PLAYERS  (LOCAL)'];
    labels.forEach((lbl, idx) => {
      const by = 214 + idx * 34;
      const box = this.add
        .rectangle(0, 0, 210, 26, 0x101624, 0.92)
        .setStrokeStyle(2, idx === 0 ? 0xf59e0b : 0x64748b)
        .setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(0, 0, lbl, {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#ffffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5);
      const c = this.add.container(SCREEN_W / 2, by, [box, txt]);
      box.on('pointerover', () => {
        this.selectedIndex = idx;
        this.refreshHighlight();
        AUDIO.playUI(false);
      });
      box.on('pointerdown', () => {
        AUDIO.unlock();
        AUDIO.playUI(true);
        this.selectedIndex = idx;
        this.launchSelect();
      });
      this.buttons.push(c);
    });

    this.cursorTri = this.add
      .text(SCREEN_W / 2 - 122, 214, '▸', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#facc15',
      })
      .setOrigin(0.5);

    // CPU Difficulty row (Easy / Normal / Hard)
    this.add
      .text(SCREEN_W / 2, 286, 'CPU DIFFICULTY:', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    this.diffButtons = [];
    const diffs: CpuDifficulty[] = ['easy', 'normal', 'hard'];
    diffs.forEach((d, idx) => {
      const dx = SCREEN_W / 2 - 74 + idx * 74;
      const t = this.add
        .text(dx, 304, d.toUpperCase(), {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#cbd5e1',
          backgroundColor: '#182236',
          padding: { x: 8, y: 3 },
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => {
        AUDIO.unlock();
        AUDIO.playUI(false);
        this.diffIndex = idx;
        GAME_STATE.difficulty = d;
        this.refreshHighlight();
      });
      this.diffButtons.push(t);
    });

    // Blinking arcade prompt
    const prompt = this.add
      .text(SCREEN_W / 2, 338, 'PRESS ENTER / F / CROSS (✕) OR CLICK TO START', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#fde047',
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.25, duration: 550, yoyo: true, repeat: -1 });

    this.refreshHighlight();
  }

  private refreshHighlight(): void {
    this.cursorTri.setY(214 + this.selectedIndex * 34);
    this.buttons.forEach((c, idx) => {
      const rect = c.list[0] as Phaser.GameObjects.Rectangle;
      rect.setStrokeStyle(2, idx === this.selectedIndex ? 0xfacc15 : 0x475569);
      rect.setFillStyle(idx === this.selectedIndex ? 0x1e293b : 0x101624, 0.94);
    });
    const diffs: CpuDifficulty[] = ['easy', 'normal', 'hard'];
    this.diffButtons.forEach((t, idx) => {
      const active = idx === this.diffIndex;
      t.setStyle({
        color: active ? '#090c14' : '#cbd5e1',
        backgroundColor: active ? '#facc15' : '#182236',
      });
    });
    GAME_STATE.difficulty = diffs[this.diffIndex];
  }

  private launchSelect(): void {
    GAME_STATE.mode = this.selectedIndex === 0 ? '1p' : '2p';
    this.scene.start('SelectScene');
  }

  update(): void {
    this.bgPan += 0.25;
    this.bgImg.x = -((Math.sin(this.bgPan * 0.008) * 0.5 + 0.5) * (960 - SCREEN_W));

    const p1 = INPUT.getPlayerInput(0, true);
    if (INPUT.isKeyJustPressed('KeyW') || INPUT.isKeyJustPressed('ArrowUp')) {
      this.selectedIndex = (this.selectedIndex + 1) % 2;
      AUDIO.playUI(false);
      this.refreshHighlight();
    }
    if (INPUT.isKeyJustPressed('KeyS') || INPUT.isKeyJustPressed('ArrowDown')) {
      this.selectedIndex = (this.selectedIndex + 1) % 2;
      AUDIO.playUI(false);
      this.refreshHighlight();
    }
    if (INPUT.isKeyJustPressed('KeyA') || INPUT.isKeyJustPressed('ArrowLeft')) {
      this.diffIndex = (this.diffIndex + 2) % 3;
      AUDIO.playUI(false);
      this.refreshHighlight();
    }
    if (INPUT.isKeyJustPressed('KeyD') || INPUT.isKeyJustPressed('ArrowRight')) {
      this.diffIndex = (this.diffIndex + 1) % 3;
      AUDIO.playUI(false);
      this.refreshHighlight();
    }
    if (INPUT.isKeyJustPressed('Enter') || INPUT.isKeyJustPressed('Space') || p1.normalPressed || p1.throwPressed) {
      AUDIO.unlock();
      AUDIO.playUI(true);
      this.launchSelect();
    }
    INPUT.endFrame();
  }
}
