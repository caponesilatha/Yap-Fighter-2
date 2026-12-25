export const SCREEN_W = 640;
export const SCREEN_H = 360;
export const FLOOR_Y = 336;
export const MAX_FIGHTER_SPREAD = 540;
export const TICKS_PER_SEC = 60;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;

export type AttackHeight = 'high' | 'mid' | 'low';

export interface TunableRules {
  comboDecay: number;          // Section 5.2: 0.85 per chained hit
  knockdownHitCount: number;   // Section 5.2: 4th hit knocks down
  backWalkRatio: number;       // Section 5.1: 0.82
  staminaDelayTicks: number;   // Section 5.1: 24 ticks
  guardBreakDizzyTicks: number;// Section 5.3: 58 ticks
  superPrepTicks: number;      // Section 5.5: 30 ticks
  superPassiveSec: number;     // Section 5.5: 40 s (1/2400 per tick)
  superDealDivisor: number;    // Section 5.5: damage / 1500
  superTakeDivisor: number;    // Section 5.5: damage / 1200
  gravity: number;
  jumpVel: number;
}

export const DEFAULT_RULES: TunableRules = {
  comboDecay: 0.85,
  knockdownHitCount: 4,
  backWalkRatio: 0.82,
  staminaDelayTicks: 24,
  guardBreakDizzyTicks: 58,
  superPrepTicks: 30,
  superPassiveSec: 40,
  superDealDivisor: 1500,
  superTakeDivisor: 1200,
  gravity: 0.52,
  jumpVel: -10.8,
};

// Live runtime rules object (can be tuned live inside Playground!)
export const LIVE_RULES: TunableRules = { ...DEFAULT_RULES };

export function resetLiveRules(): void {
  Object.assign(LIVE_RULES, DEFAULT_RULES);
}

// Section 5.1 exact stat formulas
export function calcMaxHp(hpStat: number): number {
  return 760 + 48 * hpStat;
}

export function calcStrengthMult(strStat: number): number {
  return 0.78 + 0.044 * strStat;
}

export function calcWalkSpeed(dexStat: number): number {
  return 1.45 + 0.13 * dexStat;
}

export function calcTimingMult(dexStat: number): number {
  return 1.25 - 0.045 * dexStat;
}

export function calcMaxStamina(staStat: number): number {
  return 70 + 8 * staStat;
}

export function calcStaminaRegen(staStat: number): number {
  return 0.3 + 0.045 * staStat;
}

export interface AttackSpec {
  damage: number;
  startup: number;
  active: number;
  recovery: number;
  stamina: number;
  height: AttackHeight;
  isHeavy: boolean;
  isAir?: boolean;
}

// Section 5.2 exact attack timings & stamina costs
export function getStandardAttackSpec(
  kind: 'normal' | 'heavy' | 'air',
  height: AttackHeight,
  dexStat: number,
  speedBoost = 1.0
): AttackSpec {
  const mult = calcTimingMult(dexStat) / speedBoost;
  const scale = (t: number) => Math.max(2, Math.round(t * mult));

  if (kind === 'air') {
    return {
      damage: 74,
      startup: scale(4),
      active: scale(12),
      recovery: 20,
      stamina: 0,
      height: 'high',
      isHeavy: false,
      isAir: true,
    };
  }

  const base =
    height === 'high'
      ? { damage: 96, startup: 10, active: 5, recovery: 19 }
      : height === 'low'
        ? { damage: 80, startup: 10, active: 4, recovery: 17 }
        : { damage: 78, startup: 8, active: 4, recovery: 13 };

  if (kind === 'heavy') {
    return {
      damage: 140,
      startup: scale(base.startup + 10),
      active: scale(base.active),
      recovery: scale(base.recovery + 8),
      stamina: 16,
      height,
      isHeavy: true,
    };
  }

  return {
    damage: base.damage,
    startup: scale(base.startup),
    active: scale(base.active),
    recovery: scale(base.recovery),
    stamina: 6,
    height,
    isHeavy: false,
  };
}

// Section 5.3 block stamina cost
export function calcBlockStaminaCost(rawDamage: number): number {
  return 8 + 0.13 * rawDamage;
}

// Section 5.4 throwable timings
export function calcThrowableReleaseTicks(dexStat: number, speedBoost = 1.0): number {
  return Math.max(4, Math.round(14 * (calcTimingMult(dexStat) / speedBoost)));
}

export function calcThrowableTotalTicks(dexStat: number, speedBoost = 1.0): number {
  return Math.max(12, Math.round(34 * (calcTimingMult(dexStat) / speedBoost)));
}
