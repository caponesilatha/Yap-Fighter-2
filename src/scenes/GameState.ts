import type { ArenaId } from '../data/arenas';
import type { FighterId } from '../data/fighters';
import type { CpuDifficulty } from '../engine/AIController';
import type { FighterFramesFile } from '../engine/FighterEntity';

export interface MatchConfig {
  mode: '1p' | '2p';
  difficulty: CpuDifficulty;
  p1Id: FighterId;
  p2Id: FighterId;
  arenaId: ArenaId;
  showHitboxes: boolean;
  winnerSlot: 0 | 1;
  wins: [number, number];
  isPlayground: boolean;
  playgroundDummyMode: 'idle' | 'block_high' | 'block_mid' | 'block_low' | 'jump' | 'attack';
}

export const GAME_STATE: MatchConfig = {
  mode: '1p',
  difficulty: 'normal',
  p1Id: 'alle',
  p2Id: 'gere',
  arenaId: 'fly',
  showHitboxes: false,
  winnerSlot: 0,
  wins: [0, 0],
  isPlayground: false,
  playgroundDummyMode: 'idle',
};

// Shared in-memory per-fighter frame boxes (loaded in BootScene, editable live in Character Gym!)
export const FRAMES_STORE: Record<string, FighterFramesFile> = {};
