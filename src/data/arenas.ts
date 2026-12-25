export type ArenaId = 'fly' | 'ss80';

export interface ArenaDef {
  id: ArenaId;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  bgmTrack: 'arena_fly' | 'arena_ss80';
  description: string;
}

export const ARENAS: ArenaDef[] = [
  {
    id: 'fly',
    name: 'FLY',
    subtitle: 'Gallery Bar • 960 px',
    width: 960,
    height: 360,
    bgmTrack: 'arena_fly',
    description:
      'The local bar inside the gallery. Neon gecko blinks on heavy hits, a small gecko crawls the wall, and the owner shakes his head at every K.O.',
  },
  {
    id: 'ss80',
    name: 'SS80 (SANTA SOFIA 80)',
    subtitle: 'Balcony • Living Room • Kitchen • 1280 px',
    width: 1280,
    height: 360,
    bgmTrack: 'arena_ss80',
    description:
      'Wide 3-zone house arena: night balcony (blue), living room with live-match TV & sleeping Penny (orange), and bright kitchen (white).',
  },
];

export const ARENA_MAP: Record<ArenaId, ArenaDef> = {
  fly: ARENAS[0],
  ss80: ARENAS[1],
};
