import type { AttackHeight } from '../data/rules';
import type { ActiveProjectile, FighterEntity } from './FighterEntity';
import type { PlayerInputState } from './InputManager';

export type CpuDifficulty = 'easy' | 'normal' | 'hard';

export class AIController {
  public difficulty: CpuDifficulty;
  private thinkTicks = 0;
  private intent: 'approach' | 'retreat' | 'pressure' | 'zone' | 'jump_in' = 'approach';
  private blockTicks = 0;
  private blockHeight: AttackHeight = 'mid';

  constructor(difficulty: CpuDifficulty = 'normal') {
    this.difficulty = difficulty;
  }

  public getInput(
    me: FighterEntity,
    opp: FighterEntity,
    projectiles: ActiveProjectile[]
  ): PlayerInputState {
    const inp: PlayerInputState = {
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

    const cfg =
      this.difficulty === 'easy'
        ? { react: 0.25, blockRate: 0.28, aggro: 0.35, superRate: 0.35, think: 20 }
        : this.difficulty === 'hard'
          ? { react: 0.85, blockRate: 0.78, aggro: 0.78, superRate: 0.88, think: 7 }
          : { react: 0.56, blockRate: 0.55, aggro: 0.58, superRate: 0.62, think: 12 };

    const dist = Math.abs(opp.x - me.x);
    const holdFwd = () => {
      if (me.facing === 1) inp.right = true;
      else inp.left = true;
    };
    const holdBack = () => {
      if (me.facing === 1) inp.left = true;
      else inp.right = true;
    };

    // React to incoming projectiles
    const threat = projectiles.find(
      (p) => p.alive && p.ownerSlot !== me.slot && Math.abs(p.x - me.x) < 130 && Math.sign(p.vx) === Math.sign(me.x - p.x)
    );
    if (threat && Math.random() < cfg.react) {
      if (threat.path === 'floor' && Math.random() < 0.55) {
        inp.up = true;
        holdFwd();
        return inp;
      }
      if (me.stamina > 18) {
        inp.block = true;
        inp.height = 'mid';
        return inp;
      }
    }

    // Defensive blocking against close attacks
    if (opp.state === 'attack' && dist < 105 && this.blockTicks <= 0 && me.stamina > 22 && Math.random() < cfg.blockRate) {
      this.blockTicks = 14 + Math.floor(Math.random() * 10);
      this.blockHeight = opp.currentAttack?.height ?? 'mid';
    }
    if (this.blockTicks > 0) {
      this.blockTicks--;
      inp.block = true;
      inp.height = this.blockHeight;
      inp.up = this.blockHeight === 'high';
      inp.down = this.blockHeight === 'low';
      return inp;
    }

    // Use Super when full!
    if (me.superBar >= 1.0 && me.grounded && Math.random() < cfg.superRate * 0.09) {
      if (me.def.superMove.type === 'boost' || dist < 190) {
        inp.superPressed = true;
        return inp;
      }
    }

    this.thinkTicks--;
    if (this.thinkTicks <= 0) {
      this.thinkTicks = cfg.think + Math.floor(Math.random() * 10);
      const r = Math.random();
      if (dist > 220) {
        this.intent = r < 0.55 ? 'approach' : r < 0.85 ? 'zone' : 'jump_in';
      } else if (dist > 95) {
        this.intent = r < 0.5 ? 'approach' : r < 0.78 ? 'zone' : 'retreat';
      } else {
        this.intent = r < cfg.aggro ? 'pressure' : 'retreat';
      }
    }

    if (this.intent === 'approach') {
      holdFwd();
    } else if (this.intent === 'retreat') {
      holdBack();
    } else if (this.intent === 'zone') {
      if (me.stamina >= me.def.throwable.stamina + 10 && Math.random() < 0.16) {
        inp.throwPressed = true;
      } else {
        holdFwd();
      }
    } else if (this.intent === 'jump_in') {
      holdFwd();
      if (me.grounded) inp.up = true;
      else if (dist < 85 && me.vy > 0) inp.normalPressed = true;
    } else if (this.intent === 'pressure') {
      if (dist > 78) {
        holdFwd();
      } else if (opp.state !== 'knockdown' && me.stamina > 12) {
        const r = Math.random();
        const h: AttackHeight = r < 0.33 ? 'low' : r < 0.66 ? 'mid' : 'high';
        inp.height = h;
        inp.up = h === 'high';
        inp.down = h === 'low';
        if (Math.random() < 0.3 && me.stamina >= 22) inp.heavyPressed = true;
        else inp.normalPressed = true;
      }
    }

    return inp;
  }
}
