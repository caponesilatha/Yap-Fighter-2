import Phaser from 'phaser';
import { FIGHTER_MAP } from '../data/fighters';
import { SCREEN_H, SCREEN_W } from '../data/rules';
import { INPUT } from '../engine/InputManager';
import { AUDIO } from '../engine/SynthAudio';
import { GAME_STATE } from './GameState';

export class WinnerScene extends Phaser.Scene {
  private selected = 0;
  private btns: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('WinnerScene');
  }

  create(): void {
    AUDIO.playBgm('winner');
    this.selected = 0;

    const winnerId = GAME_STATE.winnerSlot === 0 ? GAME_STATE.p1Id : GAME_STATE.p2Id;
    const loserId = GAME_STATE.winnerSlot === 0 ? GAME_STATE.p2Id : GAME_STATE.p1Id;
    const winner = FIGHTER_MAP[winnerId];
    const loser = FIGHTER_MAP[loserId];

    this.add.rectangle(SCREEN_W / 2, SCREEN_H / 2, SCREEN_W, SCREEN_H, 0x0b1120);
    const gfx = this.add.graphics();
    gfx.fillStyle(winner.accentHex, 0.16);
    gfx.fillCircle(SCREEN_W / 2, 148, 120);

    this.add
      .text(SCREEN_W / 2, 24, `PLAYER ${GAME_STATE.winnerSlot + 1} VICTORY!`, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#38bdf8',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.add
      .text(SCREEN_W / 2, 48, `${winner.name} WINS!`, {
        fontFamily: 'monospace',
        fontSize: '28px',
        color: '#fde047',
        fontStyle: 'bold',
        stroke: '#09090b',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    // Winner Portrait + Victory Sprite
    this.add.rectangle(SCREEN_W / 2 - 78, 152, 118, 118, 0x020617).setStrokeStyle(3, 0xfacc15);
    this.add.image(SCREEN_W / 2 - 78, 152, `portrait_${winner.id}`).setDisplaySize(112, 112);

    this.add.sprite(SCREEN_W / 2 + 78, 206, `fighter_${winner.id}`, 0).setOrigin(0.5, 0.94);

    this.add
      .text(
        SCREEN_W / 2,
        234,
        `FINAL SCORE: ${GAME_STATE.wins[0]} - ${GAME_STATE.wins[1]}  (${winner.name} defeated ${loser.name})`,
        {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#cbd5e1',
        }
      )
      .setOrigin(0.5);

    const actions: Array<{ label: string; run: () => void }> = [
      { label: 'REMATCH', run: () => this.scene.start('FightScene') },
      { label: 'CHARACTER SELECT', run: () => this.scene.start('SelectScene') },
      { label: 'MAIN MENU', run: () => this.scene.start('IntroScene') },
    ];

    this.btns = actions.map((act, idx) => {
      const bx = SCREEN_W / 2 - 150 + idx * 150;
      const t = this.add
        .text(bx, 286, act.label, {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#ffffff',
          backgroundColor: '#1e293b',
          padding: { x: 12, y: 7 },
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerover', () => {
        this.selected = idx;
        AUDIO.playUI(false);
        this.refresh();
      });
      t.on('pointerdown', () => {
        AUDIO.playUI(true);
        act.run();
      });
      return t;
    });

    this.refresh();
  }

  private refresh(): void {
    this.btns.forEach((b, idx) => {
      const active = idx === this.selected;
      b.setStyle({
        color: active ? '#090c14' : '#ffffff',
        backgroundColor: active ? '#facc15' : '#1e293b',
      });
    });
  }

  update(): void {
    const p1 = INPUT.getPlayerInput(0, true);
    if (INPUT.isKeyJustPressed('KeyA') || INPUT.isKeyJustPressed('ArrowLeft')) {
      this.selected = (this.selected + 2) % 3;
      AUDIO.playUI(false);
      this.refresh();
    }
    if (INPUT.isKeyJustPressed('KeyD') || INPUT.isKeyJustPressed('ArrowRight')) {
      this.selected = (this.selected + 1) % 3;
      AUDIO.playUI(false);
      this.refresh();
    }
    if (INPUT.isKeyJustPressed('Enter') || INPUT.isKeyJustPressed('Space') || p1.normalPressed) {
      AUDIO.playUI(true);
      if (this.selected === 0) this.scene.start('FightScene');
      else if (this.selected === 1) this.scene.start('SelectScene');
      else this.scene.start('IntroScene');
    }
    INPUT.endFrame();
  }
}
