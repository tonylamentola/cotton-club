import type { EconomyReward } from './economy';

export type MatchTileId =
  | 'scissors'
  | 'rose-button'
  | 'thread-spool'
  | 'gold-zipper'
  | 'silver-needle'
  | 'fabric-swatch'
  | 'western-extra';

export type MatchTile = {
  id: MatchTileId;
  label: string;
  short: string;
  base: string;
  accent: string;
  glow: string;
  artId?: string;
  kind: 'atelier';
  shape:
    | 'cowboy-hat'
    | 'star-badge'
    | 'cowboy-boot'
    | 'bandana'
    | 'flannel-shirt'
    | 'daisy-dukes'
    | 'aviators'
    | 'cow-print'
    | 'belt-buckle'
    | 'denim-jacket'
    | 'western-shirt'
    | 'denim-pocket'
    | 'bolo-tie'
    | 'fringe-jacket'
    | 'cow-print-purse'
    | 'denim-vest'
    | 'lace-cami'
    | 'studded-boot';
};

export type MatchGoal = {
  tile: MatchTileId;
  count: number;
};

export type MatchLevel = {
  id: number;
  name: string;
  mood: string;
  moves: number;
  boardSize: number;
  boardRows?: number;
  boardCols?: number;
  stageTheme?: {
    id: string;
    title: string;
    material: string;
    accent: string;
    textureNote: string;
  };
  tileSet?: Partial<Record<MatchTileId, Omit<MatchTile, 'id'>>>;
  obstacles?: {
    inventoryShortage?: {
      count: number;
      startAfterMoves?: number;
      addEveryMoves?: number;
      maxCount?: number;
    };
    ink?: {
      startCount: number;
      spreadEveryMoves: number;
      startAfterMoves?: number;
      maxCount?: number;
    };
  };
  economyRewards?: EconomyReward;
  tilePool: MatchTileId[];
  goals: MatchGoal[];
  reward: {
    id: string;
    title: string;
    description: string;
    lootBagAdds: string[];
  };
  rewards: {
    glowXp: number;
    hype: number;
    bagTickets: number;
  };
};

export const MATCH_TILES: Record<MatchTileId, MatchTile> = {
  scissors: {
    id: 'scissors',
    label: 'Cowboy Hat',
    short: 'HAT',
    base: '#E8C983',
    accent: '#7B4A22',
    glow: '#FFF2BE',
    kind: 'atelier',
    shape: 'cowboy-hat',
  },
  'rose-button': {
    id: 'rose-button',
    label: 'Sheriff Star',
    short: 'STAR',
    base: '#FFD45C',
    accent: '#8A5B12',
    glow: '#FFF1A8',
    kind: 'atelier',
    shape: 'star-badge',
  },
  'thread-spool': {
    id: 'thread-spool',
    label: 'Cowboy Boot',
    short: 'BOOT',
    base: '#B86637',
    accent: '#5A2B16',
    glow: '#FFD8A8',
    kind: 'atelier',
    shape: 'cowboy-boot',
  },
  'gold-zipper': {
    id: 'gold-zipper',
    label: 'Horseshoe',
    short: 'SHOE',
    base: '#C9D3DB',
    accent: '#596A73',
    glow: '#FFFFFF',
    kind: 'atelier',
    shape: 'belt-buckle',
  },
  'silver-needle': {
    id: 'silver-needle',
    label: 'Cactus Pin',
    short: 'CCT',
    base: '#61BF7A',
    accent: '#195C34',
    glow: '#C8FFE0',
    kind: 'atelier',
    shape: 'flannel-shirt',
  },
  'fabric-swatch': {
    id: 'fabric-swatch',
    label: 'Denim Bandana',
    short: 'DEN',
    base: '#4F78A5',
    accent: '#203E66',
    glow: '#C7E7FF',
    kind: 'atelier',
    shape: 'bandana',
  },
  'western-extra': {
    id: 'western-extra',
    label: 'Western Fashion Extra',
    short: 'Extra',
    base: '#FFF9F0',
    accent: '#7B4A22',
    glow: '#FFFFFF',
    kind: 'atelier',
    shape: 'cow-print',
  },
};

export const MATCH_LEVELS: MatchLevel[] = [
  {
    id: 1,
    name: 'Western Basics',
    mood: 'Start the western rack with clean boutique staples: flannel, daisy dukes, hats, boots, bandanas, and badges.',
    moves: 34,
    boardSize: 8,
    boardRows: 9,
    boardCols: 6,
    stageTheme: {
      id: 'denim-western',
      title: 'Western Basics',
      material: 'Denim Swatch',
      accent: '#4F78A5',
      textureNote: 'flannel shirts, daisy dukes, cowboy hats, boots, bandanas, western badges',
    },
    tileSet: {
      scissors: { label: 'Cowboy Hat', short: 'Hat', base: '#E8C983', accent: '#7B4A22', glow: '#FFF2BE', artId: 'icon-01', kind: 'atelier', shape: 'cowboy-hat' },
      'rose-button': { label: 'Western Badge', short: 'Badge', base: '#FFD45C', accent: '#8A5B12', glow: '#FFF1A8', artId: 'icon-02', kind: 'atelier', shape: 'star-badge' },
      'thread-spool': { label: 'Cowboy Boot', short: 'Boot', base: '#B86637', accent: '#5A2B16', glow: '#FFD8A8', artId: 'icon-03', kind: 'atelier', shape: 'cowboy-boot' },
      'gold-zipper': { label: 'Bandana', short: 'Bandana', base: '#D95545', accent: '#802419', glow: '#FFD5CE', artId: 'icon-04', kind: 'atelier', shape: 'bandana' },
      'silver-needle': { label: 'Flannel Shirt', short: 'Flannel', base: '#C8434A', accent: '#2B160C', glow: '#FFDAD8', artId: 'icon-05', kind: 'atelier', shape: 'flannel-shirt' },
      'fabric-swatch': { label: 'Daisy Dukes', short: 'Shorts', base: '#4F78A5', accent: '#203E66', glow: '#C7E7FF', artId: 'icon-06', kind: 'atelier', shape: 'daisy-dukes' },
    },
    economyRewards: {
      coins: 35,
      hype: 8,
      materials: { denim: 4, cotton: 2, thread: 3, rhinestone: 1 },
    },
    tilePool: ['scissors', 'rose-button', 'thread-spool', 'gold-zipper', 'silver-needle', 'fabric-swatch'],
    goals: [
      { tile: 'scissors', count: 11 },
      { tile: 'silver-needle', count: 11 },
      { tile: 'fabric-swatch', count: 10 },
    ],
    reward: {
      id: 'denim-western-cache',
      title: 'Western Basics Rack',
      description: 'A starter rack of denim, thread, coins, and western fashion materials.',
      lootBagAdds: [],
    },
    rewards: {
      glowXp: 75,
      hype: 140,
      bagTickets: 2,
    },
  },
  {
    id: 2,
    name: 'Cow Print Drop',
    mood: 'The board gets tighter: cow print, aviators, buckles, denim jackets, and styled western accessories.',
    moves: 32,
    boardSize: 8,
    boardRows: 9,
    boardCols: 6,
    stageTheme: {
      id: 'cow-print-drop',
      title: 'Cow Print Drop',
      material: 'Cow Print',
      accent: '#2B160C',
      textureNote: 'aviators, cow print pieces, rhinestone buckles, denim jackets, boots, and bandanas',
    },
    tileSet: {
      scissors: { label: 'Aviators', short: 'Aviators', base: '#A8D7FF', accent: '#4C5C65', glow: '#FFFFFF', artId: 'icon-07', kind: 'atelier', shape: 'aviators' },
      'rose-button': { label: 'Cow Print', short: 'Cow', base: '#FFF9F0', accent: '#1F1712', glow: '#FFFFFF', artId: 'icon-08', kind: 'atelier', shape: 'cow-print' },
      'thread-spool': { label: 'Rhinestone Buckle', short: 'Buckle', base: '#FFD45C', accent: '#7B4A22', glow: '#FFFFFF', artId: 'icon-09', kind: 'atelier', shape: 'belt-buckle' },
      'gold-zipper': { label: 'Denim Jacket', short: 'Jacket', base: '#4F78A5', accent: '#203E66', glow: '#C7E7FF', artId: 'icon-10', kind: 'atelier', shape: 'denim-jacket' },
      'silver-needle': { label: 'Cowboy Boot', short: 'Boot', base: '#B86637', accent: '#5A2B16', glow: '#FFD8A8', artId: 'icon-11', kind: 'atelier', shape: 'cowboy-boot' },
      'fabric-swatch': { label: 'Bandana', short: 'Bandana', base: '#D95545', accent: '#802419', glow: '#FFD5CE', artId: 'icon-12', kind: 'atelier', shape: 'bandana' },
    },
    economyRewards: {
      coins: 48,
      hype: 12,
      materials: { denim: 5, cotton: 2, thread: 4, rhinestone: 2, flannel: 1 },
    },
    tilePool: ['scissors', 'rose-button', 'thread-spool', 'gold-zipper', 'silver-needle', 'fabric-swatch'],
    obstacles: {
      ink: { startCount: 0, spreadEveryMoves: 5, startAfterMoves: 5, maxCount: 5 },
    },
    goals: [
      { tile: 'rose-button', count: 14 },
      { tile: 'thread-spool', count: 13 },
      { tile: 'gold-zipper', count: 11 },
    ],
    reward: {
      id: 'cow-print-drop-cache',
      title: 'Cow Print Drop',
      description: 'Cow print styling pieces, rhinestone trim, and a stronger material payout.',
      lootBagAdds: [],
    },
    rewards: {
      glowXp: 95,
      hype: 180,
      bagTickets: 3,
    },
  },
  {
    id: 3,
    name: 'Pearl Snap Studio',
    mood: 'A more polished western fashion rack: pearl snaps, denim pockets, bolo ties, fringe, and boutique cow print.',
    moves: 30,
    boardSize: 8,
    boardRows: 9,
    boardCols: 6,
    stageTheme: {
      id: 'pearl-snap-studio',
      title: 'Pearl Snap Studio',
      material: 'Flannel Bolt',
      accent: '#C8434A',
      textureNote: 'pearl snap shirts, denim pockets, bolo ties, fringe jackets, cow print purses, and aviators',
    },
    tileSet: {
      scissors: { label: 'Pearl Snap Shirt', short: 'Pearl', base: '#F4E8D2', accent: '#7B4A22', glow: '#FFFFFF', artId: 'icon-13', kind: 'atelier', shape: 'western-shirt' },
      'rose-button': { label: 'Jean Pocket', short: 'Pocket', base: '#4F78A5', accent: '#203E66', glow: '#C7E7FF', artId: 'icon-14', kind: 'atelier', shape: 'denim-pocket' },
      'thread-spool': { label: 'Bolo Tie', short: 'Bolo', base: '#1F1712', accent: '#FFD45C', glow: '#FFFFFF', artId: 'icon-15', kind: 'atelier', shape: 'bolo-tie' },
      'gold-zipper': { label: 'Fringe Jacket', short: 'Fringe', base: '#B86637', accent: '#5A2B16', glow: '#FFD8A8', artId: 'icon-16', kind: 'atelier', shape: 'fringe-jacket' },
      'silver-needle': { label: 'Cow Print Purse', short: 'Purse', base: '#FFF9F0', accent: '#1F1712', glow: '#FFFFFF', artId: 'icon-17', kind: 'atelier', shape: 'cow-print-purse' },
      'fabric-swatch': { label: 'Aviators', short: 'Aviators', base: '#A8D7FF', accent: '#4C5C65', glow: '#FFFFFF', artId: 'icon-18', kind: 'atelier', shape: 'aviators' },
    },
    economyRewards: {
      coins: 62,
      hype: 16,
      materials: { denim: 6, cotton: 3, thread: 5, rhinestone: 2, flannel: 3 },
    },
    tilePool: ['scissors', 'rose-button', 'thread-spool', 'gold-zipper', 'silver-needle', 'fabric-swatch'],
    obstacles: {
      inventoryShortage: { count: 0, startAfterMoves: 8, addEveryMoves: 6, maxCount: 3 },
      ink: { startCount: 0, spreadEveryMoves: 4, startAfterMoves: 4, maxCount: 7 },
    },
    goals: [
      { tile: 'scissors', count: 15 },
      { tile: 'thread-spool', count: 15 },
      { tile: 'gold-zipper', count: 13 },
    ],
    reward: {
      id: 'pearl-snap-studio-cache',
      title: 'Pearl Snap Studio Cache',
      description: 'Flannel, denim, trim, and polished western accessories for stronger studio recipes.',
      lootBagAdds: [],
    },
    rewards: {
      glowXp: 120,
      hype: 225,
      bagTickets: 4,
    },
  },
  {
    id: 4,
    name: 'Rhinestone Rodeo',
    mood: 'The first hard western fashion board: denim vest, lace cami, studded boots, badge sparkle, buckles, and cow print.',
    moves: 30,
    boardSize: 8,
    boardRows: 9,
    boardCols: 6,
    stageTheme: {
      id: 'rhinestone-rodeo',
      title: 'Rhinestone Rodeo',
      material: 'Rhinestone Trim',
      accent: '#FFD45C',
      textureNote: 'denim vests, lace camis, studded boots, cow print, star badges, and rhinestone buckles',
    },
    tileSet: {
      scissors: { label: 'Denim Vest', short: 'Vest', base: '#4F78A5', accent: '#203E66', glow: '#C7E7FF', artId: 'icon-19', kind: 'atelier', shape: 'denim-vest' },
      'rose-button': { label: 'Lace Western Cami', short: 'Cami', base: '#FFF9F0', accent: '#D95545', glow: '#FFFFFF', artId: 'icon-20', kind: 'atelier', shape: 'lace-cami' },
      'thread-spool': { label: 'Studded Boot', short: 'Stud Boot', base: '#2B160C', accent: '#FFD45C', glow: '#FFFFFF', artId: 'icon-21', kind: 'atelier', shape: 'studded-boot' },
      'gold-zipper': { label: 'Cow Print', short: 'Cow', base: '#FFF9F0', accent: '#1F1712', glow: '#FFFFFF', artId: 'icon-22', kind: 'atelier', shape: 'cow-print' },
      'silver-needle': { label: 'Star Badge', short: 'Badge', base: '#FFD45C', accent: '#8A5B12', glow: '#FFF1A8', artId: 'icon-23', kind: 'atelier', shape: 'star-badge' },
      'fabric-swatch': { label: 'Rhinestone Buckle', short: 'Buckle', base: '#FFD45C', accent: '#7B4A22', glow: '#FFFFFF', artId: 'icon-24', kind: 'atelier', shape: 'belt-buckle' },
      'western-extra': { label: 'Western Bonus Piece', short: 'Bonus', base: '#FFF9F0', accent: '#7B4A22', glow: '#FFFFFF', artId: 'icon-25', kind: 'atelier', shape: 'cow-print-purse' },
    },
    economyRewards: {
      coins: 82,
      hype: 22,
      materials: { denim: 8, cotton: 3, thread: 6, rhinestone: 4, flannel: 3, leather: 1 },
    },
    tilePool: ['scissors', 'rose-button', 'thread-spool', 'gold-zipper', 'silver-needle', 'fabric-swatch', 'western-extra'],
    obstacles: {
      inventoryShortage: { count: 0, startAfterMoves: 5, addEveryMoves: 4, maxCount: 4 },
      ink: { startCount: 0, spreadEveryMoves: 3, startAfterMoves: 3, maxCount: 9 },
    },
    goals: [
      { tile: 'thread-spool', count: 16 },
      { tile: 'silver-needle', count: 15 },
      { tile: 'fabric-swatch', count: 15 },
    ],
    reward: {
      id: 'rhinestone-rodeo-cache',
      title: 'Rhinestone Rodeo Cache',
      description: 'A high-value western fashion payout with rhinestones, leather, denim, and hype.',
      lootBagAdds: [],
    },
    rewards: {
      glowXp: 150,
      hype: 280,
      bagTickets: 5,
    },
  },
];
