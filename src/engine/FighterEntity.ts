import Phaser from 'phaser';
import type { FighterDef } from '../data/fighters';
import {
  FLOOR_Y,
  LIVE_RULES,
  TICKS_PER_SEC,
  calcBlockStaminaCost,
  calcMaxHp,
  calcMaxStamina,
  calcStaminaRegen,
  calcStrengthMult,
  calcThrowableReleaseTicks,
  calcThrowableTotalTicks,
  calcWalkSpeed,
  getStandardAttackSpec,
  type AttackHeight,
  type AttackSpec,
} from '../data/rules';
import type { PlayerInputState } from './InputManager';

export interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FrameBoxData {
  index: number;
  hurtbox: BoxRect;
  hitbox: BoxRect | null;
  guard: { high: BoxRect; mid: BoxRect; low: BoxRect };
}

export interface FighterFramesFile {
  fighterId: string;
  frameWidth: number;
  frameHeight: number;
  frames: Record<string, FrameBoxData>;
}

export const FRAME_INDEX: Record<string, number> = {
  idle_0: 0,
  idle_1: 1,
  idle_2: 2,
  walk_0: 3,
  walk_1: 4,
  walk_2: 5,
  walk_3: 6,
  crouch: 7,
  jump: 8,
  normal_mid: 9,
  normal_high: 10,
  normal_low: 11,
  heavy_windup: 12,
  heavy_strike: 13,
  block: 14,
  hit: 15,
  dizzy: 16,
  knockdown: 17,
  throw: 18,
  super_prep: 19,
  super_active: 20,
};

export type FighterState =
  | 'idle'
  | 'walk'
  | 'crouch'
  | 'jump'
  | 'block'
  | 'attack'
  | 'throw'
  | 'super_prep'
  | 'super_active'
  | 'hitstun'
  | 'dizzy'
  | 'knockdown'
  | 'ko';

export interface ActiveProjectile {
  ownerSlot: 0 | 1;
  sprite: Phaser.GameObjects.Sprite;
  kind: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  path: 'floor' | 'chest';
  jumped?: boolean;
  spin?: boolean;
  alive: boolean;
}

export interface FightCallbacks {
  onSpawnProjectile: (f: FighterEntity) => void;
  onShout: (f: FighterEntity, text: string, color?: string) => void;
  onHeavyImpact: () => void;
  onTriggerSuper: (f: FighterEntity) => void;
}

export class FighterEntity {
  public def: FighterDef;
  public slot: 0 | 1;
  public useAltPalette: boolean;
  public sprite: Phaser.GameObjects.Sprite;
  public shadow: Phaser.GameObjects.Ellipse;
  public framesData: FighterFramesFile | null = null;

  public x: number;
  public y: number;
  public vx = 0;
  public vy = 0;
  public facing: 1 | -1;

  public maxHp: number;
  public hp: number;
  public displayHp: number;
  public maxStamina: number;
  public stamina: number;
  public staminaCooldown = 0;
  public superBar = 0; // 0.0 -> 1.0

  public state: FighterState = 'idle';
  public stateTick = 0;
  public animTick = 0;
  public currentFrameName = 'idle_0';

  public blockHeight: AttackHeight = 'mid';
  public currentAttack: AttackSpec | null = null;
  public attackHitDone = false;

  // Throw state
  public throwReleaseTick = 14;
  public throwTotalTick = 34;
  public throwSpawned = false;
  public throwToggle = 0; // alternates cigarette/bottle, sickle/hammer, belt color

  // Super / Boost state
  public boostKind: FighterDef['superMove']['kind'] | null = null;
  public boostTicks = 0;
  public superTicks = 0;
  public superHitsLeft = 0;
  public superSubTick = 0;
  public isPhasing = false; // Nick super dash: half-transparent & throwables pass through!

  // Hitstun / Combo tracking
  public stunTicks = 0;
  public comboTaken = 0;
  public comboResetTicks = 0;
  public comboDealt = 0;
  public comboDealtTimer = 0;

  // Stat overrides (for Playground live tuning!)
  public liveStats: { hp: number; str: number; dex: number; sta: number };

  constructor(
    scene: Phaser.Scene,
    def: FighterDef,
    slot: 0 | 1,
    x: number,
    facing: 1 | -1,
    useAltPalette: boolean,
    framesData: FighterFramesFile | null
  ) {
    this.def = def;
    this.slot = slot;
    this.useAltPalette = useAltPalette;
    this.framesData = framesData;
    this.x = x;
    this.y = FLOOR_Y;
    this.facing = facing;
    this.liveStats = { ...def.stats };

    this.maxHp = calcMaxHp(this.liveStats.hp);
    this.hp = this.maxHp;
    this.displayHp = this.maxHp;
    this.maxStamina = calcMaxStamina(this.liveStats.sta);
    this.stamina = this.maxStamina;

    this.shadow = scene.add.ellipse(x, FLOOR_Y + 1, 44, 10, 0x000000, 0.48).setDepth(4);
    const texKey = useAltPalette ? `fighter_${def.id}_alt` : `fighter_${def.id}`;
    this.sprite = scene.add.sprite(x, FLOOR_Y, texKey, 0).setOrigin(0.5, 0.94).setDepth(10);
    this.sprite.setFlipX(facing === -1);
  }

  public get grounded(): boolean {
    return this.y >= FLOOR_Y - 0.5;
  }

  public get speedMultiplier(): number {
    if (this.boostKind === 'nick_phase' && this.boostTicks > 0) return 1.3;
    if (this.boostKind === 'matte_colors' && this.boostTicks > 0) return 1.3;
    if (this.boostKind === 'ale_dry' && this.boostTicks > 0) return 0.85;
    return 1.0;
  }

  public get damageMultiplier(): number {
    let m = calcStrengthMult(this.liveStats.str);
    if (this.boostKind === 'alle_worm' && this.boostTicks > 0) m *= 1.4;
    if (this.boostKind === 'ale_dry' && this.boostTicks > 0) m *= 1.25;
    if (this.boostKind === 'matte_colors' && this.boostTicks > 0) m *= 1.3;
    return m;
  }

  public get defenseMultiplier(): number {
    if (this.boostKind === 'ale_dry' && this.boostTicks > 0) return 0.75;
    if (this.boostKind === 'tommi_coat' && this.boostTicks > 0) return 0.45;
    return 1.0;
  }

  public get extraReachPx(): number {
    if (this.boostKind === 'alle_worm' && this.boostTicks > 0) return 26;
    return 0;
  }

  public get canChargeSuperWhileBoosted(): boolean {
    // Section 5.5: While a boost is active the bar stays at 0, except for Pietro.
    if (this.boostTicks <= 0) return true;
    return this.boostKind === 'pietro_lunch';
  }

  public applyLiveStats(): void {
    const ratioHp = this.hp / Math.max(1, this.maxHp);
    this.maxHp = calcMaxHp(this.liveStats.hp);
    this.hp = Math.round(this.maxHp * ratioHp);
    this.displayHp = Math.max(this.displayHp, this.hp);
    this.maxStamina = calcMaxStamina(this.liveStats.sta);
    this.stamina = Math.min(this.stamina, this.maxStamina);
  }

  public resetRound(x: number, facing: 1 | -1): void {
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.maxHp = calcMaxHp(this.liveStats.hp);
    this.hp = this.maxHp;
    this.displayHp = this.maxHp;
    this.maxStamina = calcMaxStamina(this.liveStats.sta);
    this.stamina = this.maxStamina;
    this.staminaCooldown = 0;
    this.superBar = 0; // Section 5.5: empty at start of each round
    this.state = 'idle';
    this.stateTick = 0;
    this.currentAttack = null;
    this.attackHitDone = false;
    this.throwToggle = 0; // Section 6.6 & 6.7: resets first throw of a round
    this.boostKind = null;
    this.boostTicks = 0;
    this.superTicks = 0;
    this.isPhasing = false;
    this.stunTicks = 0;
    this.comboTaken = 0;
    this.comboResetTicks = 0;
    this.comboDealt = 0;
    this.comboDealtTimer = 0;
    this.sprite.clearTint();
    this.sprite.setAlpha(1);
    this.setFrameByName('idle_0');
    this.syncVisuals();
  }

  public spendStamina(cost: number): boolean {
    if (this.boostKind === 'pietro_lunch' && this.boostTicks > 0) {
      this.stamina = this.maxStamina;
      return true;
    }
    if (this.stamina < cost) return false;
    this.stamina = Math.max(0, this.stamina - cost);
    this.staminaCooldown = LIVE_RULES.staminaDelayTicks;
    return true;
  }

  public addSuperFromDamage(dmg: number, dealt: boolean): void {
    if (!this.canChargeSuperWhileBoosted) return;
    const mult = this.boostKind === 'pietro_lunch' && this.boostTicks > 0 ? 2 : 1;
    const div = dealt ? LIVE_RULES.superDealDivisor : LIVE_RULES.superTakeDivisor;
    this.superBar = Math.min(1, this.superBar + (dmg / div) * mult);
  }

  public setFrameByName(name: string): void {
    this.currentFrameName = name;
    const idx = FRAME_INDEX[name] ?? 0;
    this.sprite.setFrame(idx);
  }

  private frameBoxToWorld(box: BoxRect, extraW = 0): BoxRect {
    // Sprite origin is (0.5, 0.94) on a 128x128 frame -> top-left is (x - 64, y - 120)
    const topY = this.y - 120;
    const w = box.w + extraW;
    const worldX = this.facing === 1 ? this.x - 64 + box.x : this.x + 64 - box.x - w;
    return { x: worldX, y: topY + box.y, w, h: box.h };
  }

  public getHurtbox(): BoxRect {
    const fd = this.framesData?.frames[this.currentFrameName];
    if (fd) return this.frameBoxToWorld(fd.hurtbox);
    const h = this.state === 'crouch' ? 66 : 100;
    return { x: this.x - 22, y: this.y - h, w: 44, h };
  }

  public getGuardbox(): BoxRect | null {
    if (this.state !== 'block') return null;
    const fd = this.framesData?.frames['block'];
    const g = fd?.guard[this.blockHeight] ?? { x: 54, y: 46, w: 32, h: 40 };
    return this.frameBoxToWorld(g);
  }

  public getActiveHitbox(): BoxRect | null {
    if (this.state === 'attack' && this.currentAttack) {
      const a = this.currentAttack;
      if (this.stateTick >= a.startup && this.stateTick < a.startup + a.active) {
        const fd = this.framesData?.frames[this.currentFrameName];
        const base = fd?.hitbox ?? { x: 66, y: 38, w: 52, h: 28 };
        return this.frameBoxToWorld(base, this.extraReachPx);
      }
    }
    return null;
  }

  public step(
    inp: PlayerInputState,
    opponent: FighterEntity,
    arenaWidth: number,
    canAct: boolean,
    cb: FightCallbacks,
    activeOwnProjectiles: number
  ): void {
    this.animTick++;

    // Trailing display HP bar
    if (this.displayHp > this.hp) {
      this.displayHp = Math.max(this.hp, this.displayHp - Math.max(3, (this.displayHp - this.hp) * 0.12));
    } else {
      this.displayHp = this.hp;
    }

    // Passive super bar fill (Section 5.5: 1/2400 per tick, x2 for Pietro boost)
    if (canAct && this.canChargeSuperWhileBoosted) {
      const rate = (1 / (LIVE_RULES.superPassiveSec * TICKS_PER_SEC)) * (this.boostKind === 'pietro_lunch' && this.boostTicks > 0 ? 2 : 1);
      this.superBar = Math.min(1, this.superBar + rate);
    }

    // Boost timer & visual tinting
    if (this.boostTicks > 0) {
      this.boostTicks--;
      if (this.boostKind === 'pietro_lunch') {
        this.stamina = this.maxStamina;
      }
      if (this.boostKind === 'matte_colors') {
        // Section 6.8: While the boost lasts, his colors change every few frames
        const colors = [0xff55aa, 0x38bdf8, 0xfacc15, 0x4ade80, 0xc084fc];
        this.sprite.setTint(colors[Math.floor(this.animTick / 4) % colors.length]);
      } else if (this.boostKind === 'ale_dry') {
        // Section 6.7: dry wrinkled sun-baked tint
        this.sprite.setTint(0xd6a67c);
      } else if (this.boostKind === 'tommi_coat') {
        this.sprite.setTint(0xcbd5e1);
      } else if (this.boostKind === 'alle_worm') {
        this.sprite.setTint(0xfbcfe8);
      }
      if (this.boostTicks <= 0) {
        this.boostKind = null;
        this.sprite.clearTint();
      }
    }

    // Combo decay timer
    if (this.comboResetTicks > 0) {
      this.comboResetTicks--;
      if (this.comboResetTicks <= 0) this.comboTaken = 0;
    }
    if (this.comboDealtTimer > 0) {
      this.comboDealtTimer--;
      if (this.comboDealtTimer <= 0) this.comboDealt = 0;
    }

    // Stamina recovery (Section 5.1: starts 24 ticks after last spent, pauses during block/attack windup)
    const isPreparingAttack =
      this.state === 'attack' && this.currentAttack !== null && this.stateTick < this.currentAttack.startup;
    if (this.staminaCooldown > 0) {
      this.staminaCooldown--;
    } else if (this.state !== 'block' && !isPreparingAttack && this.state !== 'super_prep') {
      this.stamina = Math.min(this.maxStamina, this.stamina + calcStaminaRegen(this.liveStats.sta));
    }

    // Auto-face when neutral & grounded
    if (
      this.grounded &&
      (this.state === 'idle' || this.state === 'walk' || this.state === 'crouch' || this.state === 'block')
    ) {
      if (Math.abs(opponent.x - this.x) > 4) {
        this.facing = opponent.x >= this.x ? 1 : -1;
      }
    }

    // State machine
    if (this.state === 'ko') {
      this.vx *= 0.85;
      this.setFrameByName('knockdown');
      this.integrate(arenaWidth);
      return;
    }

    if (this.state === 'knockdown') {
      this.stunTicks--;
      this.setFrameByName('knockdown');
      this.integrate(arenaWidth);
      if (this.grounded) this.vx *= 0.8;
      if (this.grounded && this.stunTicks <= 0) {
        if (this.hp <= 0) {
          this.state = 'ko';
        } else {
          this.state = 'idle';
          this.comboTaken = 0;
        }
      }
      return;
    }

    if (this.state === 'dizzy') {
      this.stunTicks--;
      this.vx *= 0.8;
      this.setFrameByName('dizzy');
      this.integrate(arenaWidth);
      if (this.stunTicks <= 0) this.state = 'idle';
      return;
    }

    if (this.state === 'hitstun') {
      this.stunTicks--;
      this.setFrameByName('hit');
      this.integrate(arenaWidth);
      if (this.grounded) this.vx *= 0.82;
      if (this.stunTicks <= 0 && this.grounded) {
        this.state = 'idle';
      }
      return;
    }

    // Super Preparation (30 ticks, interruptible! Section 5.5)
    if (this.state === 'super_prep') {
      this.stateTick++;
      this.vx *= 0.7;
      this.setFrameByName('super_prep');
      this.integrate(arenaWidth);
      if (this.stateTick >= LIVE_RULES.superPrepTicks) {
        this.superBar = 0;
        this.state = 'super_active';
        this.stateTick = 0;
        cb.onShout(this, this.def.superMove.line, this.def.accentCss);
        cb.onTriggerSuper(this);
      }
      return;
    }

    // Active Super animation (handled tightly with FightScene)
    if (this.state === 'super_active') {
      this.stateTick++;
      this.setFrameByName('super_active');
      this.sprite.setAlpha(this.isPhasing ? 0.45 : 1);
      this.integrate(arenaWidth);
      if (this.stateTick >= this.superTicks) {
        this.isPhasing = false;
        this.sprite.setAlpha(1);
        this.vx = 0;
        this.state = 'idle';
      }
      return;
    }

    // Throwable action (Section 5.4: leaves hand at 14*dex, recovers at 34*dex)
    if (this.state === 'throw') {
      this.stateTick++;
      this.vx *= 0.75;
      this.setFrameByName('throw');
      if (!this.throwSpawned && this.stateTick >= this.throwReleaseTick) {
        this.throwSpawned = true;
        cb.onSpawnProjectile(this);
      }
      this.integrate(arenaWidth);
      if (this.stateTick >= this.throwTotalTick) {
        this.state = 'idle';
      }
      return;
    }

    // Standard Normal / Heavy / Air Attack
    if (this.state === 'attack' && this.currentAttack) {
      this.stateTick++;
      const a = this.currentAttack;
      if (a.isHeavy) {
        this.setFrameByName(this.stateTick < a.startup ? 'heavy_windup' : 'heavy_strike');
      } else if (a.isAir) {
        this.setFrameByName('normal_high');
      } else if (this.boostKind === 'alle_worm' && this.boostTicks > 0 && this.stateTick >= a.startup) {
        // Alle fights with his giant pink rubber worm during his 6s boost!
        this.setFrameByName('super_active');
      } else {
        this.setFrameByName(
          a.height === 'high' ? 'normal_high' : a.height === 'low' ? 'normal_low' : 'normal_mid'
        );
      }

      if (this.grounded) this.vx *= 0.76;
      this.integrate(arenaWidth);

      if (a.isAir && this.grounded) {
        this.state = 'idle';
        this.currentAttack = null;
        return;
      }
      if (!a.isAir && this.stateTick >= a.startup + a.active + a.recovery) {
        this.state = 'idle';
        this.currentAttack = null;
      }
      return;
    }

    // Neutral Controls
    if (!canAct) {
      this.vx *= 0.75;
      this.state = this.grounded ? 'idle' : 'jump';
      this.updateNeutralAnim();
      this.integrate(arenaWidth);
      return;
    }

    // Super trigger (full super bar, costs no extra stamina)
    if (inp.superPressed && this.superBar >= 1.0 && this.grounded) {
      this.state = 'super_prep';
      this.stateTick = 0;
      this.vx = 0;
      return;
    }

    // Throwable trigger (Section 5.4)
    if (inp.throwPressed && this.grounded) {
      const th = this.def.throwable;
      const canThrowMore =
        th.kind === 'mp40_burst' ? activeOwnProjectiles === 0 : activeOwnProjectiles < th.maxActive;
      if (canThrowMore && this.spendStamina(th.stamina)) {
        this.state = 'throw';
        this.stateTick = 0;
        this.throwSpawned = false;
        this.throwReleaseTick = calcThrowableReleaseTicks(this.liveStats.dex, this.speedMultiplier);
        this.throwTotalTick = calcThrowableTotalTicks(this.liveStats.dex, this.speedMultiplier);
        this.vx = 0;
        cb.onShout(this, th.line, '#fef08a');
        return;
      }
    }

    // Normal or Heavy attack
    if (inp.normalPressed || inp.heavyPressed) {
      if (!this.grounded) {
        this.currentAttack = getStandardAttackSpec('air', 'high', this.liveStats.dex, this.speedMultiplier);
        this.state = 'attack';
        this.stateTick = 0;
        this.attackHitDone = false;
        return;
      }
      const kind = inp.heavyPressed ? 'heavy' : 'normal';
      const spec = getStandardAttackSpec(kind, inp.height, this.liveStats.dex, this.speedMultiplier);
      if (this.spendStamina(spec.stamina)) {
        this.currentAttack = spec;
        this.state = 'attack';
        this.stateTick = 0;
        this.attackHitDone = false;
        this.vx *= 0.25;
        return;
      }
    }

    // Blocking (Section 3 & 5.3: dedicated Block button + Up/Down height!)
    if (inp.block && this.grounded) {
      this.state = 'block';
      this.blockHeight = inp.height;
      this.vx *= 0.7;
      this.setFrameByName('block');
      this.integrate(arenaWidth);
      return;
    }

    // Movement
    if (this.grounded) {
      const walkSpd = calcWalkSpeed(this.liveStats.dex) * this.speedMultiplier;
      if (inp.up) {
        this.vy = LIVE_RULES.jumpVel;
        this.vx = inp.right ? walkSpd * 1.05 : inp.left ? -walkSpd * 1.05 : 0;
        this.state = 'jump';
      } else if (inp.down) {
        this.vx *= 0.65;
        this.state = 'crouch';
      } else if (inp.left || inp.right) {
        const dir = inp.right ? 1 : -1;
        const movingBack = dir !== this.facing;
        this.vx = dir * walkSpd * (movingBack ? LIVE_RULES.backWalkRatio : 1);
        this.state = 'walk';
      } else {
        this.vx *= 0.72;
        if (Math.abs(this.vx) < 0.15) this.vx = 0;
        this.state = 'idle';
      }
    } else {
      this.state = 'jump';
    }

    this.updateNeutralAnim();
    this.integrate(arenaWidth);
  }

  private updateNeutralAnim(): void {
    if (this.state === 'jump') {
      this.setFrameByName('jump');
    } else if (this.state === 'crouch') {
      this.setFrameByName('crouch');
    } else if (this.state === 'walk') {
      const wIdx = Math.floor(this.animTick / 7) % 4;
      this.setFrameByName(`walk_${wIdx}`);
    } else {
      const iCycle = [0, 1, 2, 1][Math.floor(this.animTick / 12) % 4];
      this.setFrameByName(`idle_${iCycle}`);
    }
  }

  private integrate(arenaWidth: number): void {
    this.x += this.vx;
    this.y += this.vy;
    if (this.y < FLOOR_Y) {
      this.vy += LIVE_RULES.gravity;
    }
    if (this.y >= FLOOR_Y) {
      this.y = FLOOR_Y;
      this.vy = 0;
    }
    const margin = 30;
    if (this.x < margin) {
      this.x = margin;
      if (this.vx < 0) this.vx = 0;
    }
    if (this.x > arenaWidth - margin) {
      this.x = arenaWidth - margin;
      if (this.vx > 0) this.vx = 0;
    }
    this.syncVisuals();
  }

  public syncVisuals(): void {
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
    this.sprite.setFlipX(this.facing === -1);
    const airRatio = Math.max(0.35, 1 - (FLOOR_Y - this.y) / 180);
    this.shadow.setPosition(Math.round(this.x), FLOOR_Y + 2);
    this.shadow.setScale(airRatio, airRatio);
  }

  /**
   * Resolves an incoming hit according to Section 5.2, 5.3, and 5.5!
   * Returns { outcome, finalDamage, guardBroken }.
   */
  public receiveHit(opts: {
    attacker: FighterEntity;
    rawDamage: number;
    height: AttackHeight;
    isThrowable?: boolean;
    forceKnockdown?: boolean;
    noDecay?: boolean;
    customStunTicks?: number;
    canBlock?: boolean;
  }): { outcome: 'evaded' | 'blocked' | 'wrong_block' | 'hit'; finalDamage: number; guardBroken: boolean } {
    // Section 5.2: A fighter on the floor cannot be hit.
    if (this.state === 'knockdown' || this.state === 'ko') {
      return { outcome: 'evaded', finalDamage: 0, guardBroken: false };
    }

    // Section 5.2: Crouching avoids high attacks; jumping avoids low attacks.
    if (!opts.isThrowable) {
      if (opts.height === 'high' && this.state === 'crouch') {
        return { outcome: 'evaded', finalDamage: 0, guardBroken: false };
      }
      if (opts.height === 'low' && !this.grounded) {
        return { outcome: 'evaded', finalDamage: 0, guardBroken: false };
      }
    }

    // Section 5.5: Being hit during 30-tick super prep cancels super & keeps bar full!
    const wasSuperPrep = this.state === 'super_prep';

    const scaledRaw = opts.rawDamage * opts.attacker.damageMultiplier * this.defenseMultiplier;

    // Section 5.3: Blocking geometry & height checks
    if ((opts.canBlock ?? true) && this.state === 'block') {
      const rightHeight = Boolean(opts.isThrowable) || this.blockHeight === opts.height;
      const staCost = calcBlockStaminaCost(scaledRaw);
      this.stamina = Math.max(0, this.stamina - staCost);
      this.staminaCooldown = LIVE_RULES.staminaDelayTicks;

      const guardBroken = this.stamina <= 0;
      if (guardBroken) {
        this.state = 'dizzy';
        this.stunTicks = LIVE_RULES.guardBreakDizzyTicks;
      }

      if (rightHeight) {
        this.vx = opts.attacker.facing * 2.8;
        return { outcome: 'blocked', finalDamage: 0, guardBroken };
      } else {
        // Wrong block height lets half of the damage through!
        const halfDmg = Math.round(scaledRaw * 0.5);
        this.hp = Math.max(0, this.hp - halfDmg);
        this.addSuperFromDamage(halfDmg, false);
        opts.attacker.addSuperFromDamage(halfDmg, true);
        this.vx = opts.attacker.facing * 3.5;
        if (this.hp <= 0) {
          this.state = 'knockdown';
          this.stunTicks = 45;
          this.vy = -6.5;
        }
        return { outcome: 'wrong_block', finalDamage: halfDmg, guardBroken };
      }
    }

    // Direct Hit! Apply Section 5.2 combo decay (0.85x each consecutive hit) & 4th-hit knockdown
    const decay = opts.noDecay ? 1 : Math.pow(LIVE_RULES.comboDecay, this.comboTaken);
    const dmg = Math.max(1, Math.round(scaledRaw * decay));

    this.hp = Math.max(0, this.hp - dmg);
    this.comboTaken++;
    this.comboResetTicks = 48;
    opts.attacker.comboDealt = this.comboTaken;
    opts.attacker.comboDealtTimer = 75;

    this.addSuperFromDamage(dmg, false);
    opts.attacker.addSuperFromDamage(dmg, true);

    if (wasSuperPrep) {
      // Bar stays full (1.0) per Section 5.5!
      this.superBar = 1.0;
    }

    this.currentAttack = null;
    this.isPhasing = false;
    this.sprite.setAlpha(1);

    const shouldKnockdown =
      this.hp <= 0 || Boolean(opts.forceKnockdown) || this.comboTaken >= LIVE_RULES.knockdownHitCount;

    if (shouldKnockdown) {
      this.state = 'knockdown';
      this.stunTicks = 44;
      this.vx = opts.attacker.facing * 4.8;
      this.vy = -7.2;
    } else if (opts.customStunTicks && opts.customStunTicks > 0) {
      this.state = 'dizzy';
      this.stunTicks = opts.customStunTicks;
      this.vx = opts.attacker.facing * 2.2;
    } else {
      this.state = 'hitstun';
      this.stunTicks = 16;
      this.vx = opts.attacker.facing * 3.6;
    }

    return { outcome: 'hit', finalDamage: dmg, guardBroken: false };
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
  }
}
