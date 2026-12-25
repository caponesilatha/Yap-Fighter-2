import Phaser from 'phaser';
import { ARENA_MAP } from '../data/arenas';
import { FIGHTER_MAP } from '../data/fighters';
import {
  FLOOR_Y,
  MAX_FIGHTER_SPREAD,
  ROUNDS_TO_WIN,
  ROUND_SECONDS,
  SCREEN_H,
  SCREEN_W,
  TICKS_PER_SEC,
} from '../data/rules';
import { AIController } from '../engine/AIController';
import {
  FighterEntity,
  type ActiveProjectile,
  type BoxRect,
} from '../engine/FighterEntity';
import { INPUT, type PlayerInputState } from '../engine/InputManager';
import { AUDIO } from '../engine/SynthAudio';
import { FRAMES_STORE, GAME_STATE } from './GameState';

interface PendingBolt {
  ownerSlot: 0 | 1;
  x: number;
  delayTicks: number;
  fired: boolean;
  hitEnemy: boolean;
}

interface ActiveSuperAction {
  ownerSlot: 0 | 1;
  kind: string;
  tick: number;
  hitsLanded: number;
  hitDone: boolean;
  bolts: PendingBolt[];
}

const BELT_COLORS = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0xa855f7, 0xf97316, 0xec4899];

export class FightScene extends Phaser.Scene {
  public fighters: [FighterEntity, FighterEntity] | null = null;
  private projectiles: ActiveProjectile[] = [];
  private activeSupers: ActiveSuperAction[] = [];
  private ai!: AIController;

  private arenaWidth = 960;
  private accumMs = 0;
  private round = 1;
  private roundTimer = ROUND_SECONDS;
  private timerTicks = 0;
  private phase: 'intro' | 'fight' | 'ko' = 'intro';
  private phaseTicks = 0;
  private hitstopTicks = 0;
  private paused = false;
  private sceneTick = 0;

  // Arena moving details
  private flyNeonOverlay: Phaser.GameObjects.Image | null = null;
  private flyNeonBlinkTicks = 0;
  private flyWallGecko: Phaser.GameObjects.Sprite | null = null;
  private flyOwner: Phaser.GameObjects.Sprite | null = null;
  private flyOwnerKoTicks = 0;
  private ss80PennySleep: Phaser.GameObjects.Sprite | null = null;
  private ss80TvGfx: Phaser.GameObjects.Graphics | null = null;
  private ss80TvRect = { x: 782, y: 164, w: 46, h: 34 };

  // World-space VFX & Debug graphics
  private fxGfx!: Phaser.GameObjects.Graphics;
  private debugGfx!: Phaser.GameObjects.Graphics;
  private sparks: Array<{ x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: number; size: number }> = [];

  // Screen-space CPS-2 HUD
  private hudContainer!: Phaser.GameObjects.Container;
  private p1HpFill!: Phaser.GameObjects.Rectangle;
  private p1HpTrail!: Phaser.GameObjects.Rectangle;
  private p2HpFill!: Phaser.GameObjects.Rectangle;
  private p2HpTrail!: Phaser.GameObjects.Rectangle;
  private p1StaFill!: Phaser.GameObjects.Rectangle;
  private p2StaFill!: Phaser.GameObjects.Rectangle;
  private p1SupFill!: Phaser.GameObjects.Rectangle;
  private p2SupFill!: Phaser.GameObjects.Rectangle;
  private p1SupTxt!: Phaser.GameObjects.Text;
  private p2SupTxt!: Phaser.GameObjects.Text;
  private timerTxt!: Phaser.GameObjects.Text;
  private p1Pips: Phaser.GameObjects.Rectangle[] = [];
  private p2Pips: Phaser.GameObjects.Rectangle[] = [];
  private comboTxtP1!: Phaser.GameObjects.Text;
  private comboTxtP2!: Phaser.GameObjects.Text;
  private bannerTxt!: Phaser.GameObjects.Text;
  private bannerSubTxt!: Phaser.GameObjects.Text;
  private pauseBox!: Phaser.GameObjects.Container;
  private playgroundReadout: Phaser.GameObjects.Text | null = null;

  constructor() {
    super('FightScene');
  }

  create(): void {
    const arena = ARENA_MAP[GAME_STATE.arenaId];
    this.arenaWidth = arena.width;
    this.ai = new AIController(GAME_STATE.difficulty);
    this.projectiles = [];
    this.activeSupers = [];
    this.sparks = [];
    this.accumMs = 0;
    this.paused = false;
    this.sceneTick = 0;
    this.round = 1;
    GAME_STATE.wins = [0, 0];

    AUDIO.playBgm(arena.bgmTrack);

    // Camera bounds for wide arena
    this.cameras.main.setBounds(0, 0, this.arenaWidth, SCREEN_H);

    // Build Arena Background + Moving Details (Section 8!)
    this.buildArena(arena.id);

    // Spawn Fighters (mirror match uses alt clothes palette for P2!)
    const f1Def = FIGHTER_MAP[GAME_STATE.p1Id];
    const f2Def = FIGHTER_MAP[GAME_STATE.p2Id];
    const isMirror = f1Def.id === f2Def.id;
    const mid = this.arenaWidth / 2;

    const p1 = new FighterEntity(this, f1Def, 0, mid - 95, 1, false, FRAMES_STORE[f1Def.id] ?? null);
    const p2 = new FighterEntity(this, f2Def, 1, mid + 95, -1, isMirror, FRAMES_STORE[f2Def.id] ?? null);
    this.fighters = [p1, p2];

    this.fxGfx = this.add.graphics().setDepth(25);
    this.debugGfx = this.add.graphics().setDepth(35);

    this.buildHUD();
    this.buildPauseOverlay();
    this.startRound();
  }

  private buildArena(arenaId: 'fly' | 'ss80'): void {
    this.flyNeonOverlay = null;
    this.flyWallGecko = null;
    this.flyOwner = null;
    this.ss80PennySleep = null;
    this.ss80TvGfx = null;

    if (arenaId === 'fly') {
      this.add.image(0, 0, 'arena_fly_stage').setOrigin(0, 0).setDepth(0);
      // Glowing neon gecko overlay that blinks on heavy hits!
      this.flyNeonOverlay = this.add
        .image(0, 0, 'arena_fly_neon')
        .setOrigin(0, 0)
        .setDepth(1)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.18);

      // Small gecko crawling along the brick/gallery wall
      this.flyWallGecko = this.add.sprite(120, 128, 'arena_fly_gecko', 0).setDepth(2);

      // Albanian bar owner behind the bar counter drying glasses & shaking head at K.O.
      this.flyOwner = this.add.sprite(336, 214, 'arena_fly_owner', 0).setDepth(2);
    } else {
      this.add.image(0, 0, 'arena_ss80_stage').setOrigin(0, 0).setDepth(0);
      const meta = this.cache.json.get('arena_ss80_meta') as
        | { tvRect: { x: number; y: number; w: number; h: number }; sofaPos: { x: number; y: number } }
        | undefined;
      if (meta?.tvRect) this.ss80TvRect = meta.tvRect;

      // Penny sleeps on the living-room sofa ONLY when Alle is NOT fighting! (Section 8)
      const alleFighting = GAME_STATE.p1Id === 'alle' || GAME_STATE.p2Id === 'alle';
      if (!alleFighting) {
        const sx = meta?.sofaPos?.x ?? 612;
        const sy = meta?.sofaPos?.y ?? 212;
        this.ss80PennySleep = this.add.sprite(sx, sy, 'arena_ss80_penny', 0).setDepth(2);
      }

      // Live mini-match TV screen graphics!
      this.ss80TvGfx = this.add.graphics().setDepth(2);
    }
  }

  private buildHUD(): void {
    const [p1, p2] = this.fighters!;
    this.hudContainer = this.add.container(0, 0).setScrollFactor(0).setDepth(40);

    // Top CPS-2 Portraits (SS80 aesthetic!)
    const p1Frame = this.add.rectangle(28, 28, 44, 44, 0x090c14).setStrokeStyle(2, 0x38bdf8);
    const p1Img = this.add.image(28, 28, `portrait_${p1.def.id}`).setDisplaySize(40, 40);
    const p2Frame = this.add.rectangle(SCREEN_W - 28, 28, 44, 44, 0x090c14).setStrokeStyle(2, 0xf97316);
    const p2Img = this.add.image(SCREEN_W - 28, 28, `portrait_${p2.def.id}`).setDisplaySize(40, 40).setFlipX(true);

    // Health Bars (emerald green + gold border + trailing amber-red fill!)
    const barW = 224;
    const barH = 14;
    const p1BarX = 56;
    const p2BarX = SCREEN_W - 56 - barW;
    const barY = 14;

    const p1HpBg = this.add.rectangle(p1BarX, barY, barW, barH, 0x0f172a).setOrigin(0, 0).setStrokeStyle(2, 0xf59e0b);
    this.p1HpTrail = this.add.rectangle(p1BarX + barW, barY + 1, barW, barH - 2, 0xdc2626).setOrigin(1, 0);
    this.p1HpFill = this.add.rectangle(p1BarX + barW, barY + 1, barW, barH - 2, 0x22c55e).setOrigin(1, 0);

    const p2HpBg = this.add.rectangle(p2BarX, barY, barW, barH, 0x0f172a).setOrigin(0, 0).setStrokeStyle(2, 0xf59e0b);
    this.p2HpTrail = this.add.rectangle(p2BarX, barY + 1, barW, barH - 2, 0xdc2626).setOrigin(0, 0);
    this.p2HpFill = this.add.rectangle(p2BarX, barY + 1, barW, barH - 2, 0x22c55e).setOrigin(0, 0);

    // Fighter Names & Titles
    const p1Label = p1.def.title ? `${p1.def.name} • ${p1.def.title}` : p1.def.name;
    const p2Label = p2.def.title ? `${p2.def.name} • ${p2.def.title}` : p2.def.name;
    const p1Name = this.add.text(p1BarX, barY + 16, p1Label.toUpperCase(), {
      fontFamily: 'monospace',
      fontSize: '8px',
      color: '#ffffff',
      fontStyle: 'bold',
      stroke: '#09090b',
      strokeThickness: 3,
    });
    const p2Name = this.add
      .text(p2BarX + barW, barY + 16, p2Label.toUpperCase(), {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#ffffff',
        fontStyle: 'bold',
        stroke: '#09090b',
        strokeThickness: 3,
      })
      .setOrigin(1, 0);

    // Stamina Bars (under name)
    const staW = 156;
    const staY = barY + 28;
    const p1StaBg = this.add.rectangle(p1BarX, staY, staW, 5, 0x0f172a).setOrigin(0, 0).setStrokeStyle(1, 0x475569);
    this.p1StaFill = this.add.rectangle(p1BarX, staY, staW, 5, 0x38bdf8).setOrigin(0, 0);
    const p2StaBg = this.add.rectangle(p2BarX + barW - staW, staY, staW, 5, 0x0f172a).setOrigin(0, 0).setStrokeStyle(1, 0x475569);
    this.p2StaFill = this.add.rectangle(p2BarX + barW, staY, staW, 5, 0x38bdf8).setOrigin(1, 0);

    // Super Bars (directly under stamina bar — Section 5.5!)
    const supY = staY + 7;
    const p1SupBg = this.add.rectangle(p1BarX, supY, staW, 6, 0x0f172a).setOrigin(0, 0).setStrokeStyle(1, 0xf59e0b);
    this.p1SupFill = this.add.rectangle(p1BarX, supY, 0, 6, 0xf59e0b).setOrigin(0, 0);
    this.p1SupTxt = this.add.text(p1BarX + staW + 4, supY - 2, '', {
      fontFamily: 'monospace',
      fontSize: '7px',
      color: '#fde047',
      fontStyle: 'bold',
      stroke: '#09090b',
      strokeThickness: 2,
    });

    const p2SupBg = this.add.rectangle(p2BarX + barW - staW, supY, staW, 6, 0x0f172a).setOrigin(0, 0).setStrokeStyle(1, 0xf59e0b);
    this.p2SupFill = this.add.rectangle(p2BarX + barW, supY, 0, 6, 0xf59e0b).setOrigin(1, 0);
    this.p2SupTxt = this.add
      .text(p2BarX + barW - staW - 4, supY - 2, '', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: '#fde047',
        fontStyle: 'bold',
        stroke: '#09090b',
        strokeThickness: 2,
      })
      .setOrigin(1, 0);

    // Octagonal Center Timer (SS80 arcade signature!)
    const timerGfx = this.add.graphics();
    timerGfx.fillStyle(0x090c14, 0.96);
    timerGfx.lineStyle(2, 0xe2e8f0, 1);
    const tx = SCREEN_W / 2;
    const ty = 26;
    const oct = [
      { x: tx - 14, y: ty - 18 },
      { x: tx + 14, y: ty - 18 },
      { x: tx + 22, y: ty - 10 },
      { x: tx + 22, y: ty + 10 },
      { x: tx + 14, y: ty + 18 },
      { x: tx - 14, y: ty + 18 },
      { x: tx - 22, y: ty + 10 },
      { x: tx - 22, y: ty - 10 },
    ];
    timerGfx.fillPoints(oct, true);
    timerGfx.strokePoints(oct, true);

    this.timerTxt = this.add
      .text(tx, ty, GAME_STATE.isPlayground ? '∞' : '60', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#fde047',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    // Round Win Pips
    this.p1Pips = [];
    this.p2Pips = [];
    for (let i = 0; i < ROUNDS_TO_WIN; i++) {
      const pip1 = this.add.rectangle(tx - 32 - i * 11, 40, 7, 7, 0x1e293b).setStrokeStyle(1, 0xf59e0b);
      const pip2 = this.add.rectangle(tx + 32 + i * 11, 40, 7, 7, 0x1e293b).setStrokeStyle(1, 0xf59e0b);
      this.p1Pips.push(pip1);
      this.p2Pips.push(pip2);
    }

    // Combo counters
    this.comboTxtP1 = this.add.text(18, 72, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#38bdf8',
      fontStyle: 'bold',
      stroke: '#09090b',
      strokeThickness: 4,
    });
    this.comboTxtP2 = this.add
      .text(SCREEN_W - 18, 72, '', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#fb923c',
        fontStyle: 'bold',
        stroke: '#09090b',
        strokeThickness: 4,
      })
      .setOrigin(1, 0);

    // Center Round / KO Banner
    this.bannerTxt = this.add
      .text(SCREEN_W / 2, 152, '', {
        fontFamily: 'monospace',
        fontSize: '34px',
        color: '#fde047',
        fontStyle: 'bold',
        stroke: '#09090b',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.bannerSubTxt = this.add
      .text(SCREEN_W / 2, 184, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
        fontStyle: 'bold',
        stroke: '#09090b',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    this.hudContainer.add([
      p1Frame, p1Img, p2Frame, p2Img,
      p1HpBg, this.p1HpTrail, this.p1HpFill,
      p2HpBg, this.p2HpTrail, this.p2HpFill,
      p1Name, p2Name,
      p1StaBg, this.p1StaFill, p2StaBg, this.p2StaFill,
      p1SupBg, this.p1SupFill, this.p1SupTxt,
      p2SupBg, this.p2SupFill, this.p2SupTxt,
      timerGfx, this.timerTxt,
      ...this.p1Pips, ...this.p2Pips,
      this.comboTxtP1, this.comboTxtP2,
      this.bannerTxt, this.bannerSubTxt,
    ]);

    if (GAME_STATE.isPlayground) {
      this.playgroundReadout = this.add
        .text(10, SCREEN_H - 18, 'PLAYGROUND LIVE FRAME DATA', {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#fde047',
          backgroundColor: 'rgba(9,12,20,0.82)',
          padding: { x: 6, y: 2 },
        })
        .setScrollFactor(0)
        .setDepth(42);
    }
  }

  private buildPauseOverlay(): void {
    const dim = this.add.rectangle(SCREEN_W / 2, SCREEN_H / 2, SCREEN_W, SCREEN_H, 0x000000, 0.65);
    const panel = this.add.rectangle(SCREEN_W / 2, SCREEN_H / 2, 220, 150, 0x101624).setStrokeStyle(2, 0xf59e0b);
    const title = this.add
      .text(SCREEN_W / 2, SCREEN_H / 2 - 52, 'PAUSED', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#fde047',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const makeBtn = (y: number, label: string, onClick: () => void) => {
      const t = this.add
        .text(SCREEN_W / 2, y, label, {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#ffffff',
          backgroundColor: '#1e293b',
          padding: { x: 14, y: 5 },
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', onClick);
      return t;
    };

    const b1 = makeBtn(SCREEN_H / 2 - 16, 'RESUME (ESC)', () => this.togglePause());
    const b2 = makeBtn(SCREEN_H / 2 + 16, 'CHARACTER SELECT', () => {
      this.paused = false;
      this.scene.start('SelectScene');
    });
    const b3 = makeBtn(SCREEN_H / 2 + 48, 'INTRO MENU', () => {
      this.paused = false;
      this.scene.start('IntroScene');
    });

    this.pauseBox = this.add.container(0, 0, [dim, panel, title, b1, b2, b3]).setScrollFactor(0).setDepth(50).setVisible(false);
  }

  private togglePause(): void {
    this.paused = !this.paused;
    this.pauseBox.setVisible(this.paused);
  }

  private startRound(): void {
    const [p1, p2] = this.fighters!;
    const mid = this.arenaWidth / 2;
    p1.resetRound(mid - 95, 1);
    p2.resetRound(mid + 95, -1);

    if (GAME_STATE.isPlayground) {
      p1.superBar = 1.0;
      p2.superBar = 1.0;
    }

    for (const pr of this.projectiles) pr.sprite.destroy();
    this.projectiles = [];
    this.activeSupers = [];

    this.roundTimer = ROUND_SECONDS;
    this.timerTicks = 0;
    this.hitstopTicks = 0;

    if (GAME_STATE.isPlayground) {
      this.phase = 'fight';
      this.bannerTxt.setText('');
      this.bannerSubTxt.setText('');
    } else {
      this.phase = 'intro';
      this.phaseTicks = 86;
      this.bannerTxt.setText(this.round === 3 ? 'FINAL ROUND' : `ROUND ${this.round}`);
      this.bannerSubTxt.setText('GET READY');
    }
    this.cameras.main.scrollX = mid - SCREEN_W / 2;
  }

  private spawnShout(f: FighterEntity, text: string, color = '#fef08a'): void {
    const bx = Phaser.Math.Clamp(f.x, this.cameras.main.scrollX + 74, this.cameras.main.scrollX + SCREEN_W - 74);
    const by = Math.max(66, f.y - 118);
    const lbl = this.add
      .text(bx, by, `“${text}”`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color,
        backgroundColor: '#090c14',
        padding: { x: 5, y: 2 },
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(32);

    this.tweens.add({
      targets: lbl,
      y: by - 18,
      alpha: 0,
      duration: 950,
      ease: 'Cubic.easeOut',
      onComplete: () => lbl.destroy(),
    });
  }

  private spawnSparks(x: number, y: number, color: number, count: number): void {
    // Section 2: Cartoon style. Hits make sparks, no blood.
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 4.4;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.6,
        life: 10 + Math.floor(Math.random() * 10),
        maxLife: 20,
        color: i % 3 === 0 ? 0xffffff : color,
        size: 2 + Math.floor(Math.random() * 3),
      });
    }
  }

  private spawnProjectileFor(f: FighterEntity): void {
    AUDIO.playThrow();
    const th = f.def.throwable;
    const isFloor = th.path === 'floor';
    const baseY = isFloor ? FLOOR_Y - 12 : FLOOR_Y - 63; // Section 5.4: floor 0-24px, chest 55-71px

    const spawnOne = (texKey: string, offsetX: number, speed: number, damage: number, tint?: number, spin = false) => {
      const spr = this.add.sprite(f.x + f.facing * (34 + offsetX), baseY, texKey).setDepth(15);
      spr.setFlipX(f.facing === -1);
      if (tint !== undefined) spr.setTint(tint);
      this.projectiles.push({
        ownerSlot: f.slot,
        sprite: spr,
        kind: th.kind,
        x: spr.x,
        y: baseY,
        vx: f.facing * speed,
        vy: 0,
        damage,
        path: th.path,
        spin,
        alive: true,
      });
    };

    if (th.kind === 'cig_bottle') {
      // Section 6.6: first throw cigarette (30, 5.6), next bottle (42, 3.8)
      const isCig = f.throwToggle % 2 === 0;
      f.throwToggle++;
      spawnOne(
        isCig ? 'prop_cigarette' : 'prop_bottle',
        0,
        isCig ? th.speed : (th.altSpeed ?? 3.8),
        isCig ? th.damage : (th.altDamage ?? 42),
        undefined,
        !isCig
      );
    } else if (th.kind === 'sickle_hammer') {
      // Section 6.7: first throw red sickle (50, 5.2), next red hammer (62, 4.0), spinning!
      const isSickle = f.throwToggle % 2 === 0;
      f.throwToggle++;
      spawnOne(
        isSickle ? 'prop_sickle' : 'prop_hammer',
        0,
        isSickle ? th.speed : (th.altSpeed ?? 4.0),
        isSickle ? th.damage : (th.altDamage ?? 62),
        undefined,
        true
      );
    } else if (th.kind === 'belt') {
      // Section 6.4: color changes at every throw!
      const tint = BELT_COLORS[f.throwToggle % BELT_COLORS.length];
      f.throwToggle++;
      spawnOne('prop_belt', 0, th.speed, th.damage, tint, true);
    } else if (th.kind === 'mp40_burst') {
      // Section 6.10: 3 bullets 22 px apart, 24 damage each
      for (let i = 0; i < 3; i++) {
        spawnOne('prop_mp40_bullet', i * 22, th.speed, th.damage);
      }
    } else {
      const propMap: Record<string, string> = {
        penny: 'prop_penny',
        claude_bot: 'prop_claude_bot',
        banknotes: 'prop_banknotes',
        drone: 'prop_drone',
        physics_book: 'prop_physics_book',
        mozzarella: 'prop_mozzarella',
      };
      spawnOne(propMap[th.kind] ?? 'prop_banknotes', 0, th.speed, th.damage, undefined, th.kind === 'physics_book' || th.kind === 'mozzarella');
    }
  }

  private triggerSuperFor(f: FighterEntity): void {
    AUDIO.playSuperPrep();
    const s = f.def.superMove;
    this.cameras.main.shake(120, 0.008);
    if (this.flyNeonOverlay) this.flyNeonBlinkTicks = 24;

    // Pure Boost Supers (unblockable, bar stays 0 during boost except Pietro)
    if (s.type === 'boost') {
      f.boostKind = s.kind;
      f.boostTicks = Math.round((s.durationSec ?? 6) * TICKS_PER_SEC);
      f.superTicks = 22;
      this.spawnSparks(f.x, f.y - 60, f.def.accentHex, 18);
      return;
    }

    // Attack / Attack-then-Boost Supers
    if (s.kind === 'gere_bike') {
      // Rides 160 px forward, hits 3 times (80 dmg each, no decay, 3rd knocks down), stopped by enemy throwable
      f.superTicks = 26;
      f.vx = f.facing * (160 / 24);
      this.activeSupers.push({ ownerSlot: f.slot, kind: s.kind, tick: 0, hitsLanded: 0, hitDone: false, bolts: [] });
    } else if (s.kind === 'gabri_bolts') {
      // 3 bolts from above at 60, 130, 200 px in front, 8 ticks apart; locked until last bolt lands
      f.superTicks = 34;
      f.vx = 0;
      const bolts: PendingBolt[] = [60, 130, 200].map((dist, idx) => ({
        ownerSlot: f.slot,
        x: Phaser.Math.Clamp(f.x + f.facing * dist, 24, this.arenaWidth - 24),
        delayTicks: 6 + idx * 8,
        fired: false,
        hitEnemy: false,
      }));
      this.activeSupers.push({ ownerSlot: f.slot, kind: s.kind, tick: 0, hitsLanded: 0, hitDone: false, bolts });
    } else if (s.kind === 'nick_phase') {
      // Dashes 110 px half-transparent (throwables pass through), 225 knockdown punch, then 5s 1.3x speed boost
      f.superTicks = 22;
      f.isPhasing = true;
      f.vx = f.facing * (110 / 16);
      this.activeSupers.push({ ownerSlot: f.slot, kind: s.kind, tick: 0, hitsLanded: 0, hitDone: false, bolts: [] });
    } else if (s.kind === 'andre_flash') {
      // Reaches 50 px further than normal, 150 dmg + 45-tick stun (no stun if blocked)
      f.superTicks = 20;
      this.activeSupers.push({ ownerSlot: f.slot, kind: s.kind, tick: 0, hitsLanded: 0, hitDone: false, bolts: [] });
    } else if (s.kind === 'mysterious_beam') {
      // Straight sanitizer beam at chest height +260 px reach, 265 dmg, knockdown, crouching avoids it!
      f.superTicks = 26;
      this.activeSupers.push({ ownerSlot: f.slot, kind: s.kind, tick: 0, hitsLanded: 0, hitDone: false, bolts: [] });
    }
  }

  private rectsOverlap(a: BoxRect, b: BoxRect): boolean {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  private getPlaygroundDummyInput(dummy: FighterEntity, p1: FighterEntity): PlayerInputState {
    const mode = GAME_STATE.playgroundDummyMode;
    const base: PlayerInputState = {
      left: false,
      right: false,
      up: false,
      down: false,
      block: false,
      normalPressed: false,
      heavyPressed: false,
      throwPressed: false,
      superPressed: false,
      pausePressed: false,
      height: 'mid',
    };
    if (mode === 'block_high') { base.block = true; base.up = true; base.height = 'high'; }
    else if (mode === 'block_mid') { base.block = true; base.height = 'mid'; }
    else if (mode === 'block_low') { base.block = true; base.down = true; base.height = 'low'; }
    else if (mode === 'jump' && dummy.grounded && this.sceneTick % 75 === 0) { base.up = true; }
    else if (mode === 'attack' && Math.abs(dummy.x - p1.x) < 95 && this.sceneTick % 45 === 0) { base.normalPressed = true; }
    return base;
  }

  private stepSimulation(): void {
    this.sceneTick++;
    const [p1, p2] = this.fighters!;

    // Arena Moving Details
    if (this.flyNeonOverlay) {
      if (this.flyNeonBlinkTicks > 0) {
        this.flyNeonBlinkTicks--;
        this.flyNeonOverlay.setAlpha(this.flyNeonBlinkTicks % 4 < 2 ? 0.95 : 0.05);
      } else {
        this.flyNeonOverlay.setAlpha(0.18 + Math.sin(this.sceneTick * 0.05) * 0.06);
      }
    }
    if (this.flyWallGecko) {
      this.flyWallGecko.x += 0.35;
      if (this.flyWallGecko.x > 520) this.flyWallGecko.x = 75;
      this.flyWallGecko.setFrame(Math.floor(this.sceneTick / 12) % 2);
    }
    if (this.flyOwner) {
      if (this.flyOwnerKoTicks > 0) {
        this.flyOwnerKoTicks--;
        this.flyOwner.setFrame(2);
        this.flyOwner.setFlipX(Math.floor(this.flyOwnerKoTicks / 8) % 2 === 0);
      } else {
        this.flyOwner.setFlipX(false);
        this.flyOwner.setFrame(Math.floor(this.sceneTick / 18) % 2);
      }
    }
    if (this.ss80PennySleep) {
      this.ss80PennySleep.setFrame(Math.floor(this.sceneTick / 32) % 2);
    }

    if (this.hitstopTicks > 0) {
      this.hitstopTicks--;
      return;
    }

    // Playground auto-regen
    if (GAME_STATE.isPlayground) {
      if (p2.state === 'idle' && p2.hp < p2.maxHp) p2.hp = Math.min(p2.maxHp, p2.hp + 14);
      if (p1.state === 'idle' && p1.hp < p1.maxHp) p1.hp = Math.min(p1.maxHp, p1.hp + 14);
      p1.superBar = Math.min(1, p1.superBar + 0.015);
    }

    // Round phase transitions
    let canAct = false;
    if (this.phase === 'intro') {
      this.phaseTicks--;
      if (this.phaseTicks === 28) {
        this.bannerTxt.setText('FIGHT!');
        this.bannerSubTxt.setText('');
        AUDIO.playHit(true);
      }
      if (this.phaseTicks <= 0) {
        this.phase = 'fight';
        this.bannerTxt.setText('');
      }
    } else if (this.phase === 'fight') {
      canAct = true;
      if (!GAME_STATE.isPlayground) {
        this.timerTicks++;
        if (this.timerTicks >= TICKS_PER_SEC) {
          this.timerTicks = 0;
          this.roundTimer--;
          if (this.roundTimer <= 0) {
            // Section 2: fighter with higher share of health left wins the round
            const share1 = p1.hp / p1.maxHp;
            const share2 = p2.hp / p2.maxHp;
            this.finishRound(share1 >= share2 ? 0 : 1, 'TIME OVER!');
          }
        }
      }
    } else if (this.phase === 'ko') {
      this.phaseTicks--;
      if (this.phaseTicks <= 0) {
        if (GAME_STATE.wins[0] >= ROUNDS_TO_WIN || GAME_STATE.wins[1] >= ROUNDS_TO_WIN) {
          GAME_STATE.winnerSlot = GAME_STATE.wins[0] >= ROUNDS_TO_WIN ? 0 : 1;
          this.scene.start('WinnerScene');
          return;
        }
        this.round++;
        this.startRound();
        return;
      }
    }

    const p1Inp = INPUT.getPlayerInput(0, GAME_STATE.mode === '1p' || GAME_STATE.isPlayground);
    const p2Inp = GAME_STATE.isPlayground
      ? this.getPlaygroundDummyInput(p2, p1)
      : GAME_STATE.mode === '2p'
        ? INPUT.getPlayerInput(1, false)
        : this.ai.getInput(p2, p1, this.projectiles);

    const cb = {
      onSpawnProjectile: (f: FighterEntity) => this.spawnProjectileFor(f),
      onShout: (f: FighterEntity, t: string, c?: string) => this.spawnShout(f, t, c),
      onHeavyImpact: () => {
        if (this.flyNeonOverlay) this.flyNeonBlinkTicks = 18;
      },
      onTriggerSuper: (f: FighterEntity) => this.triggerSuperFor(f),
    };

    const p1ProjCount = this.projectiles.filter((pr) => pr.alive && pr.ownerSlot === 0).length;
    const p2ProjCount = this.projectiles.filter((pr) => pr.alive && pr.ownerSlot === 1).length;

    p1.step(p1Inp, p2, this.arenaWidth, canAct, cb, p1ProjCount);
    p2.step(p2Inp, p1, this.arenaWidth, canAct, cb, p2ProjCount);

    // Body push separation + max 540px camera spread (Section 8!)
    const dx = p2.x - p1.x;
    const minSep = 36;
    if (Math.abs(dx) < minSep && Math.abs(p1.y - p2.y) < 70) {
      const push = (minSep - Math.abs(dx)) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      p1.x = Phaser.Math.Clamp(p1.x - dir * push, 30, this.arenaWidth - 30);
      p2.x = Phaser.Math.Clamp(p2.x + dir * push, 30, this.arenaWidth - 30);
    }
    if (Math.abs(p2.x - p1.x) > MAX_FIGHTER_SPREAD) {
      const mid = (p1.x + p2.x) / 2;
      const dir = p2.x >= p1.x ? 1 : -1;
      p1.x = mid - dir * (MAX_FIGHTER_SPREAD / 2);
      p2.x = mid + dir * (MAX_FIGHTER_SPREAD / 2);
    }
    p1.syncVisuals();
    p2.syncVisuals();

    // Melee Hitbox Checks
    this.resolveMeleeHits(p1, p2);
    this.resolveMeleeHits(p2, p1);

    // Active Attack Supers
    this.stepActiveSupers();

    // Projectiles & Clashes
    this.stepProjectiles();

    // Check KO
    if (this.phase === 'fight' && !GAME_STATE.isPlayground) {
      if (p1.hp <= 0 || p2.hp <= 0) {
        const winner: 0 | 1 = p2.hp <= 0 ? 0 : 1;
        this.finishRound(winner, 'K.O.!');
      }
    }

    // Group Camera tracking midpoint smoothly
    const targetCamX = Phaser.Math.Clamp((p1.x + p2.x) / 2 - SCREEN_W / 2, 0, this.arenaWidth - SCREEN_W);
    this.cameras.main.scrollX += (targetCamX - this.cameras.main.scrollX) * 0.16;
  }

  private resolveMeleeHits(att: FighterEntity, def: FighterEntity): void {
    if (att.attackHitDone || !att.currentAttack) return;
    const hb = att.getActiveHitbox();
    if (!hb) return;
    const hurt = def.getHurtbox();
    if (!this.rectsOverlap(hb, hurt)) return;

    att.attackHitDone = true;
    const spec = att.currentAttack;
    const res = def.receiveHit({
      attacker: att,
      rawDamage: spec.damage,
      height: spec.height,
    });

    const hx = (Math.max(hb.x, hurt.x) + Math.min(hb.x + hb.w, hurt.x + hurt.w)) / 2;
    const hy = (Math.max(hb.y, hurt.y) + Math.min(hb.y + hb.h, hurt.y + hurt.h)) / 2;

    if (res.outcome === 'evaded') return;
    if (res.guardBroken) {
      AUDIO.playGuardBreak();
      this.spawnSparks(hx, hy, 0xfacc15, 16);
      this.spawnShout(def, 'GUARD BREAK!', '#ef4444');
      this.hitstopTicks = 7;
      this.cameras.main.shake(120, 0.008);
    } else if (res.outcome === 'blocked' || res.outcome === 'wrong_block') {
      AUDIO.playBlock(res.outcome === 'wrong_block');
      this.spawnSparks(hx, hy, res.outcome === 'wrong_block' ? 0xfb923c : 0x38bdf8, 8);
      this.hitstopTicks = 3;
    } else {
      AUDIO.playHit(spec.isHeavy);
      this.spawnSparks(hx, hy, spec.isHeavy ? 0xfacc15 : 0xfef08a, spec.isHeavy ? 16 : 9);
      this.hitstopTicks = spec.isHeavy ? 6 : 3;
      if (spec.isHeavy) {
        this.cameras.main.shake(90, 0.007);
        if (this.flyNeonOverlay) this.flyNeonBlinkTicks = 18;
      }
    }
  }

  private stepActiveSupers(): void {
    const [p1, p2] = this.fighters!;
    for (let i = this.activeSupers.length - 1; i >= 0; i--) {
      const act = this.activeSupers[i];
      const att = act.ownerSlot === 0 ? p1 : p2;
      const def = act.ownerSlot === 0 ? p2 : p1;
      act.tick++;

      if (act.kind === 'gere_bike') {
        // Section 6.2: 3 hits of 80 dmg (no decay), 3rd knocks down; stopped by enemy throwable
        const hitEnemyProj = this.projectiles.find(
          (pr) => pr.alive && pr.ownerSlot !== att.slot && Math.abs(pr.x - att.x) < 30 && Math.abs(pr.y - (att.y - 45)) < 45
        );
        if (hitEnemyProj) {
          hitEnemyProj.alive = false;
          hitEnemyProj.sprite.destroy();
          att.vx = 0;
          att.state = 'idle';
          this.spawnSparks(att.x, att.y - 40, 0x22d3ee, 14);
          this.activeSupers.splice(i, 1);
          continue;
        }
        if (act.hitsLanded < 3 && act.tick % 6 === 2 && Math.abs(att.x - def.x) < 58) {
          act.hitsLanded++;
          const res = def.receiveHit({
            attacker: att,
            rawDamage: 80,
            height: 'mid',
            noDecay: true,
            forceKnockdown: act.hitsLanded === 3,
          });
          if (res.outcome !== 'evaded') {
            AUDIO.playHit(true);
            this.spawnSparks(def.x, def.y - 52, 0x22d3ee, 14);
          }
        }
        if (att.state !== 'super_active') this.activeSupers.splice(i, 1);
      } else if (act.kind === 'gabri_bolts') {
        // Section 6.3: 3 bolts from above (60, 130, 200px), 8 ticks apart, 255 dmg, hit only once, high attack, knockdown
        let allFired = true;
        for (const bolt of act.bolts) {
          if (!bolt.fired) {
            allFired = false;
            if (act.tick >= bolt.delayTicks) {
              bolt.fired = true;
              AUDIO.playHit(true);
              this.cameras.main.shake(80, 0.008);
              this.spawnSparks(bolt.x, FLOOR_Y - 12, 0x22c55e, 14);
              // Draw lightning strike beam via sparks + graphics
              const line = this.add.rectangle(bolt.x, FLOOR_Y / 2, 10, FLOOR_Y, 0x4ade80, 0.92).setDepth(26);
              this.tweens.add({ targets: line, alpha: 0, duration: 180, onComplete: () => line.destroy() });

              if (!act.hitDone) {
                const boltBox: BoxRect = { x: bolt.x - 22, y: 0, w: 44, h: FLOOR_Y };
                if (this.rectsOverlap(boltBox, def.getHurtbox())) {
                  const res = def.receiveHit({
                    attacker: att,
                    rawDamage: 255,
                    height: 'high',
                    forceKnockdown: true,
                  });
                  if (res.outcome !== 'evaded') act.hitDone = true;
                }
              }
            }
          }
        }
        if (allFired && att.state !== 'super_active') this.activeSupers.splice(i, 1);
      } else if (act.kind === 'nick_phase') {
        // Section 6.4: dashes 110px half-transparent, punch 225 knockdown at tick 15, then 5s 1.3x speed boost!
        if (act.tick === 15 && !act.hitDone) {
          att.vx = 0;
          att.isPhasing = false;
          att.sprite.setAlpha(1);
          const punchBox: BoxRect = {
            x: att.facing === 1 ? att.x : att.x - 68,
            y: att.y - 96,
            w: 68,
            h: 64,
          };
          if (this.rectsOverlap(punchBox, def.getHurtbox())) {
            const res = def.receiveHit({
              attacker: att,
              rawDamage: 225,
              height: 'mid',
              forceKnockdown: true,
            });
            if (res.outcome !== 'evaded') {
              AUDIO.playHit(true);
              this.spawnSparks(def.x, def.y - 60, 0xf59e0b, 18);
            }
          }
          act.hitDone = true;
          // Boost applies even if punch misses!
          att.boostKind = 'nick_phase';
          att.boostTicks = 5 * TICKS_PER_SEC;
        }
        if (att.state !== 'super_active') this.activeSupers.splice(i, 1);
      } else if (act.kind === 'andre_flash') {
        // Section 6.5: reaches 50px further than normal, 150 dmg + 45-tick stun (no stun if blocked)
        if (act.tick === 6 && !act.hitDone) {
          act.hitDone = true;
          const range = 112;
          const flashBox: BoxRect = {
            x: att.facing === 1 ? att.x : att.x - range,
            y: att.y - 110,
            w: range,
            h: 96,
          };
          const cone = this.add
            .rectangle(flashBox.x + flashBox.w / 2, flashBox.y + flashBox.h / 2, flashBox.w, flashBox.h, 0xffffff, 0.85)
            .setDepth(28);
          this.tweens.add({ targets: cone, alpha: 0, duration: 220, onComplete: () => cone.destroy() });

          if (this.rectsOverlap(flashBox, def.getHurtbox())) {
            const res = def.receiveHit({
              attacker: att,
              rawDamage: 150,
              height: 'mid',
              customStunTicks: 45,
            });
            if (res.outcome !== 'evaded') {
              AUDIO.playHit(true);
              this.spawnSparks(def.x, def.y - 68, 0x38bdf8, 16);
            }
          }
        }
        if (att.state !== 'super_active') this.activeSupers.splice(i, 1);
      } else if (act.kind === 'mysterious_beam') {
        // Section 6.6: straight beam at chest height +260px reach, 265 dmg, knockdown, crouching avoids it!
        if (act.tick === 6 && !act.hitDone) {
          act.hitDone = true;
          const range = 310;
          const beamBox: BoxRect = {
            x: att.facing === 1 ? att.x + 14 : att.x - 14 - range,
            y: FLOOR_Y - 78,
            w: range,
            h: 22,
          };
          const beamVis = this.add
            .rectangle(beamBox.x + beamBox.w / 2, beamBox.y + 11, beamBox.w, 16, 0x38bdf8, 0.92)
            .setStrokeStyle(2, 0xffffff)
            .setDepth(27);
          this.tweens.add({ targets: beamVis, alpha: 0, duration: 300, onComplete: () => beamVis.destroy() });

          if (this.rectsOverlap(beamBox, def.getHurtbox())) {
            const res = def.receiveHit({
              attacker: att,
              rawDamage: 265,
              height: 'high', // Crouching avoids it per Section 6.6!
              forceKnockdown: true,
            });
            if (res.outcome !== 'evaded') {
              AUDIO.playHit(true);
              this.spawnSparks(def.x, FLOOR_Y - 66, 0x14b8a6, 20);
            }
          }
        }
        if (att.state !== 'super_active') this.activeSupers.splice(i, 1);
      }
    }
  }

  private stepProjectiles(): void {
    const [p1, p2] = this.fighters!;

    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      if (!pr.alive) continue;

      const target = pr.ownerSlot === 0 ? p2 : p1;
      const owner = pr.ownerSlot === 0 ? p1 : p2;

      // Claude Code companion special jump: in last 60 px before enemy, jumps up to 70 px high! (Section 6.2)
      if (pr.kind === 'claude_bot' && !pr.jumped && Math.abs(target.x - pr.x) <= 60) {
        pr.jumped = true;
        pr.vy = -8.6;
      }

      pr.x += pr.vx;
      pr.y += pr.vy;
      if (pr.jumped) {
        pr.vy += 0.52;
        if (pr.y > FLOOR_Y - 12) {
          pr.y = FLOOR_Y - 12;
          pr.vy = 0;
        }
      }
      pr.sprite.setPosition(Math.round(pr.x), Math.round(pr.y));
      if (pr.spin) pr.sprite.angle += pr.vx > 0 ? 12 : -12;

      if (pr.x < -30 || pr.x > this.arenaWidth + 30) {
        pr.alive = false;
        pr.sprite.destroy();
        continue;
      }

      // Section 5.4: Two throwables that touch destroy each other!
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const o = this.projectiles[j];
        if (!o.alive || o.ownerSlot === pr.ownerSlot) continue;
        if (Math.hypot(pr.x - o.x, pr.y - o.y) < 24) {
          this.spawnSparks((pr.x + o.x) / 2, (pr.y + o.y) / 2, 0xffffff, 10);
          AUDIO.playBlock(false);
          pr.alive = false;
          o.alive = false;
          pr.sprite.destroy();
          o.sprite.destroy();
          break;
        }
      }
      if (!pr.alive) continue;

      // Nick's phasing dash passes right through throwables! (Section 6.4)
      if (target.isPhasing) continue;

      const pBox: BoxRect = { x: pr.x - 14, y: pr.y - 12, w: 28, h: 24 };
      if (this.rectsOverlap(pBox, target.getHurtbox())) {
        // Section 5.4: chest height avoided by crouching; floor avoided by jumping
        if (pr.path === 'chest' && target.state === 'crouch') continue;
        if (pr.path === 'floor' && !target.grounded && !pr.jumped) continue;

        const res = target.receiveHit({
          attacker: owner,
          rawDamage: pr.damage,
          height: pr.path === 'floor' ? 'low' : 'mid',
          isThrowable: true,
        });

        if (res.outcome !== 'evaded') {
          if (pr.kind === 'banknotes') {
            // Burst into loose green banknotes for show!
            this.spawnSparks(pr.x, pr.y, 0x22c55e, 18);
          } else {
            this.spawnSparks(pr.x, pr.y, res.outcome === 'blocked' ? 0x38bdf8 : 0xfde047, 12);
          }
          if (res.guardBroken) AUDIO.playGuardBreak();
          else if (res.outcome === 'blocked') AUDIO.playBlock(false);
          else AUDIO.playHit(false);

          pr.alive = false;
          pr.sprite.destroy();
        }
      }
    }

    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  private finishRound(winner: 0 | 1, headline: string): void {
    this.phase = 'ko';
    this.phaseTicks = 115;
    GAME_STATE.wins[winner]++;
    this.bannerTxt.setText(headline);
    const wDef = this.fighters![winner].def;
    this.bannerSubTxt.setText(`${wDef.name} WINS THE ROUND!`);
    AUDIO.playKO();
    this.cameras.main.shake(220, 0.012);
    if (this.flyOwner) this.flyOwnerKoTicks = 100;
  }

  private renderHUDAndVFX(): void {
    const [p1, p2] = this.fighters!;
    const barW = 224;
    const staW = 156;

    this.p1HpFill.width = Math.max(0, Math.round((p1.hp / p1.maxHp) * barW));
    this.p1HpTrail.width = Math.max(0, Math.round((p1.displayHp / p1.maxHp) * barW));
    this.p2HpFill.width = Math.max(0, Math.round((p2.hp / p2.maxHp) * barW));
    this.p2HpTrail.width = Math.max(0, Math.round((p2.displayHp / p2.maxHp) * barW));

    // Low-health blink (YouTube pipeline Step 10!)
    const blink = Math.floor(this.sceneTick / 8) % 2 === 0;
    this.p1HpFill.setFillStyle(p1.hp / p1.maxHp < 0.25 && blink ? 0xfacc15 : 0x22c55e);
    this.p2HpFill.setFillStyle(p2.hp / p2.maxHp < 0.25 && blink ? 0xfacc15 : 0x22c55e);

    this.p1StaFill.width = Math.max(0, Math.round((p1.stamina / p1.maxStamina) * staW));
    this.p2StaFill.width = Math.max(0, Math.round((p2.stamina / p2.maxStamina) * staW));

    this.p1SupFill.width = Math.round(p1.superBar * staW);
    this.p2SupFill.width = Math.round(p2.superBar * staW);
    this.p1SupFill.setFillStyle(p1.superBar >= 1 ? (blink ? 0xfef08a : 0xf97316) : 0xf59e0b);
    this.p2SupFill.setFillStyle(p2.superBar >= 1 ? (blink ? 0xfef08a : 0xf97316) : 0xf59e0b);
    this.p1SupTxt.setText(p1.superBar >= 1 ? 'SUPER!' : p1.boostTicks > 0 ? 'BOOST' : '');
    this.p2SupTxt.setText(p2.superBar >= 1 ? 'SUPER!' : p2.boostTicks > 0 ? 'BOOST' : '');

    this.timerTxt.setText(GAME_STATE.isPlayground ? '∞' : String(this.roundTimer).padStart(2, '0'));
    this.p1Pips.forEach((r, i) => r.setFillStyle(GAME_STATE.wins[0] > i ? 0xfacc15 : 0x1e293b));
    this.p2Pips.forEach((r, i) => r.setFillStyle(GAME_STATE.wins[1] > i ? 0xfacc15 : 0x1e293b));

    this.comboTxtP1.setText(p1.comboDealt >= 2 ? `${p1.comboDealt} HITS!` : '');
    this.comboTxtP2.setText(p2.comboDealt >= 2 ? `${p2.comboDealt} HITS!` : '');

    // SS80 Live TV Mirror of the Current Match (Section 8 moving detail!)
    if (this.ss80TvGfx) {
      const r = this.ss80TvRect;
      this.ss80TvGfx.clear();
      this.ss80TvGfx.fillStyle(0x111a2e, 1);
      this.ss80TvGfx.fillRect(r.x, r.y, r.w, r.h);
      // Mini HP bars on TV
      this.ss80TvGfx.fillStyle(0x22c55e, 1);
      this.ss80TvGfx.fillRect(r.x + 3, r.y + 3, Math.round((p1.hp / p1.maxHp) * 16), 3);
      this.ss80TvGfx.fillRect(r.x + r.w - 3 - Math.round((p2.hp / p2.maxHp) * 16), r.y + 3, Math.round((p2.hp / p2.maxHp) * 16), 3);
      // Mini fighter dots moving in real time!
      const nx1 = r.x + 4 + Math.round((p1.x / this.arenaWidth) * (r.w - 8));
      const nx2 = r.x + 4 + Math.round((p2.x / this.arenaWidth) * (r.w - 8));
      const ny1 = r.y + r.h - 5 - Math.round(((FLOOR_Y - p1.y) / 140) * 12);
      const ny2 = r.y + r.h - 5 - Math.round(((FLOOR_Y - p2.y) / 140) * 12);
      this.ss80TvGfx.fillStyle(p1.def.accentHex, 1);
      this.ss80TvGfx.fillRect(nx1 - 2, ny1 - 6, 4, 7);
      this.ss80TvGfx.fillStyle(p2.def.accentHex, 1);
      this.ss80TvGfx.fillRect(nx2 - 2, ny2 - 6, 4, 7);
    }

    // Sparks
    this.fxGfx.clear();
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= 0.9;
      sp.vy *= 0.9;
      sp.life--;
      if (sp.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      this.fxGfx.fillStyle(sp.color, sp.life / sp.maxLife);
      this.fxGfx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
    }

    // Hitbox / Hurtbox / Guardbox Debug Overlay
    this.debugGfx.clear();
    if (GAME_STATE.showHitboxes) {
      for (const f of this.fighters!) {
        const hurt = f.getHurtbox();
        this.debugGfx.lineStyle(1.5, 0x22c55e, 1);
        this.debugGfx.fillStyle(0x22c55e, 0.18);
        this.debugGfx.fillRect(hurt.x, hurt.y, hurt.w, hurt.h);
        this.debugGfx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);

        const guard = f.getGuardbox();
        if (guard) {
          this.debugGfx.lineStyle(1.5, 0x38bdf8, 1);
          this.debugGfx.fillStyle(0x38bdf8, 0.25);
          this.debugGfx.fillRect(guard.x, guard.y, guard.w, guard.h);
          this.debugGfx.strokeRect(guard.x, guard.y, guard.w, guard.h);
        }

        const hit = f.getActiveHitbox();
        if (hit) {
          this.debugGfx.lineStyle(1.5, 0xef4444, 1);
          this.debugGfx.fillStyle(0xef4444, 0.34);
          this.debugGfx.fillRect(hit.x, hit.y, hit.w, hit.h);
          this.debugGfx.strokeRect(hit.x, hit.y, hit.w, hit.h);
        }
      }
    }

    if (this.playgroundReadout) {
      this.playgroundReadout.setText(
        `P1[${p1.def.name}] State:${p1.state} Frame:${p1.currentFrameName} HP:${p1.hp}/${p1.maxHp} STA:${Math.round(p1.stamina)}/${p1.maxStamina} | DUMMY[${p2.def.name}] HP:${p2.hp}/${p2.maxHp} State:${p2.state}`
      );
    }
  }

  update(_time: number, delta: number): void {
    const p1 = INPUT.getPlayerInput(0, true);
    if (p1.pausePressed) {
      this.togglePause();
    }

    if (!this.paused) {
      const STEP_MS = 1000 / TICKS_PER_SEC;
      this.accumMs += Math.min(50, delta);
      while (this.accumMs >= STEP_MS) {
        this.stepSimulation();
        this.accumMs -= STEP_MS;
        if (!this.scene.isActive('FightScene')) {
          INPUT.endFrame();
          return;
        }
      }
    }

    this.renderHUDAndVFX();
    INPUT.endFrame();
  }
}
