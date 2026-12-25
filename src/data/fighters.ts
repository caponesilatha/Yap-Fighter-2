export type FighterId =
  | 'alle'
  | 'gere'
  | 'gabri'
  | 'nick'
  | 'andre'
  | 'mysterious'
  | 'ale'
  | 'matte'
  | 'pietro'
  | 'tommi';

export interface ThrowableSpec {
  kind:
    | 'penny'
    | 'claude_bot'
    | 'banknotes'
    | 'belt'
    | 'drone'
    | 'cig_bottle'
    | 'sickle_hammer'
    | 'physics_book'
    | 'mozzarella'
    | 'mp40_burst';
  label: string;
  damage: number;
  speed: number;
  stamina: number;
  path: 'floor' | 'chest';
  maxActive: number;
  line: string;
  // For alternating throwables (Mysterious One & Ale)
  altDamage?: number;
  altSpeed?: number;
  // For Tommi's 3-bullet burst
  burstCount?: number;
  burstSpacing?: number;
}

export interface SuperSpec {
  kind:
    | 'alle_worm'
    | 'gere_bike'
    | 'gabri_bolts'
    | 'nick_phase'
    | 'andre_flash'
    | 'mysterious_beam'
    | 'ale_dry'
    | 'matte_colors'
    | 'pietro_lunch'
    | 'tommi_coat';
  type: 'attack' | 'boost' | 'attack_then_boost';
  label: string;
  line: string;
  durationSec?: number;
}

export interface FighterDef {
  id: FighterId;
  name: string;
  title: string | null; // THE MYSTERIOUS ONE has null (show only name!)
  description: string;
  stats: {
    hp: number;
    str: number;
    dex: number;
    sta: number;
  };
  accentHex: number;
  accentCss: string;
  heavyLabel: string;
  throwable: ThrowableSpec;
  superMove: SuperSpec;
}

export const FIGHTERS: FighterDef[] = [
  {
    id: 'alle',
    name: 'ALLE',
    title: 'The Sexuologist',
    description:
      'The wokest motherfucker, always ranting about politically correct even if he secretly votes for Vannacci. Loves sex toys and is not too scared to use a dildo, not even in combat.',
    stats: { hp: 5, str: 6, dex: 5, sta: 4 },
    accentHex: 0xf472b6,
    accentCss: '#f472b6',
    heavyLabel: 'Kitchen Blade',
    throwable: {
      kind: 'penny',
      label: 'Penny (Dog)',
      damage: 46,
      speed: 5.4,
      stamina: 20,
      path: 'floor',
      maxActive: 1,
      line: 'GO PENNY!',
    },
    superMove: {
      kind: 'alle_worm',
      type: 'boost',
      label: 'Giant Pink Rubber Worm',
      line: 'SUCA!',
      durationSec: 6,
    },
  },
  {
    id: 'gere',
    name: 'GERE',
    title: 'The Technomancer',
    description:
      'Knows something about everything and fights too fast to follow. Talks only to AIs, the few beings that can keep up with him. Beat him if you can, or at least find him a girlfriend.',
    stats: { hp: 4, str: 5, dex: 5, sta: 6 },
    accentHex: 0x22d3ee,
    accentCss: '#22d3ee',
    heavyLabel: 'Computer Keyboard',
    throwable: {
      kind: 'claude_bot',
      label: 'Claude Code Companion',
      damage: 60,
      speed: 3.2,
      stamina: 27,
      path: 'floor',
      maxActive: 2,
      line: 'GO, LITTLE GUY!',
    },
    superMove: {
      kind: 'gere_bike',
      type: 'attack',
      label: 'Racing Bike Dash',
      line: 'ON YOUR LEFT!',
    },
  },
  {
    id: 'gabri',
    name: 'GABRI',
    title: 'The Trading Schizo',
    description:
      'Well known for his anger issues, and finally this is a place where they are useful. The trading algorithm melted his brain, but he quit all the substances, is at his best and ready to fight.',
    stats: { hp: 3, str: 7, dex: 5, sta: 5 },
    accentHex: 0x22c55e,
    accentCss: '#22c55e',
    heavyLabel: 'Closed Laptop Slam',
    throwable: {
      kind: 'banknotes',
      label: 'Banknote Bundles',
      damage: 45,
      speed: 5.0,
      stamina: 22,
      path: 'chest',
      maxActive: 2,
      line: 'KEEP THE CHANGE!',
    },
    superMove: {
      kind: 'gabri_bolts',
      type: 'attack',
      label: 'Trading Chart Lightning',
      line: 'TIME TO SELL!',
    },
  },
  {
    id: 'nick',
    name: 'NICK',
    title: 'The Hustler',
    description:
      'Also known as the Phasing Ghost or Snickity Snick, he is the mortal enemy of the mystery figure. Has survived multiple Article 75s and, you know, what doesn’t kill you makes you stronger.',
    stats: { hp: 4, str: 3, dex: 7, sta: 6 },
    accentHex: 0xf59e0b,
    accentCss: '#f59e0b',
    heavyLabel: 'Giant Joint',
    throwable: {
      kind: 'belt',
      label: 'Colorful Belts',
      damage: 36,
      speed: 5.6,
      stamina: 18,
      path: 'chest',
      maxActive: 2,
      line: 'BELT UP!',
    },
    superMove: {
      kind: 'nick_phase',
      type: 'attack_then_boost',
      label: 'Phasing Ghost Punch',
      line: 'SNICKITY SNICK!',
      durationSec: 5,
    },
  },
  {
    id: 'andre',
    name: 'ANDRE',
    title: 'The Photographer',
    description:
      'Loves trams, trains, planes, cameras and drones. Loves girls too, but they scare him. They call him Pinocchio: he just found his feelings, and his fists run faster than any express.',
    stats: { hp: 5, str: 5, dex: 6, sta: 4 },
    accentHex: 0x38bdf8,
    accentCss: '#38bdf8',
    heavyLabel: 'Camera Tripod',
    throwable: {
      kind: 'drone',
      label: 'Flying Drone',
      damage: 88,
      speed: 2.6,
      stamina: 36,
      path: 'chest',
      maxActive: 1,
      line: 'WATCH OUT!',
    },
    superMove: {
      kind: 'andre_flash',
      type: 'attack',
      label: 'Camera Stun Flash',
      line: 'SAY CHEESE!',
    },
  },
  {
    id: 'mysterious',
    name: 'THE MYSTERIOUS ONE',
    title: null, // DECIDED: None. Show only the name
    description:
      'Conceals his mysterious identity to avoid AIs gathering his data. The hustler already gave everything to them, including bank coordinates and birth certificate. He is secretly Juan.',
    stats: { hp: 5, str: 4, dex: 6, sta: 5 },
    accentHex: 0x14b8a6,
    accentCss: '#14b8a6',
    heavyLabel: 'Protest Sign',
    throwable: {
      kind: 'cig_bottle',
      label: 'Cigarette / Bottle',
      damage: 30,
      speed: 5.6,
      altDamage: 42,
      altSpeed: 3.8,
      stamina: 18,
      path: 'chest',
      maxActive: 2,
      line: 'I QUIT IT!',
    },
    superMove: {
      kind: 'mysterious_beam',
      type: 'attack',
      label: 'Sanitizer Spray Beam',
      line: 'SANITIZED!',
    },
  },
  {
    id: 'ale',
    name: 'ALE',
    title: 'The Leninist (with a PS5)',
    description:
      'Raised by a diplomat and a communist in theory. Has a house in Saline, orders in, dodges people and openly hates the Patatines. Starts every fight like a videogame: never finished one.',
    stats: { hp: 6, str: 5, dex: 5, sta: 4 },
    accentHex: 0xef4444,
    accentCss: '#ef4444',
    heavyLabel: 'Thick Lenin Book',
    throwable: {
      kind: 'sickle_hammer',
      label: 'Red Sickle / Hammer',
      damage: 50,
      speed: 5.2,
      altDamage: 62,
      altSpeed: 4.0,
      stamina: 24,
      path: 'chest',
      maxActive: 2,
      line: 'RED RISE!',
    },
    superMove: {
      kind: 'ale_dry',
      type: 'boost',
      label: 'Armchair Sun-Dry',
      line: 'HEAT? NO PROBLEM!',
      durationSec: 8,
    },
  },
  {
    id: 'matte',
    name: 'MATTE',
    title: 'The Enlightened',
    description:
      'The twin who left. A master’s in physics, and every punch is a lesson in gravity. He fights as he loves: a new one in every country. Between rounds he only talks about masturbation.',
    stats: { hp: 6, str: 8, dex: 3, sta: 3 },
    accentHex: 0xa855f7,
    accentCss: '#a855f7',
    heavyLabel: 'Calm Palm Strike',
    throwable: {
      kind: 'physics_book',
      label: 'Physics Books',
      damage: 32,
      speed: 5.0,
      stamina: 16,
      path: 'chest',
      maxActive: 2,
      line: 'LEARN!',
    },
    superMove: {
      kind: 'matte_colors',
      type: 'boost',
      label: 'Psychedelic Drops',
      line: 'I HEAR COLORS!',
      durationSec: 5.5,
    },
  },
  {
    id: 'pietro',
    name: 'PIETRO',
    title: 'The Raw Dogger',
    description:
      'The twin who settled. College of Europe, and every punch is approved by the Commission. He fights as he loves: one target, for years. Between rounds he only talks about masturbation.',
    stats: { hp: 8, str: 6, dex: 5, sta: 1 },
    accentHex: 0x3b82f6,
    accentCss: '#3b82f6',
    heavyLabel: 'Headbutt',
    throwable: {
      kind: 'mozzarella',
      label: 'Mozzarellas',
      damage: 84,
      speed: 3.6,
      stamina: 30,
      path: 'chest',
      maxActive: 2,
      line: 'STILL FRESH!',
    },
    superMove: {
      kind: 'pietro_lunch',
      type: 'boost',
      label: 'The Mozzarella Lunch',
      line: 'THE LUNCH!',
      durationSec: 10,
    },
  },
  {
    id: 'tommi',
    name: 'TOMMI',
    title: 'The Collector',
    description:
      'Always up for collecting historical heirlooms. He keeps saying it is just an interest. Has been spotted in full SS suit, marching around the house with a stretched arm.',
    stats: { hp: 5, str: 4, dex: 6, sta: 5 },
    accentHex: 0x94a3b8,
    accentCss: '#94a3b8',
    heavyLabel: 'Framed Painting',
    throwable: {
      kind: 'mp40_burst',
      label: 'MP 40 (3-Bullet Burst)',
      damage: 24,
      speed: 6.0,
      stamina: 26,
      path: 'chest',
      maxActive: 1,
      burstCount: 3,
      burstSpacing: 22,
      line: 'IT IS VINTAGE!',
    },
    superMove: {
      kind: 'tommi_coat',
      type: 'boost',
      label: 'Plain Grey Coat & Helmet',
      line: 'JUST AN INTEREST!',
      durationSec: 7,
    },
  },
];

export const FIGHTER_MAP: Record<FighterId, FighterDef> = Object.fromEntries(
  FIGHTERS.map((f) => [f.id, f])
) as Record<FighterId, FighterDef>;
