import Phaser from 'phaser';
import { FIGHTERS } from '../data/fighters';
import { SCREEN_H, SCREEN_W } from '../data/rules';
import { INPUT } from '../engine/InputManager';
import { AUDIO } from '../engine/SynthAudio';
import { GAME_STATE } from './GameState';

export class SelectScene extends Phaser.Scene {
  private p1Idx = 0;
  private p2Idx = 1;
  private step: 'p1' | 'p2' = 'p1';

  private p1Portrait!: Phaser.GameObjects.Image;
  private p2Portrait!: Phaser.GameObjects.Image;
  private p1NameTxt!: Phaser.GameObjects.Text;
  private p1TitleTxt!: Phaser.GameObjects.Text;
  private p1DescTxt!: Phaser.GameObjects.Text;
  private p2NameTxt!: Phaser.GameObjects.Text;
  private p2TitleTxt!: Phaser.GameObjects.Text;
  private p2DescTxt!: Phaser.GameObjects.Text;
  private p1Bars: Phaser.GameObjects.Rectangle[] = [];
  private p2Bars: Phaser.GameObjects.Rectangle[] = [];
  private cellBorders: Phaser.GameObjects.Rectangle[] = [];
  private stepBanner!: Phaser.GameObjects.Text;

  constructor() {
    super('SelectScene');
  }

  create(): void {
    AUDIO.playBgm('select');
    this.p1Idx = Math.max(0, FIGHTERS.findIndex((f) => f.id === GAME_STATE.p1Id));
    this.p2Idx = Math.max(0, FIGHTERS.findIndex((f) => f.id === GAME_STATE.p2Id));
    this.step = 'p1';

    // Dark CPS-2 navy backdrop with diagonal stripes
    this.add.rectangle(SCREEN_W / 2, SCREEN_H / 2, SCREEN_W, SCREEN_H, 0x0b1120);
    const gfx = this.add.graphics();
    gfx.lineStyle(2, 0x162038, 0.6);
    for (let x = -SCREEN_H; x < SCREEN_W + SCREEN_H; x += 20) {
      gfx.lineBetween(x, 0, x + SCREEN_H, SCREEN_H);
    }

    this.add
      .text(16, 10, 'SELECT FIGHTER', {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#fde047',
        fontStyle: 'bold',
      })
      .setOrigin(0, 0);

    this.stepBanner = this.add
      .text(SCREEN_W - 16, 12, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#38bdf8',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0);

    // P1 & P2 Detail Panels (top half)
    this.buildDetailPanel(14, 32, 'P1', 0x38bdf8, true);
    this.buildDetailPanel(328, 32, GAME_STATE.mode === '2p' ? 'P2' : 'CPU', 0xf97316, false);

    // 10-Fighter Grid (2 rows x 5 columns)
    this.cellBorders = [];
    const cellW = 114;
    const cellH = 44;
    const startX = 19;
    const startY = 230;
    const gapX = 8;
    const gapY = 8;

    FIGHTERS.forEach((f, idx) => {
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      const cx = startX + col * (cellW + gapX);
      const cy = startY + row * (cellH + gapY);

      const bg = this.add
        .rectangle(cx + cellW / 2, cy + cellH / 2, cellW, cellH, 0x131c31)
        .setStrokeStyle(2, 0x334155)
        .setInteractive({ useHandCursor: true });
      this.cellBorders.push(bg);

      this.add.image(cx + 22, cy + cellH / 2, `portrait_${f.id}`).setDisplaySize(36, 36);
      this.add
        .text(cx + 44, cy + 8, f.name, {
          fontFamily: 'monospace',
          fontSize: f.name.length > 10 ? '7px' : '9px',
          color: '#ffffff',
          fontStyle: 'bold',
          wordWrap: { width: 66 },
        })
        .setOrigin(0, 0);
      if (f.title) {
        this.add
          .text(cx + 44, cy + 22, f.title, {
            fontFamily: 'monospace',
            fontSize: '6.5px',
            color: '#94a3b8',
            wordWrap: { width: 66 },
          })
          .setOrigin(0, 0);
      }

      bg.on('pointerover', () => {
        if (this.step === 'p1') this.p1Idx = idx;
        else this.p2Idx = idx;
        AUDIO.playUI(false);
        this.refresh();
      });
      bg.on('pointerdown', () => {
        AUDIO.unlock();
        AUDIO.playUI(true);
        if (this.step === 'p1') {
          this.p1Idx = idx;
          this.step = 'p2';
          this.refresh();
        } else {
          this.p2Idx = idx;
          this.confirmSelection();
        }
      });
    });

    // Bottom navigation buttons
    const backBtn = this.add
      .text(18, 336, '← BACK (ESC)', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#cbd5e1',
        backgroundColor: '#1e293b',
        padding: { x: 8, y: 4 },
      })
      .setInteractive({ useHandCursor: true });
    backBtn.on('pointerdown', () => {
      AUDIO.playUI(false);
      this.scene.start('IntroScene');
    });

    const nextBtn = this.add
      .text(SCREEN_W - 18, 336, 'CONFIRM / ARENAS →', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#090c14',
        backgroundColor: '#facc15',
        padding: { x: 10, y: 4 },
        fontStyle: 'bold',
      })
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });
    nextBtn.on('pointerdown', () => {
      AUDIO.unlock();
      AUDIO.playUI(true);
      if (this.step === 'p1') {
        this.step = 'p2';
        this.refresh();
      } else {
        this.confirmSelection();
      }
    });

    this.refresh();
  }

  private buildDetailPanel(x: number, y: number, tag: string, color: number, isP1: boolean): void {
    const w = 298;
    const h = 190;
    this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x0f172a, 0.94).setStrokeStyle(2, color);

    // Portrait frame
    this.add.rectangle(x + 48, y + 48, 82, 82, 0x020617).setStrokeStyle(2, color);
    const portrait = this.add.image(x + 48, y + 48, 'portrait_alle').setDisplaySize(78, 78);

    this.add
      .text(x + 96, y + 7, tag, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: isP1 ? '#38bdf8' : '#fb923c',
        fontStyle: 'bold',
      });

    const nameTxt = this.add.text(x + 96, y + 18, '', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#ffffff',
      fontStyle: 'bold',
    });

    const titleTxt = this.add.text(x + 96, y + 34, '', {
      fontFamily: 'monospace',
      fontSize: '9px',
      color: '#fde047',
    });

    // 4 Stat bars: HP, STR, DEX, STA (Section 2 & 5.1)
    const statLabels = ['HP', 'STR', 'DEX', 'STA'];
    const statColors = [0x22c55e, 0xef4444, 0x38bdf8, 0xfacc15];
    const bars: Phaser.GameObjects.Rectangle[] = [];
    statLabels.forEach((sl, i) => {
      const sy = y + 50 + i * 11;
      this.add.text(x + 96, sy, sl, {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#94a3b8',
        fontStyle: 'bold',
      });
      this.add.rectangle(x + 124, sy + 4, 158, 6, 0x1e293b).setOrigin(0, 0.5);
      const fill = this.add.rectangle(x + 124, sy + 4, 60, 6, statColors[i]).setOrigin(0, 0.5);
      bars.push(fill);
    });

    // Description box (exact Section 6 description!)
    const descTxt = this.add.text(x + 8, y + 96, '', {
      fontFamily: 'monospace',
      fontSize: '8.5px',
      color: '#cbd5e1',
      wordWrap: { width: w - 16 },
      lineSpacing: 2,
    });

    if (isP1) {
      this.p1Portrait = portrait;
      this.p1NameTxt = nameTxt;
      this.p1TitleTxt = titleTxt;
      this.p1DescTxt = descTxt;
      this.p1Bars = bars;
    } else {
      this.p2Portrait = portrait;
      this.p2NameTxt = nameTxt;
      this.p2TitleTxt = titleTxt;
      this.p2DescTxt = descTxt;
      this.p2Bars = bars;
    }
  }

  private refresh(): void {
    const f1 = FIGHTERS[this.p1Idx];
    const f2 = FIGHTERS[this.p2Idx];

    this.p1Portrait.setTexture(`portrait_${f1.id}`);
    this.p1NameTxt.setText(f1.name);
    this.p1TitleTxt.setText(f1.title ?? ''); // THE MYSTERIOUS ONE: no title!
    this.p1DescTxt.setText(
      `${f1.description}\n[HEAVY] ${f1.heavyLabel} • [THROW] ${f1.throwable.label}\n[SUPER] ${f1.superMove.label}`
    );
    const s1 = [f1.stats.hp, f1.stats.str, f1.stats.dex, f1.stats.sta];
    s1.forEach((v, i) => (this.p1Bars[i].width = Math.round((v / 10) * 158)));

    this.p2Portrait.setTexture(`portrait_${f2.id}`);
    this.p2NameTxt.setText(f2.name + (f1.id === f2.id ? ' (ALT)' : ''));
    this.p2TitleTxt.setText(f2.title ?? '');
    this.p2DescTxt.setText(
      `${f2.description}\n[HEAVY] ${f2.heavyLabel} • [THROW] ${f2.throwable.label}\n[SUPER] ${f2.superMove.label}`
    );
    const s2 = [f2.stats.hp, f2.stats.str, f2.stats.dex, f2.stats.sta];
    s2.forEach((v, i) => (this.p2Bars[i].width = Math.round((v / 10) * 158)));

    this.stepBanner.setText(
      this.step === 'p1'
        ? 'PICKING PLAYER 1  (A/D/W/S + ENTER)'
        : GAME_STATE.mode === '2p'
          ? 'PICKING PLAYER 2  (ARROWS + ENTER)'
          : 'PICKING CPU OPPONENT  (ENTER TO CONTINUE)'
    );

    this.cellBorders.forEach((rect, idx) => {
      const is1 = idx === this.p1Idx;
      const is2 = idx === this.p2Idx;
      if (is1 && is2) rect.setStrokeStyle(3, 0xfacc15);
      else if (is1) rect.setStrokeStyle(2.5, 0x38bdf8);
      else if (is2) rect.setStrokeStyle(2.5, 0xf97316);
      else rect.setStrokeStyle(1.5, 0x334155);
    });
  }

  private confirmSelection(): void {
    GAME_STATE.p1Id = FIGHTERS[this.p1Idx].id;
    GAME_STATE.p2Id = FIGHTERS[this.p2Idx].id;
    this.scene.start('ArenaSelectScene');
  }

  update(): void {
    const p1 = INPUT.getPlayerInput(0, true);
    const moveIdx = (cur: number, dx: number, dy: number) => {
      const col = (cur % 5 + dx + 5) % 5;
      const row = (Math.floor(cur / 5) + dy + 2) % 2;
      return row * 5 + col;
    };

    let changed = false;
    if (INPUT.isKeyJustPressed('KeyA') || INPUT.isKeyJustPressed('ArrowLeft')) {
      if (this.step === 'p1') this.p1Idx = moveIdx(this.p1Idx, -1, 0);
      else this.p2Idx = moveIdx(this.p2Idx, -1, 0);
      changed = true;
    }
    if (INPUT.isKeyJustPressed('KeyD') || INPUT.isKeyJustPressed('ArrowRight')) {
      if (this.step === 'p1') this.p1Idx = moveIdx(this.p1Idx, 1, 0);
      else this.p2Idx = moveIdx(this.p2Idx, 1, 0);
      changed = true;
    }
    if (INPUT.isKeyJustPressed('KeyW') || INPUT.isKeyJustPressed('ArrowUp') || INPUT.isKeyJustPressed('KeyS') || INPUT.isKeyJustPressed('ArrowDown')) {
      if (this.step === 'p1') this.p1Idx = moveIdx(this.p1Idx, 0, 1);
      else this.p2Idx = moveIdx(this.p2Idx, 0, 1);
      changed = true;
    }
    if (changed) {
      AUDIO.playUI(false);
      this.refresh();
    }

    if (INPUT.isKeyJustPressed('Enter') || INPUT.isKeyJustPressed('Space') || p1.normalPressed || p1.throwPressed) {
      AUDIO.unlock();
      AUDIO.playUI(true);
      if (this.step === 'p1') {
        this.step = 'p2';
        this.refresh();
      } else {
        this.confirmSelection();
      }
    }
    if (INPUT.isKeyJustPressed('Escape')) {
      AUDIO.playUI(false);
      if (this.step === 'p2') {
        this.step = 'p1';
        this.refresh();
      } else {
        this.scene.start('IntroScene');
      }
    }
    INPUT.endFrame();
  }
}
