import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Image, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View, type ImageSourcePropType, type ViewStyle } from 'react-native';
import { MATCH_LEVELS, MATCH_TILES, type MatchLevel, type MatchTileId } from '../data/matchLevels';
import {
  addProgress,
  addInkSplatter,
  addInventoryShortage,
  cellKey,
  calculateMatchGroups,
  clearAllInk,
  createPlayableBoard,
  countLegalMoves,
  goalsMet,
  hasLegalMove,
  isAdjacent,
  makeCell,
  samePos,
  settleBoard,
  spreadInk,
  swapCells,
  type GoalProgress,
  type MatchCell,
  type MatchGroup,
  type MatchPos,
} from '../lib/match3Engine';

const C = {
  ink: '#160D08',
  panel: '#2A1B14',
  border: '#A56B36',
  gold: '#FFD45C',
  red: '#D95545',
  green: '#61BF7A',
  blue: '#4F78A5',
  white: '#FFF9F0',
  muted: '#E2C69B',
  danger: '#FF6868',
};

const WESTERN_ICON_ART: Record<string, ImageSourcePropType> = {
  'icon-01': require('../assets/match/western-picker-transparent/icon-01.png') as ImageSourcePropType,
  'icon-02': require('../assets/match/western-picker-transparent/icon-02.png') as ImageSourcePropType,
  'icon-03': require('../assets/match/western-picker-transparent/icon-03.png') as ImageSourcePropType,
  'icon-04': require('../assets/match/western-picker-transparent/icon-04.png') as ImageSourcePropType,
  'icon-05': require('../assets/match/western-picker-transparent/icon-05.png') as ImageSourcePropType,
  'icon-06': require('../assets/match/western-picker-transparent/icon-06.png') as ImageSourcePropType,
  'icon-07': require('../assets/match/western-picker-transparent/icon-07.png') as ImageSourcePropType,
  'icon-08': require('../assets/match/western-picker-transparent/icon-08.png') as ImageSourcePropType,
  'icon-09': require('../assets/match/western-picker-transparent/icon-09.png') as ImageSourcePropType,
  'icon-10': require('../assets/match/western-picker-transparent/icon-10.png') as ImageSourcePropType,
  'icon-11': require('../assets/match/western-picker-transparent/icon-11.png') as ImageSourcePropType,
  'icon-12': require('../assets/match/western-picker-transparent/icon-12.png') as ImageSourcePropType,
  'icon-13': require('../assets/match/western-picker-transparent/icon-13.png') as ImageSourcePropType,
  'icon-14': require('../assets/match/western-picker-transparent/icon-14.png') as ImageSourcePropType,
  'icon-15': require('../assets/match/western-picker-transparent/icon-15.png') as ImageSourcePropType,
  'icon-16': require('../assets/match/western-picker-transparent/icon-16.png') as ImageSourcePropType,
  'icon-17': require('../assets/match/western-picker-transparent/icon-17.png') as ImageSourcePropType,
  'icon-18': require('../assets/match/western-picker-transparent/icon-18.png') as ImageSourcePropType,
  'icon-19': require('../assets/match/western-picker-transparent/icon-19.png') as ImageSourcePropType,
  'icon-20': require('../assets/match/western-picker-transparent/icon-20.png') as ImageSourcePropType,
  'icon-21': require('../assets/match/western-picker-transparent/icon-21.png') as ImageSourcePropType,
  'icon-22': require('../assets/match/western-picker-transparent/icon-22.png') as ImageSourcePropType,
  'icon-23': require('../assets/match/western-picker-transparent/icon-23.png') as ImageSourcePropType,
  'icon-24': require('../assets/match/western-picker-transparent/icon-24.png') as ImageSourcePropType,
  'icon-25': require('../assets/match/western-picker-transparent/icon-25.png') as ImageSourcePropType,
};

type ComboTone = 'hit' | 'big' | 'jackpot';

type StarChoiceId = 'cross-clear' | 'extra-moves' | 'style-spin' | 'double-materials' | 'guaranteed-unlock' | 'double-score' | 'magic-sponge' | 'stock-fix';

type StarChoice = {
  id: StarChoiceId;
  name: string;
  short: string;
  description: string;
  unlockXp: number;
  icon: 'cross-clear' | 'moves' | 'shuffle' | 'materials' | 'unlock' | 'score' | 'sponge' | 'stock';
  instruction: string;
};

const STAR_CHOICES: StarChoice[] = [
  {
    id: 'cross-clear',
    name: 'Runway Clear',
    short: 'ROW + COL',
    description: 'Tap a piece to clear its whole row and column.',
    unlockXp: 75,
    icon: 'cross-clear',
    instruction: 'Runway Clear armed. Tap any piece to clear its row and column.',
  },
  {
    id: 'extra-moves',
    name: 'Second Wind',
    short: '+2 MOVES',
    description: 'Instantly add two moves to this run.',
    unlockXp: 220,
    icon: 'moves',
    instruction: 'Second Wind added two moves.',
  },
  {
    id: 'style-spin',
    name: 'Style Spin',
    short: 'PICK SWAP',
    description: 'Pick one icon and restyle it into a goal icon.',
    unlockXp: 280,
    icon: 'shuffle',
    instruction: 'Style Spin armed. Tap the icon you want to change.',
  },
  {
    id: 'double-materials',
    name: 'Double Materials',
    short: '2X MATS',
    description: 'If you clear this stage, material rewards are doubled.',
    unlockXp: 75,
    icon: 'materials',
    instruction: 'Double Materials locked in for this stage clear.',
  },
  {
    id: 'guaranteed-unlock',
    name: 'Prize Guarantee',
    short: 'ITEM',
    description: 'If you clear this stage, the reward wheel guarantees an unlocked item.',
    unlockXp: 220,
    icon: 'unlock',
    instruction: 'Prize Guarantee is active for this round.',
  },
  {
    id: 'double-score',
    name: 'Spotlight Score',
    short: 'X2 SCORE',
    description: 'Your next 5 moves score double.',
    unlockXp: 75,
    icon: 'score',
    instruction: 'Spotlight Score is active for the next 5 moves.',
  },
  {
    id: 'magic-sponge',
    name: 'Magic Sponge',
    short: 'CLEAN',
    description: 'Wipes every ink splatter off the board before it spreads again.',
    unlockXp: 75,
    icon: 'sponge',
    instruction: 'Magic Sponge cleaned every ink splatter.',
  },
  {
    id: 'stock-fix',
    name: 'Supply Drop',
    short: 'UNLOCK',
    description: 'Converts every inventory shortage square back into a regular icon.',
    unlockXp: 220,
    icon: 'stock',
    instruction: 'Supply Drop converted stock issues into regular icons.',
  },
];

export type MatchCompletionBonus = {
  materialMultiplier?: number;
  guaranteedPrize?: boolean;
  partialRatio?: number;
  movesRemaining?: number;
};

type ClearBurstParticle = {
  id: string;
  row: number;
  col: number;
  dx: number;
  dy: number;
  size: number;
  spin: number;
  kind: 'coin' | 'chip' | 'spark';
};

type ClearBurst = {
  id: string;
  positions: MatchPos[];
  color: string;
  glow: string;
  tone: ComboTone;
  particles: ClearBurstParticle[];
};

function goalLeft(goalCount: number, current: number) {
  return Math.max(0, goalCount - current);
}

function unlockedStarChoices(xp: number) {
  return STAR_CHOICES.filter(choice => xp >= choice.unlockXp);
}

function randomBoardPos(board: MatchCell[][]): MatchPos {
  const candidates: MatchPos[] = [];
  for (let row = 0; row < board.length; row += 1) {
    for (let col = 0; col < (board[0]?.length || 0); col += 1) {
      if (!board[row][col].blocked) candidates.push({ row, col });
    }
  }
  return candidates[Math.floor(Math.random() * Math.max(1, candidates.length))] || { row: 0, col: 0 };
}

function pickStarChoices(xp: number, pressure: number): StarChoice[] {
  const unlocked = unlockedStarChoices(xp);
  const pool = unlocked.length >= 3 ? unlocked : STAR_CHOICES.slice(0, 3);
  return pool
    .map(choice => {
      const lateBoost =
        choice.id === 'extra-moves' ||
        choice.id === 'guaranteed-unlock' ||
        choice.id === 'cross-clear' ||
        choice.id === 'magic-sponge' ||
        choice.id === 'stock-fix';
      const earlyBoost = choice.id === 'double-score' || choice.id === 'double-materials' || choice.id === 'style-spin';
      return {
        choice,
        weight: Math.random() - (lateBoost ? pressure * 0.45 : 0) - (earlyBoost ? (1 - pressure) * 0.16 : 0),
      };
    })
    .sort((a, b) => a.weight - b.weight)
    .slice(0, 3)
    .map(entry => entry.choice);
}

function clearPositionsAndRefill(board: MatchCell[][], level: MatchLevel, positions: MatchPos[], respectInk = false) {
  const marked = new Set<string>();
  const rows = board.length;
  const cols = board[0]?.length || 0;
  const next = board.map(row => row.map(cell => ({ ...cell })));
  const cleared: MatchTileId[] = [];

  for (const pos of positions) {
    const cell = board[pos.row]?.[pos.col];
    if (!cell || cell.blocked) continue;
    if (respectInk && cell.ink && !cell.special) {
      next[pos.row][pos.col] = { ...next[pos.row][pos.col], ink: false };
      continue;
    }
    marked.add(cellKey(pos));
    if (!cell.special) cleared.push(cell.tile);
  }

  for (let col = 0; col < cols; col += 1) {
    let segmentBottom = rows - 1;
    for (let row = rows - 1; row >= -1; row -= 1) {
      const hitBarrier = row < 0 || next[row][col].blocked;
      if (!hitBarrier) continue;
      const segmentTop = row + 1;
      const survivors: MatchCell[] = [];
      for (let scan = segmentBottom; scan >= segmentTop; scan -= 1) {
        if (!marked.has(cellKey({ row: scan, col }))) survivors.unshift(next[scan][col]);
      }
      const missing = segmentBottom - segmentTop + 1 - survivors.length;
      const refill = Array.from({ length: missing }, () => makeCell(level.tilePool[Math.floor(Math.random() * level.tilePool.length)]));
      const column = [...refill, ...survivors];
      for (let scan = segmentTop; scan <= segmentBottom; scan += 1) next[scan][col] = column[scan - segmentTop];
      segmentBottom = row - 1;
    }
  }

  return { board: next, cleared };
}

function boardWithSpecialTile(board: MatchCell[][], pos: MatchPos | null) {
  return board.map((row, rowIndex) => row.map((cell, colIndex) => ({
    ...cell,
    special: !!pos && rowIndex === pos.row && colIndex === pos.col,
    ink: !!pos && rowIndex === pos.row && colIndex === pos.col ? false : cell.ink,
  })));
}

function seedSparkTiles(board: MatchCell[][], count = 3) {
  const next: MatchCell[][] = board.map(row => row.map(cell => ({ ...cell, power: undefined })));
  const candidates: MatchPos[] = [];
  for (let row = 0; row < next.length; row += 1) {
    for (let col = 0; col < (next[0]?.length || 0); col += 1) {
      const cell = next[row][col];
      if (!cell.blocked && !cell.ink && !cell.special) candidates.push({ row, col });
    }
  }
  candidates
    .map(pos => ({ pos, weight: Math.random() }))
    .sort((a, b) => a.weight - b.weight)
    .slice(0, count)
    .forEach(({ pos }) => {
      next[pos.row][pos.col] = { ...next[pos.row][pos.col], power: 'spark' };
    });
  return next;
}

function expandMatchesForSpark(board: MatchCell[][], groups: MatchGroup[]) {
  const expanded = new Map<string, MatchPos>();
  const sparkCount = groups.reduce((sum, group) => sum + group.filter(pos => board[pos.row][pos.col].power === 'spark').length, 0);
  const reach = sparkCount ? Math.min(3, sparkCount) : 0;

  for (const group of groups) {
    for (const pos of group) expanded.set(posKey(pos), pos);
    if (!reach) continue;
    const sameRow = group.every(pos => pos.row === group[0].row);
    const sameCol = group.every(pos => pos.col === group[0].col);
    if (sameRow) {
      const row = group[0].row;
      const cols = group.map(pos => pos.col);
      for (let step = 1; step <= reach; step += 1) {
        for (const col of [Math.min(...cols) - step, Math.max(...cols) + step]) {
          const cell = board[row]?.[col];
          if (cell && !cell.blocked) expanded.set(posKey({ row, col }), { row, col });
        }
      }
    } else if (sameCol) {
      const col = group[0].col;
      const rows = group.map(pos => pos.row);
      for (let step = 1; step <= reach; step += 1) {
        for (const row of [Math.min(...rows) - step, Math.max(...rows) + step]) {
          const cell = board[row]?.[col];
          if (cell && !cell.blocked) expanded.set(posKey({ row, col }), { row, col });
        }
      }
    }
  }

  return { positions: [...expanded.values()], sparkCount, reach };
}

function attachedSpecialPositions(board: MatchCell[][], groups: MatchGroup[]) {
  const matched = uniqueMatchPositions(groups);
  const specialMap = new Map<string, MatchPos>();
  for (const pos of matched) {
    for (const neighbor of [
      { row: pos.row - 1, col: pos.col },
      { row: pos.row + 1, col: pos.col },
      { row: pos.row, col: pos.col - 1 },
      { row: pos.row, col: pos.col + 1 },
    ]) {
      if (neighbor.row < 0 || neighbor.col < 0 || neighbor.row >= board.length || neighbor.col >= (board[0]?.length || 0)) continue;
      if (board[neighbor.row][neighbor.col].special) specialMap.set(posKey(neighbor), neighbor);
    }
  }
  return [...specialMap.values()];
}

function posKey(pos: MatchPos) {
  return `${pos.row}:${pos.col}`;
}

function motionSeed(tileId: MatchTileId) {
  return tileId.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function burstTone(matchCount: number, groupCount: number): ComboTone {
  if (matchCount >= 8 || groupCount >= 3) return 'jackpot';
  if (matchCount >= 5 || groupCount >= 2) return 'big';
  return 'hit';
}

function uniqueMatchPositions(groups: MatchGroup[]) {
  const map = new Map<string, MatchPos>();
  for (const group of groups) {
    for (const pos of group) map.set(posKey(pos), pos);
  }
  return [...map.values()];
}

function levelTile(level: MatchLevel, tileId: MatchTileId) {
  return { ...MATCH_TILES[tileId], ...(level.tileSet?.[tileId] || {}) };
}

function buildClearBurst(groups: MatchGroup[], sourceBoard: MatchCell[][], level: MatchLevel): ClearBurst {
  const positions = uniqueMatchPositions(groups);
  const first = positions[0];
  const tile = levelTile(level, sourceBoard[first.row][first.col].tile);
  const tone = burstTone(positions.length, groups.length);
  const particles = positions.flatMap((pos, posIndex) => Array.from({ length: tone === 'jackpot' ? 10 : tone === 'big' ? 8 : 6 }).map((_, particleIndex) => {
    const seed = (pos.row + 1) * 53 + (pos.col + 1) * 97 + particleIndex * 41 + posIndex * 23;
    const angle = (seed % 360) * Math.PI / 180;
    const distance = 40 + (seed % 46);
    return {
      id: `${pos.row}-${pos.col}-${particleIndex}`,
      row: pos.row,
      col: pos.col,
      dx: Math.cos(angle) * distance,
      dy: Math.sin(angle) * distance - 8,
      size: 7 + (seed % 8),
      spin: seed % 2 === 0 ? 180 : -180,
      kind: particleIndex % 3 === 0 ? 'coin' : particleIndex % 3 === 1 ? 'chip' : 'spark',
    } satisfies ClearBurstParticle;
  }));

  return {
    id: `${Date.now()}-${positions.length}-${groups.length}`,
    positions,
    color: tile.base,
    glow: tile.glow,
    tone,
    particles,
  };
}

function BoostPicture({ boost, locked }: { boost: StarChoice; locked: boolean }) {
  if (boost.icon === 'cross-clear') {
    return (
      <View style={[styles.boostPicture, locked && styles.boostPictureLocked]}>
        <View style={styles.boostGrid}>
          {Array.from({ length: 9 }).map((_, index) => (
            <View key={index} style={[styles.boostGridCell, (index === 1 || index === 3 || index === 4 || index === 5 || index === 7) && styles.boostGridCellHot]} />
          ))}
        </View>
      </View>
    );
  }

  if (boost.icon === 'moves') {
    return (
      <View style={[styles.boostPicture, locked && styles.boostPictureLocked]}>
        <Text style={styles.boostPictureBig}>+2</Text>
      </View>
    );
  }

  if (boost.icon === 'materials') {
    return (
      <View style={[styles.boostPicture, locked && styles.boostPictureLocked]}>
        <Text style={styles.boostPictureBig}>2X</Text>
        <Text style={styles.boostPictureSmall}>M</Text>
      </View>
    );
  }

  if (boost.icon === 'unlock') {
    return (
      <View style={[styles.boostPicture, locked && styles.boostPictureLocked]}>
        <Text style={styles.boostPictureBig}>*</Text>
        <Text style={styles.boostPictureSmall}>+</Text>
      </View>
    );
  }

  if (boost.icon === 'score') {
    return (
      <View style={[styles.boostPicture, locked && styles.boostPictureLocked]}>
        <Text style={styles.boostPictureBig}>X2</Text>
      </View>
    );
  }

  if (boost.icon === 'sponge') {
    return (
      <View style={[styles.boostPicture, locked && styles.boostPictureLocked]}>
        <View style={styles.spongeIcon}>
          <View style={styles.spongeFoam} />
          <View style={[styles.spongeFoam, styles.spongeFoamTwo]} />
        </View>
      </View>
    );
  }

  if (boost.icon === 'stock') {
    return (
      <View style={[styles.boostPicture, locked && styles.boostPictureLocked]}>
        <Ionicons name="lock-open" size={28} color="#FFF4D7" />
        <Text style={styles.boostPictureSmall}>STOCK</Text>
      </View>
    );
  }

  return (
    <View style={[styles.boostPicture, locked && styles.boostPictureLocked]}>
      <Text style={styles.boostPictureBig}>?</Text>
      <Text style={styles.boostPictureArrow}>{'->'}</Text>
      <Text style={styles.boostPictureSmall}>?</Text>
    </View>
  );
}

function StarMeterBar({ progress, reserve, charged }: { progress: number; reserve: number; charged: boolean }) {
  const clamped = Math.max(0, Math.min(100, progress));
  const reserveClamped = Math.max(0, Math.min(100, reserve));
  return (
    <View pointerEvents="none" style={styles.starMeterBarWrap}>
      <View style={styles.starMeterBarLabelRow}>
        <Text style={styles.starMeterBarLabel}>{charged ? 'Star Ready' : 'Star Charge'}</Text>
        <Text style={styles.starMeterBarValue}>{Math.round(charged ? reserveClamped : clamped)}%</Text>
      </View>
      <View style={[styles.starMeterBarTrack, charged && styles.starMeterBarTrackCharged]}>
        <View style={[styles.starMeterBarFill, charged && styles.starMeterBarFillRainbow, { width: `${clamped}%` }]} />
        {charged && reserveClamped > 0 ? <View style={[styles.starMeterBarReserve, { width: `${reserveClamped}%` }]} /> : null}
        {clamped > 2 ? <View style={[styles.starMeterBarSpark, charged && styles.starMeterBarSparkRainbow, { left: `${Math.min(96, clamped)}%` as ViewStyle['left'] }]} /> : null}
        {charged && reserveClamped > 2 ? <View style={[styles.starMeterBarSpark, styles.starMeterBarSparkWhite, { left: `${Math.min(96, reserveClamped)}%` as ViewStyle['left'] }]} /> : null}
      </View>
    </View>
  );
}

function RainbowStar({ size }: { size: number }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 620, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 620, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1.16] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] });

  return (
    <Animated.View pointerEvents="none" style={[styles.rainbowStarWrap, { width: size, height: size, transform: [{ scale }], opacity }]}>
      <Text style={[styles.rainbowStarTxt, { fontSize: Math.max(20, size * 0.72) }]}>★</Text>
    </Animated.View>
  );
}

function SpecialStarTile({ size }: { size: number }) {
  return (
    <View style={styles.specialTileFace}>
      <View style={[styles.specialTileHalo, { width: size * 0.82, height: size * 0.82, borderRadius: size * 0.41 }]} />
      <Text style={[styles.specialTileStar, { fontSize: size * 0.72, lineHeight: size * 0.78 }]}>★</Text>
    </View>
  );
}

function FallingTileFace({
  cell,
  level,
  selected,
  matched,
  tileSize,
}: {
  cell: MatchCell;
  level: MatchLevel;
  selected?: boolean;
  matched?: boolean;
  tileSize: number;
}) {
  const drop = useRef(new Animated.Value(-Math.max(28, tileSize * 1.2))).current;
  const fade = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    drop.setValue(-Math.max(28, tileSize * 1.2));
    fade.setValue(0.35);
    Animated.parallel([
      Animated.spring(drop, { toValue: 0, friction: 7, tension: 170, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
  }, [cell.id, drop, fade, tileSize]);

  return (
    <Animated.View style={[styles.fallingTileFace, { opacity: fade, transform: [{ translateY: drop }] }]}>
      <FashionItemFace tileId={cell.tile} level={level} selected={selected} matched={matched} tileSize={tileSize} />
    </Animated.View>
  );
}

function StarChoiceModal({
  visible,
  choices,
  onChoose,
}: {
  visible: boolean;
  choices: StarChoice[];
  onChoose: (choice: StarChoice) => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.starMenuOverlay}>
        <View style={styles.starMenuBackdrop} />
        <View style={styles.starMenuCard}>
          <View style={styles.starMenuHero}>
            <Text style={styles.starMenuHeroTxt}>★</Text>
          </View>
          <Text style={styles.starMenuEyebrow}>Special Star</Text>
          <Text style={styles.starMenuTitle}>Pick One</Text>
          <View style={styles.starChoiceRow}>
            {choices.map(choice => (
              <Pressable key={choice.id} style={({ pressed }) => [styles.starChoiceCard, pressed && styles.pressed]} onPress={() => onChoose(choice)}>
                <BoostPicture boost={choice} locked={false} />
                <Text style={styles.starChoiceShort}>{choice.short}</Text>
                <Text style={styles.starChoiceName}>{choice.name}</Text>
                <Text style={styles.starChoiceDesc}>{choice.description}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function NoMovesModal({ visible, onReshuffle }: { visible: boolean; onReshuffle: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.noMovesOverlay}>
        <View style={styles.noMovesCard}>
          <View style={styles.noMovesLights}>
            {Array.from({ length: 18 }).map((_, index) => (
              <View key={index} style={[styles.noMovesBulb, index % 3 === 0 && styles.noMovesBulbOn]} />
            ))}
          </View>
          <Text style={styles.noMovesKicker}>NO MOVES LEFT</Text>
          <Text style={styles.noMovesTitle}>Runway Reshuffle</Text>
          <Text style={styles.noMovesCopy}>Tap to blow up the board, reset the grid, and light up shiny combo tiles.</Text>
          <Pressable style={({ pressed }) => [styles.noMovesBtn, pressed && styles.pressed]} onPress={onReshuffle}>
            <Text style={styles.noMovesBtnTxt}>Detonate + Reshuffle</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function OutOfMovesModal({
  visible,
  coins,
  cost,
  partialRatio,
  onBuyMoves,
  onEndMatch,
}: {
  visible: boolean;
  coins: number;
  cost: number;
  partialRatio: number;
  onBuyMoves: () => void;
  onEndMatch: () => void;
}) {
  const canBuy = coins >= cost;
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.noMovesOverlay}>
        <View style={styles.noMovesCard}>
          <View style={styles.noMovesLights}>
            {Array.from({ length: 18 }).map((_, index) => (
              <View key={index} style={[styles.noMovesBulb, index % 2 === 0 && styles.noMovesBulbOn]} />
            ))}
          </View>
          <Text style={styles.noMovesKicker}>ROUND STILL COUNTS</Text>
          <Text style={styles.noMovesTitle}>Out of Moves</Text>
          <Text style={styles.noMovesCopy}>Buy five more moves, or bank {Math.round(partialRatio * 100)}% of the supplies for the progress you made.</Text>
          <Pressable disabled={!canBuy} style={({ pressed }) => [styles.noMovesBtn, !canBuy && styles.noMovesBtnDisabled, pressed && canBuy && styles.pressed]} onPress={onBuyMoves}>
            <Text style={styles.noMovesBtnTxt}>Buy +5 Moves - {cost} Coins</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.endMatchBtn, pressed && styles.pressed]} onPress={onEndMatch}>
            <Text style={styles.endMatchBtnTxt}>End + Claim Supplies</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function ClearExplosionLayer({
  burst,
  tilePixels,
  tileGap,
}: {
  burst: ClearBurst;
  tilePixels: number;
  tileGap: number;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: burst.tone === 'jackpot' ? 960 : 780,
      useNativeDriver: true,
    }).start();
  }, [burst.id, burst.tone, progress]);

  const ringScale = progress.interpolate({ inputRange: [0, 0.38, 1], outputRange: [0.32, 1.62, 2.35] });
  const ringOpacity = progress.interpolate({ inputRange: [0, 0.16, 0.7, 1], outputRange: [0, 1, 0.45, 0] });
  const coreScale = progress.interpolate({ inputRange: [0, 0.24, 1], outputRange: [0.2, 1.45, 0.55] });
  const coreOpacity = progress.interpolate({ inputRange: [0, 0.2, 0.72, 1], outputRange: [0, 0.92, 0.34, 0] });
  const particleOpacity = progress.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] });
  const particleScale = progress.interpolate({ inputRange: [0, 0.18, 1], outputRange: [0.4, 1.25, 0.72] });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {burst.positions.map(pos => {
        const left = pos.col * (tilePixels + tileGap);
        const top = pos.row * (tilePixels + tileGap);
        return (
          <View key={posKey(pos)} style={[styles.clearBurstCell, { left, top, width: tilePixels, height: tilePixels }]}>
            <Animated.View
              style={[
                styles.clearRing,
                {
                  borderColor: burst.glow,
                  opacity: ringOpacity,
                  transform: [{ scale: ringScale }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.clearCore,
                {
                  backgroundColor: burst.color,
                  opacity: coreOpacity,
                  transform: [{ scale: coreScale }],
                },
              ]}
            />
          </View>
        );
      })}
      {burst.particles.map(particle => {
        const left = particle.col * (tilePixels + tileGap) + tilePixels / 2 - particle.size / 2;
        const top = particle.row * (tilePixels + tileGap) + tilePixels / 2 - particle.size / 2;
        return (
          <Animated.View
            key={particle.id}
            style={[
              styles.prizeParticle,
              particle.kind === 'coin' && styles.prizeCoin,
              particle.kind === 'chip' && styles.prizeChip,
              {
                left,
                top,
                width: particle.size,
                height: particle.size,
                borderRadius: particle.size / 2,
                backgroundColor: particle.kind === 'coin' ? C.gold : particle.kind === 'chip' ? burst.color : C.white,
                opacity: particleOpacity,
                transform: [
                  { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, particle.dx] }) },
                  { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, particle.dy] }) },
                  { scale: particleScale },
                  { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${particle.spin}deg`] }) },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

function FloatingItemShape({ tileId, level }: { tileId: MatchTileId; level: MatchLevel }) {
  const tile = levelTile(level, tileId);
  const generatedArt = tile.artId ? WESTERN_ICON_ART[tile.artId] : undefined;

  if (generatedArt) {
    return <Image source={generatedArt} style={styles.generatedTileIcon} />;
  }

  if (tile.shape === 'cowboy-hat') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.hatCrown, { backgroundColor: tile.base, borderColor: tile.accent }]}>
          <View style={[styles.hatBand, { backgroundColor: tile.accent }]} />
        </View>
        <View style={[styles.hatBrim, { backgroundColor: tile.base, borderColor: tile.accent }]} />
        <View style={[styles.hatShine, { backgroundColor: tile.glow }]} />
      </View>
    );
  }

  if (tile.shape === 'star-badge') {
    return (
      <View style={styles.itemCanvas}>
        <View style={styles.starWrap}>
          {Array.from({ length: 6 }).map((_, index) => (
            <View
              key={index}
              style={[
                styles.starPoint,
                {
                  backgroundColor: tile.base,
                  borderColor: tile.accent,
                  transform: [{ rotate: `${index * 60}deg` }, { translateY: -12 }],
                },
              ]}
            />
          ))}
          <View style={[styles.starCenter, { backgroundColor: tile.base, borderColor: tile.accent }]}>
            <View style={[styles.starDot, { backgroundColor: tile.glow }]} />
          </View>
        </View>
      </View>
    );
  }

  if (tile.shape === 'cowboy-boot') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.bootShaft, { backgroundColor: tile.base, borderColor: tile.accent }]}>
          <View style={[styles.bootStitch, { borderColor: tile.glow }]} />
        </View>
        <View style={[styles.bootFoot, { backgroundColor: tile.base, borderColor: tile.accent }]} />
        <View style={[styles.bootHeel, { backgroundColor: tile.accent }]} />
        <View style={[styles.bootToe, { borderLeftColor: tile.base, borderTopColor: tile.accent }]} />
      </View>
    );
  }

  if (tile.shape === 'aviators') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.aviatorLens, styles.aviatorLeft, { backgroundColor: tile.base, borderColor: tile.accent }]} />
        <View style={[styles.aviatorLens, styles.aviatorRight, { backgroundColor: tile.base, borderColor: tile.accent }]} />
        <View style={[styles.aviatorBridge, { backgroundColor: tile.accent }]} />
        <View style={[styles.aviatorShine, { backgroundColor: tile.glow }]} />
      </View>
    );
  }

  if (tile.shape === 'cow-print') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.cowPrintSwatch, { backgroundColor: tile.base, borderColor: tile.accent }]}>
          <View style={[styles.cowSpot, styles.cowSpotOne, { backgroundColor: tile.accent }]} />
          <View style={[styles.cowSpot, styles.cowSpotTwo, { backgroundColor: tile.accent }]} />
          <View style={[styles.cowSpot, styles.cowSpotThree, { backgroundColor: tile.accent }]} />
        </View>
      </View>
    );
  }

  if (tile.shape === 'flannel-shirt' || tile.shape === 'western-shirt') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.shirtBody, { backgroundColor: tile.base, borderColor: tile.accent }]}>
          <View style={[styles.shirtPlacket, { backgroundColor: tile.glow }]} />
          <View style={[styles.shirtLine, styles.shirtLineOne, { backgroundColor: tile.accent }]} />
          <View style={[styles.shirtLine, styles.shirtLineTwo, { backgroundColor: tile.accent }]} />
          {tile.shape === 'western-shirt' ? <View style={[styles.shirtYoke, { borderColor: tile.accent }]} /> : null}
        </View>
        <View style={[styles.shirtSleeve, styles.shirtSleeveLeft, { backgroundColor: tile.base, borderColor: tile.accent }]} />
        <View style={[styles.shirtSleeve, styles.shirtSleeveRight, { backgroundColor: tile.base, borderColor: tile.accent }]} />
      </View>
    );
  }

  if (tile.shape === 'daisy-dukes') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.shortsLeft, { backgroundColor: tile.base, borderColor: tile.accent }]} />
        <View style={[styles.shortsRight, { backgroundColor: tile.base, borderColor: tile.accent }]} />
        <View style={[styles.shortsWaist, { backgroundColor: tile.accent }]} />
        <View style={[styles.shortsFray, styles.shortsFrayOne, { backgroundColor: tile.glow }]} />
        <View style={[styles.shortsFray, styles.shortsFrayTwo, { backgroundColor: tile.glow }]} />
      </View>
    );
  }

  if (tile.shape === 'belt-buckle') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.buckleOuter, { borderColor: tile.accent, backgroundColor: tile.base }]}>
          <View style={[styles.buckleInner, { borderColor: tile.glow }]} />
          <View style={[styles.buckleBar, { backgroundColor: tile.accent }]} />
        </View>
      </View>
    );
  }

  if (tile.shape === 'denim-jacket' || tile.shape === 'denim-vest' || tile.shape === 'fringe-jacket') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.jacketBody, { backgroundColor: tile.base, borderColor: tile.accent }]}>
          <View style={[styles.jacketOpen, { borderColor: tile.glow }]} />
          <View style={[styles.jacketPocket, { borderColor: tile.accent }]} />
          {tile.shape === 'fringe-jacket' ? <View style={[styles.fringeLine, { backgroundColor: tile.glow }]} /> : null}
        </View>
        {tile.shape !== 'denim-vest' ? (
          <>
            <View style={[styles.jacketSleeve, styles.jacketSleeveLeft, { backgroundColor: tile.base, borderColor: tile.accent }]} />
            <View style={[styles.jacketSleeve, styles.jacketSleeveRight, { backgroundColor: tile.base, borderColor: tile.accent }]} />
          </>
        ) : null}
      </View>
    );
  }

  if (tile.shape === 'denim-pocket') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.pocketItem, { backgroundColor: tile.base, borderColor: tile.accent }]}>
          <View style={[styles.pocketStitch, { borderColor: tile.glow }]} />
        </View>
      </View>
    );
  }

  if (tile.shape === 'bolo-tie') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.boloCord, styles.boloCordLeft, { backgroundColor: tile.base }]} />
        <View style={[styles.boloCord, styles.boloCordRight, { backgroundColor: tile.base }]} />
        <View style={[styles.boloGem, { backgroundColor: tile.accent, borderColor: tile.glow }]} />
      </View>
    );
  }

  if (tile.shape === 'cow-print-purse') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.purseHandle, { borderColor: tile.accent }]} />
        <View style={[styles.purseBody, { backgroundColor: tile.base, borderColor: tile.accent }]}>
          <View style={[styles.cowSpot, styles.cowSpotOne, { backgroundColor: tile.accent }]} />
          <View style={[styles.cowSpot, styles.cowSpotTwo, { backgroundColor: tile.accent }]} />
        </View>
      </View>
    );
  }

  if (tile.shape === 'lace-cami') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.camiBody, { backgroundColor: tile.base, borderColor: tile.accent }]}>
          <View style={[styles.camiLace, { backgroundColor: tile.glow }]} />
        </View>
        <View style={[styles.camiStrap, styles.camiStrapLeft, { backgroundColor: tile.accent }]} />
        <View style={[styles.camiStrap, styles.camiStrapRight, { backgroundColor: tile.accent }]} />
      </View>
    );
  }

  if (tile.shape === 'studded-boot') {
    return (
      <View style={styles.itemCanvas}>
        <View style={[styles.bootShaft, { backgroundColor: tile.base, borderColor: tile.accent }]}>
          <View style={[styles.bootStud, styles.bootStudOne, { backgroundColor: tile.glow }]} />
          <View style={[styles.bootStud, styles.bootStudTwo, { backgroundColor: tile.glow }]} />
        </View>
        <View style={[styles.bootFoot, { backgroundColor: tile.base, borderColor: tile.accent }]} />
        <View style={[styles.bootHeel, { backgroundColor: tile.accent }]} />
        <View style={[styles.bootToe, { borderLeftColor: tile.base, borderTopColor: tile.accent }]} />
      </View>
    );
  }

  return (
    <View style={styles.itemCanvas}>
      <View style={[styles.bandanaItem, { backgroundColor: tile.base, borderColor: tile.accent }]}>
        <View style={[styles.bandanaKnot, { backgroundColor: tile.accent }]} />
        <View style={[styles.bandanaStripe, styles.bandanaStripeOne, { backgroundColor: tile.glow }]} />
        <View style={[styles.bandanaStripe, styles.bandanaStripeTwo, { backgroundColor: tile.accent }]} />
        <View style={[styles.bandanaDot, styles.bandanaDotOne, { backgroundColor: tile.glow }]} />
        <View style={[styles.bandanaDot, styles.bandanaDotTwo, { backgroundColor: tile.glow }]} />
      </View>
    </View>
  );
}

function FashionItemFace({
  tileId,
  level,
  selected,
  matched,
  tileSize,
}: {
  tileId: MatchTileId;
  level: MatchLevel;
  selected?: boolean;
  matched?: boolean;
  tileSize: number;
}) {
  const tile = levelTile(level, tileId);
  const iconScale = Math.max(0.78, Math.min(1.08, tileSize / 46));
  const wobble = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(iconScale)).current;
  const seed = motionSeed(tileId);
  const wobbleDegrees = selected ? 5.2 : 2.2 + (seed % 4) * 0.22;
  const rotate = wobble.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [`-${wobbleDegrees}deg`, '0deg', `${wobbleDegrees}deg`],
  });
  const lift = wobble.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [1, -2, 1],
  });

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(seed % 740),
        Animated.timing(wobble, {
          toValue: 1,
          duration: 760 + (seed % 220),
          useNativeDriver: true,
        }),
        Animated.timing(wobble, {
          toValue: -1,
          duration: 980 + (seed % 260),
          useNativeDriver: true,
        }),
        Animated.timing(wobble, {
          toValue: 0,
          duration: 620 + (seed % 180),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [seed, wobble]);

  useEffect(() => {
    Animated.spring(pop, {
      toValue: iconScale * (selected ? 1.26 : matched ? 1.4 : 1),
      friction: selected ? 4 : 6,
      tension: selected ? 190 : 160,
      useNativeDriver: true,
    }).start();
  }, [iconScale, matched, pop, selected]);

  return (
    <View style={[styles.itemFace, selected && styles.itemFaceSelected, matched && styles.itemFaceMatched]}>
      <View style={[styles.itemGlow, selected && styles.itemGlowSelected, matched && styles.itemGlowMatched, { backgroundColor: tile.glow }]} />
      {selected ? <View style={[styles.selectedAura, { borderColor: tile.glow }]} /> : null}
      <Animated.View style={[styles.itemFloat, { transform: [{ translateY: lift }, { rotate }, { scale: pop }] }]}>
        <FloatingItemShape tileId={tileId} level={level} />
      </Animated.View>
    </View>
  );
}

function RewardRevealModal({
  level,
  playerXp,
  visible,
  nextLevelTitle,
  movesRemaining,
  onClaim,
}: {
  level: MatchLevel;
  playerXp: number;
  visible: boolean;
  nextLevelTitle?: string;
  movesRemaining: number;
  onClaim: () => void;
}) {
  const materialRewards = Object.entries(level.economyRewards?.materials || {}).filter(([, amount]) => (amount || 0) > 0);
  const newlyUnlockedBoosts = STAR_CHOICES.filter(boost => playerXp < boost.unlockXp && playerXp + level.rewards.glowXp >= boost.unlockXp);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClaim}>
      <View style={styles.rewardOverlay}>
        <View style={styles.rewardBackdrop} />
        <View style={styles.rewardCard}>
          <View style={styles.rewardBurst}>
            <Text style={styles.rewardBurstTxt}>*</Text>
          </View>
          <Text style={styles.rewardEyebrow}>Stage Cleared</Text>
          <Text style={styles.rewardTitle}>{level.reward.title}</Text>
          <Text style={styles.rewardSub}>{level.reward.description}</Text>
          <View style={styles.rewardNextPanel}>
            <Text style={styles.rewardNextLabel}>{nextLevelTitle ? 'Next Level Unlocked' : 'Contract Complete'}</Text>
            <Text style={styles.rewardNextTitle}>{nextLevelTitle || 'Return to the contract board'}</Text>
          </View>
          <View style={styles.rewardRow}>
            <View style={styles.rewardPill}><Text style={styles.rewardPillLabel}>Coins</Text><Text style={styles.rewardPillValue}>+{level.economyRewards?.coins || 0}</Text></View>
            <View style={styles.rewardPill}><Text style={styles.rewardPillLabel}>Hype</Text><Text style={styles.rewardPillValue}>+{level.economyRewards?.hype || 0}</Text></View>
            <View style={styles.rewardPill}><Text style={styles.rewardPillLabel}>XP</Text><Text style={styles.rewardPillValue}>+{level.rewards.glowXp}</Text></View>
            <View style={styles.rewardPill}><Text style={styles.rewardPillLabel}>Moves</Text><Text style={styles.rewardPillValue}>{movesRemaining}</Text></View>
          </View>
          {newlyUnlockedBoosts.length ? (
            <View style={styles.unlockBoostPanel}>
              <Text style={styles.unlockBoostHeader}>Boost Unlocked</Text>
              {newlyUnlockedBoosts.map(boost => (
                <View key={boost.id} style={styles.unlockBoostCard}>
                  <BoostPicture boost={boost} locked={false} />
                  <View style={styles.unlockBoostCopy}>
                    <Text style={styles.unlockBoostName}>{boost.name}</Text>
                    <Text style={styles.unlockBoostDesc}>{boost.description}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
          <View style={styles.materialRewardGrid}>
            {materialRewards.map(([id, amount]) => (
              <View key={id} style={styles.materialRewardCard}>
                <Text style={styles.materialRewardIcon}>{id === 'denim' ? 'DEN' : id === 'rhinestone' ? 'RHI' : id === 'thread' ? 'THR' : 'COT'}</Text>
                <Text style={styles.materialRewardName}>{id}</Text>
                <Text style={styles.materialRewardAmount}>+{amount}</Text>
              </View>
            ))}
          </View>
          <Pressable style={({ pressed }) => [styles.rewardClaimBtn, pressed && styles.pressed]} onPress={onClaim}>
            <Text style={styles.rewardClaimTxt}>{nextLevelTitle ? 'Claim + Return' : 'Claim Rewards'}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export function MatchThreeLevel({
  levelIndex = 0,
  playerXp = 0,
  onExit,
  onComplete,
  coins = 0,
  onSpendCoins,
}: {
  levelIndex?: number;
  playerXp?: number;
  onExit: () => void;
  onComplete?: (level: MatchLevel, bonus?: MatchCompletionBonus) => void;
  coins?: number;
  onSpendCoins?: (amount: number) => boolean;
}) {
  const level = MATCH_LEVELS[Math.min(Math.max(0, levelIndex), MATCH_LEVELS.length - 1)] || MATCH_LEVELS[0];
  const progressionXpFloor = useMemo(
    () => MATCH_LEVELS.slice(0, Math.max(0, levelIndex)).reduce((sum, matchLevel) => sum + matchLevel.rewards.glowXp, 0),
    [levelIndex],
  );
  const boostXp = Math.max(playerXp, progressionXpFloor);
  const startingMoves = level.moves;
  const { width, height } = useWindowDimensions();
  const boardRows = level.boardRows || level.boardSize;
  const boardCols = level.boardCols || level.boardSize;
  const extraMoveCost = 25 + level.id * 5;
  const tileGap = 4;
  const maxBoardWidth = Math.min(width - 22, 410);
  const maxBoardHeight = Math.min(height * 0.66, 620);
  const tilePixels = Math.floor(Math.min(
    (maxBoardWidth - tileGap * (boardCols - 1)) / boardCols,
    (maxBoardHeight - tileGap * (boardRows - 1)) / boardRows,
  ));
  const actualBoardWidth = tilePixels * boardCols + tileGap * (boardCols - 1);
  const actualBoardHeight = tilePixels * boardRows + tileGap * (boardRows - 1);

  const [board, setBoard] = useState(() => createPlayableBoard(level));
  const [selected, setSelected] = useState<MatchPos | null>(null);
  const [previewMatches, setPreviewMatches] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(startingMoves);
  const [armedStarChoice, setArmedStarChoice] = useState<StarChoiceId | null>(null);
  const [starChoiceVisible, setStarChoiceVisible] = useState(false);
  const [starChoices, setStarChoices] = useState<StarChoice[]>([]);
  const [starPos, setStarPos] = useState<MatchPos | null>(null);
  const [starCharge, setStarCharge] = useState(0);
  const [starReserveCharge, setStarReserveCharge] = useState(0);
  const [movesSinceInkSpread, setMovesSinceInkSpread] = useState(0);
  const [movesSinceShortageAdded, setMovesSinceShortageAdded] = useState(0);
  const [materialMultiplier, setMaterialMultiplier] = useState(1);
  const [guaranteedPrize, setGuaranteedPrize] = useState(false);
  const [scoreMultiplierMoves, setScoreMultiplierMoves] = useState(0);
  const [progress, setProgress] = useState<GoalProgress>({} as GoalProgress);
  const [score, setScore] = useState(0);
  const [clearBurst, setClearBurst] = useState<ClearBurst | null>(null);
  const [message, setMessage] = useState('Swap two neighboring fashion pieces. Make 3 in a row to score.');
  const [won, setWon] = useState(false);
  const [lost, setLost] = useState(false);
  const [rewardVisible, setRewardVisible] = useState(false);
  const [pendingCompletionBonus, setPendingCompletionBonus] = useState<MatchCompletionBonus | null>(null);
  const [noMovesVisible, setNoMovesVisible] = useState(false);
  const [reshuffleFlash, setReshuffleFlash] = useState(false);
  const [processing, setProcessing] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const legalMoveCount = useMemo(() => countLegalMoves(board), [board]);

  useEffect(() => {
    return () => {
      timers.current.forEach(timeout => clearTimeout(timeout));
      timers.current = [];
    };
  }, []);

  useEffect(() => {
    timers.current.forEach(timeout => clearTimeout(timeout));
    timers.current = [];
    const nextBoard = createPlayableBoard(level);
    setBoard(nextBoard);
    setSelected(null);
    setPreviewMatches(new Set());
    setMoves(startingMoves);
    setArmedStarChoice(null);
    setStarChoiceVisible(false);
    setStarChoices([]);
    setStarPos(null);
    setStarCharge(0);
    setStarReserveCharge(0);
    setMovesSinceInkSpread(0);
    setMovesSinceShortageAdded(0);
    setMovesSinceShortageAdded(0);
    setMaterialMultiplier(1);
    setGuaranteedPrize(false);
    setScoreMultiplierMoves(0);
    setProgress({} as GoalProgress);
    setScore(0);
    setClearBurst(null);
    setMessage('Swap two neighboring fashion pieces. Make 3 in a row to score.');
    setWon(false);
    setLost(false);
    setRewardVisible(false);
    setPendingCompletionBonus(null);
    setNoMovesVisible(false);
    setReshuffleFlash(false);
    setProcessing(false);
  }, [level, startingMoves, boostXp]);

  useEffect(() => {
    if (processing || won || lost || rewardVisible || noMovesVisible || starChoiceVisible || moves <= 0) return;
    if (calculateMatchGroups(board).length > 0) return;
    if (legalMoveCount > 0) return;
    setMessage('No clean swaps left. Tap OK for a bonus reshuffle.');
    setNoMovesVisible(true);
  }, [board, legalMoveCount, lost, moves, noMovesVisible, processing, rewardVisible, starChoiceVisible, won]);

  function after(ms: number, callback: () => void) {
    const timeout = setTimeout(() => {
      timers.current = timers.current.filter(item => item !== timeout);
      callback();
    }, ms);
    timers.current.push(timeout);
  }

  const goalSummary = useMemo(() => level.goals.map(goal => {
    const tile = levelTile(level, goal.tile);
    const current = progress[goal.tile] || 0;
    return { ...goal, tile, current, left: goalLeft(goal.count, current) };
  }), [level, progress]);
  const partialRewardRatio = useMemo(() => {
    const goalTotal = level.goals.reduce((sum, goal) => sum + goal.count, 0) || 1;
    const collected = level.goals.reduce((sum, goal) => sum + Math.min(goal.count, progress[goal.tile] || 0), 0);
    return Math.max(0.2, Math.min(0.85, collected / goalTotal));
  }, [level, progress]);

  function finishResolution(
    result: { board: MatchCell[][]; cleared: MatchTileId[]; cascades?: number },
    nextMoves: number,
    gained: number,
    clearMessage: string,
    starTriggered = false,
  ) {
    const nextProgress = addProgress(progress, result.cleared);
    const didWin = goalsMet(level, nextProgress);
    let nextBoard = result.board;
    let inkSpread = false;
    let inkAdded = false;
    let shortageAdded = false;
    const movesTaken = startingMoves - nextMoves;

    if (!didWin && nextMoves > 0 && level.obstacles?.ink?.spreadEveryMoves) {
      const inkRules = level.obstacles.ink;
      const inkCount = nextBoard.flat().filter(cell => cell.ink).length;
      if (movesTaken >= (inkRules.startAfterMoves || 0) && inkCount < (inkRules.maxCount ?? 99)) {
        const nextInkCounter = movesSinceInkSpread + 1;
        if (inkCount === 0) {
          nextBoard = addInkSplatter(nextBoard);
          inkAdded = true;
          setMovesSinceInkSpread(0);
        } else if (nextInkCounter >= inkRules.spreadEveryMoves) {
          nextBoard = spreadInk(nextBoard, 1);
          inkSpread = true;
          setMovesSinceInkSpread(0);
        } else {
          setMovesSinceInkSpread(nextInkCounter);
        }
      } else {
        setMovesSinceInkSpread(0);
      }
    }

    if (!didWin && nextMoves > 0 && level.obstacles?.inventoryShortage?.addEveryMoves) {
      const shortageRules = level.obstacles.inventoryShortage;
      const addEveryMoves = shortageRules.addEveryMoves;
      const shortageCount = nextBoard.flat().filter(cell => cell.blocked).length;
      if (addEveryMoves && movesTaken >= (shortageRules.startAfterMoves || 0) && shortageCount < (shortageRules.maxCount ?? 99)) {
        const nextShortageCounter = movesSinceShortageAdded + 1;
        if (nextShortageCounter >= addEveryMoves) {
          nextBoard = addInventoryShortage(nextBoard);
          shortageAdded = true;
          setMovesSinceShortageAdded(0);
        } else {
          setMovesSinceShortageAdded(nextShortageCounter);
        }
      } else {
        setMovesSinceShortageAdded(0);
      }
    }

    const chargeGain = Math.min(
      44,
      13 + result.cleared.length * 1.35 + Math.max(0, (result.cascades || 1) - 1) * 10 + (nextMoves <= Math.ceil(startingMoves * 0.3) ? 7 : 0),
    );

    if (!didWin && nextMoves > 0) {
      if (starTriggered) {
        setStarPos(null);
        setStarCharge(100);
      } else if (starPos || starChoiceVisible) {
        setStarReserveCharge(current => Math.min(100, current + chargeGain));
      } else {
        const nextCharge = starCharge + chargeGain;
        if (nextCharge >= 100) {
          const specialPos = randomBoardPos(nextBoard);
          nextBoard = boardWithSpecialTile(nextBoard, specialPos);
          setStarPos(specialPos);
          setStarCharge(100);
        } else {
          setStarCharge(nextCharge);
        }
      }
    }

    setBoard(nextBoard);
    setPreviewMatches(new Set());
    setProgress(nextProgress);
    setMoves(nextMoves);
    setScore(current => current + gained);

    if (didWin) {
      setWon(true);
      setMessage(`${level.reward.title} cleared. That one felt good.`);
      setPendingCompletionBonus({ materialMultiplier, guaranteedPrize, movesRemaining: nextMoves });
      after(420, () => setRewardVisible(true));
    } else if (nextMoves <= 0) {
      setLost(true);
      setMessage('Out of moves. Buy more or claim partial supplies.');
    } else if (!hasLegalMove(nextBoard)) {
      setNoMovesVisible(true);
      setMessage('No moves left. Time for a runway reshuffle.');
    } else {
      setMessage(inkAdded ? `${clearMessage} Ink hit the board.` : inkSpread ? `${clearMessage} Ink spread.` : shortageAdded ? `${clearMessage} Inventory shortage locked a square.` : clearMessage);
      if (starTriggered) {
        after(420, () => {
          const pressure = Math.max(0, Math.min(1, 1 - nextMoves / startingMoves));
          setStarChoices(pickStarChoices(boostXp, pressure));
          setStarChoiceVisible(true);
          setMessage('Special Star burst. Pick one power and use it now.');
        });
      } else if (!starPos && starCharge + chargeGain >= 100) {
        setMessage('The star meter is full. A Special Star landed.');
      }
    }

    after(860, () => setClearBurst(null));
    after(260, () => setProcessing(false));
  }

  function cinematicReshuffle() {
    setNoMovesVisible(false);
    setProcessing(true);
    setReshuffleFlash(true);
    const allPositions = board.flatMap((row, rowIndex) => row.map((_, colIndex) => ({ row: rowIndex, col: colIndex })));
    setPreviewMatches(new Set(allPositions.map(posKey)));
    setClearBurst(buildClearBurst([allPositions], board, level));
    setMessage('RESHUFFLE BONUS. LIGHTING UP THE BOARD.');

    after(620, () => {
      const nextBoard = seedSparkTiles(createPlayableBoard(level), 3);
      setBoard(nextBoard);
      setSelected(null);
      setPreviewMatches(new Set());
      setClearBurst(null);
      setReshuffleFlash(false);
      setProcessing(false);
      setMessage('Three shiny tiles added. Match them to extend clears.');
    });
  }

  function buyExtraMoves() {
    if (!onSpendCoins?.(extraMoveCost)) {
      setMessage('Not enough coins yet. Claim partial supplies or try another run.');
      return;
    }
    setMoves(current => current + 5);
    setLost(false);
    setMessage('Five extra moves added. Make them count.');
  }

  function claimPartialReward() {
    onComplete?.(level, { materialMultiplier: 1, partialRatio: partialRewardRatio });
    onExit();
  }

  function pickStyleSpinTargetTile(currentBoard: MatchCell[][]) {
    const openGoals = level.goals.filter(goal => goalLeft(goal.count, progress[goal.tile] || 0) > 0);
    const targetTile = (openGoals[Math.floor(Math.random() * Math.max(1, openGoals.length))] || level.goals[0])?.tile || level.tilePool[0];
    const selectedTileCount = currentBoard.flat().filter(cell => !cell.blocked && cell.tile === targetTile).length;
    if (selectedTileCount >= 2) return targetTile;
    return targetTile;
  }

  function fireStyleSpin(pos: MatchPos) {
    setArmedStarChoice(null);
    setSelected(null);
    setProcessing(true);
    const targetTile = pickStyleSpinTargetTile(board);
    const swapped = board.map(row => row.map(cell => ({ ...cell })));
    swapped[pos.row][pos.col] = { ...makeCell(targetTile), power: swapped[pos.row][pos.col].power };
    setBoard(swapped);
    setPreviewMatches(new Set([posKey(pos)]));
    setMessage('Style Spin changed your picked icon toward a goal.');

    after(300, () => {
      const groups = calculateMatchGroups(swapped);
      if (!groups.length) {
        setPreviewMatches(new Set());
        setProcessing(false);
        setMessage('Style Spin changed that piece. Line it up for the next clear.');
        return;
      }
      const burst = buildClearBurst(groups, swapped, level);
      setClearBurst(burst);
      const result = settleBoard(swapped, level);
      const gained = result.cleared.length * 100 + Math.max(0, result.cascades - 1) * 400;
      finishResolution(result, moves, gained, `Style Spin triggered a clear. +${gained}.`);
    });
  }

  function applyStarChoice(choice: StarChoice) {
    setStarChoiceVisible(false);
    setStarChoices([]);
    setStarCharge(Math.min(72, starReserveCharge));
    setStarReserveCharge(0);

    if (choice.id === 'extra-moves') {
      setMoves(current => current + 2);
      setMessage(choice.instruction);
      return;
    }

    if (choice.id === 'cross-clear') {
      setArmedStarChoice(choice.id);
      setSelected(null);
      setMessage(choice.instruction);
      return;
    }

    if (choice.id === 'style-spin') {
      setArmedStarChoice(choice.id);
      setSelected(null);
      setMessage(choice.instruction);
      return;
    }

    if (choice.id === 'magic-sponge') {
      setBoard(current => clearAllInk(current));
      setMovesSinceInkSpread(0);
      setMessage(choice.instruction);
      return;
    }

    if (choice.id === 'stock-fix') {
      let converted = 0;
      const nextBoard = board.map(row => row.map(cell => {
        if (!cell.blocked) return cell;
        converted += 1;
        return { ...makeCell(cell.tile || level.tilePool[Math.floor(Math.random() * level.tilePool.length)]), power: cell.power };
      }));
      setBoard(nextBoard);
      setMovesSinceShortageAdded(0);
      setMessage(converted ? `Supply Drop converted ${converted} stock issue${converted === 1 ? '' : 's'} into regular icons.` : 'Supply Drop is ready, but there are no stock issues on the board.');
      return;
    }

    if (choice.id === 'double-materials') {
      setMaterialMultiplier(2);
      setMessage(choice.instruction);
      return;
    }

    if (choice.id === 'guaranteed-unlock') {
      setGuaranteedPrize(true);
      setMessage(choice.instruction);
      return;
    }

    if (choice.id === 'double-score') {
      setScoreMultiplierMoves(5);
      setMessage(choice.instruction);
    }
  }

  function fireCrossClear(pos: MatchPos) {
    setArmedStarChoice(null);
    setSelected(null);
    setProcessing(true);

    const rows = board.length;
    const cols = board[0]?.length || 0;
    const map = new Map<string, MatchPos>();
    for (let col = 0; col < cols; col += 1) {
      if (!board[pos.row][col].blocked) map.set(posKey({ row: pos.row, col }), { row: pos.row, col });
    }
    for (let row = 0; row < rows; row += 1) {
      if (!board[row][pos.col].blocked) map.set(posKey({ row, col: pos.col }), { row, col: pos.col });
    }
    const positions = [...map.values()];
    setPreviewMatches(new Set(positions.map(posKey)));
    setClearBurst(buildClearBurst([positions], board, level));
    setMessage('Runway Clear swept the row and column.');

    after(420, () => {
      const cleared = clearPositionsAndRefill(board, level, positions);
      const settled = settleBoard(cleared.board, level);
      const combined = [...cleared.cleared, ...settled.cleared];
      const multiplier = scoreMultiplierMoves > 0 ? 2 : 1;
      const gained = (combined.length * 100 + 800 + Math.max(0, settled.cascades - 1) * 400) * multiplier;
      if (scoreMultiplierMoves > 0) setScoreMultiplierMoves(current => Math.max(0, current - 1));
      finishResolution({ board: settled.board, cleared: combined, cascades: settled.cascades }, moves, gained, `Runway Clear popped the board. +${gained}.`);
    });
  }

  function reset() {
    timers.current.forEach(timeout => clearTimeout(timeout));
    timers.current = [];
    const nextBoard = createPlayableBoard(level);
    setBoard(nextBoard);
    setSelected(null);
    setPreviewMatches(new Set());
    setMoves(startingMoves);
    setArmedStarChoice(null);
    setStarChoiceVisible(false);
    setStarChoices([]);
    setStarPos(null);
    setStarCharge(0);
    setStarReserveCharge(0);
    setMovesSinceInkSpread(0);
    setMovesSinceShortageAdded(0);
    setMaterialMultiplier(1);
    setGuaranteedPrize(false);
    setScoreMultiplierMoves(0);
    setProgress({} as GoalProgress);
    setScore(0);
    setClearBurst(null);
    setMessage('Swap two neighboring fashion pieces. Make 3 in a row to score.');
    setWon(false);
    setLost(false);
    setRewardVisible(false);
    setNoMovesVisible(false);
    setReshuffleFlash(false);
    setProcessing(false);
  }

  function confirmReset() {
    Alert.alert(
      'Restart round?',
      'Are you sure you want to restart and reshuffle this board?',
      [
        { text: 'Keep Playing', style: 'cancel' },
        { text: 'Restart', style: 'destructive', onPress: reset },
      ],
    );
  }

  function handlePress(pos: MatchPos) {
    if (processing || won || lost) return;

    if (armedStarChoice === 'style-spin') {
      fireStyleSpin(pos);
      return;
    }

    if (board[pos.row]?.[pos.col]?.blocked) {
      setMessage('Inventory shortage. That square is locked until you work around it.');
      return;
    }

    if (armedStarChoice === 'cross-clear') {
      fireCrossClear(pos);
      return;
    }

    if (!selected) {
      setSelected(pos);
      setMessage('Pick a neighboring piece to swap.');
      return;
    }

    if (samePos(selected, pos)) {
      setSelected(null);
      setMessage('Selection cleared.');
      return;
    }

    if (!isAdjacent(selected, pos)) {
      setSelected(pos);
      setMessage('That piece is selected. Now tap one touching it.');
      return;
    }

    const originalBoard = board;
    const swapped = swapCells(board, selected, pos);
    const matches = calculateMatchGroups(swapped);

    setSelected(null);
    setProcessing(true);
    setBoard(swapped);

    if (!matches.length) {
      setMessage('No match. It has to make 3 or more.');
      after(220, () => setBoard(originalBoard));
      after(380, () => {
        setProcessing(false);
        setMessage('Try a swap that lines up matching pieces.');
      });
      return;
    }

    const starHits = attachedSpecialPositions(swapped, matches);
    const sparkExpansion = expandMatchesForSpark(swapped, matches);
    const matchedKeys = new Set([...sparkExpansion.positions.map(posKey), ...starHits.map(posKey)]);
    const starTriggered = starHits.length > 0;
    const burst = buildClearBurst(starTriggered ? [...matches, starHits, sparkExpansion.positions] : [...matches, sparkExpansion.positions], swapped, level);
    setPreviewMatches(matchedKeys);
    setClearBurst(burst);
    setMessage(starTriggered ? 'SPECIAL LIT. PICK A POWER.' : burst.tone === 'jackpot' ? 'JACKPOT COMBO.' : burst.tone === 'big' ? 'COMBO.' : 'NICE.');

    after(burst.tone === 'jackpot' ? 460 : 360, () => {
      const result = starTriggered
        ? (() => {
            const cleared = clearPositionsAndRefill(swapped, level, [...sparkExpansion.positions, ...starHits], true);
            const settled = settleBoard(cleared.board, level);
            return {
              board: settled.board,
              cleared: [...cleared.cleared, ...settled.cleared],
              cascades: settled.cascades,
            };
          })()
        : sparkExpansion.sparkCount
          ? (() => {
              const cleared = clearPositionsAndRefill(swapped, level, sparkExpansion.positions, true);
              const settled = settleBoard(cleared.board, level);
              return {
                board: settled.board,
                cleared: [...cleared.cleared, ...settled.cleared],
                cascades: settled.cascades,
              };
            })()
          : settleBoard(swapped, level);
      const nextMoves = moves - 1;
      const basePoints = result.cleared.length * 100;
      const cascadeBonus = Math.max(0, result.cascades - 1) * 400;
      const multiplier = scoreMultiplierMoves > 0 ? 2 : 1;
      const gained = (basePoints + cascadeBonus) * multiplier;
      if (scoreMultiplierMoves > 0) setScoreMultiplierMoves(current => Math.max(0, current - 1));
      finishResolution(
        result,
        nextMoves,
        gained,
        starTriggered ? 'Special Star burst. Pick one power.' : sparkExpansion.sparkCount ? `Shiny clear extended ${sparkExpansion.reach} tile${sparkExpansion.reach === 1 ? '' : 's'} each way.` : result.cascades > 1 ? `Cascade x${result.cascades}. The board refilled with momentum.` : `+${gained}. Keep chasing the next pop.`,
        starTriggered,
      );
    });
  }

  const shortageCount = board.flat().filter(cell => cell.blocked).length;
  const inkCount = board.flat().filter(cell => cell.ink).length;
  const specialActive = !!starPos;
  const activeStatusText = [
    scoreMultiplierMoves > 0 ? `X2 score: ${scoreMultiplierMoves} moves` : null,
    materialMultiplier > 1 ? '2X materials on stage clear' : null,
    guaranteedPrize ? 'Prize guarantee active' : null,
    armedStarChoice === 'cross-clear' ? 'Tap any piece for row + column clear' : null,
    armedStarChoice === 'style-spin' ? 'Tap the icon you want to change' : null,
    specialActive ? 'Special star is live' : null,
    inkCount ? `${inkCount} ink splatter${inkCount === 1 ? '' : 's'}` : null,
  ].filter(Boolean).join(' / ');
  const topStatusText = activeStatusText || message;

  return (
    <LinearGradient colors={specialActive ? ['#140A13', '#27385C', '#7E693E'] : ['#2B160C', '#4F78A5', '#E0B568']} style={styles.root}>
      {specialActive ? <View pointerEvents="none" style={styles.specialDim} /> : null}
      <View style={styles.topBar}>
        <Pressable onPress={onExit} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Text style={styles.iconButtonText}>X</Text>
        </Pressable>
        <View style={styles.themeMarquee}>
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreBadgeLabel}>Score</Text>
            <Text style={styles.scoreBadgeValue}>{score}</Text>
          </View>
          <View style={styles.messageWrap}>
            <View style={styles.pinballBulbRow}>
              {Array.from({ length: 12 }).map((_, index) => (
                <View key={index} style={[styles.pinballBulb, (index + score + moves) % 4 === 0 && styles.pinballBulbOn]} />
              ))}
            </View>
            <Text style={styles.statusMessage} numberOfLines={1}>{topStatusText}</Text>
            <View style={styles.pinballBulbRow}>
              {Array.from({ length: 12 }).map((_, index) => (
                <View key={index} style={[styles.pinballBulb, (index + score) % 5 === 0 && styles.pinballBulbOnAlt]} />
              ))}
            </View>
          </View>
        </View>
        <Pressable onPress={confirmReset} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]} accessibilityLabel="Restart and reshuffle board">
          <Ionicons name="refresh" size={21} color={C.white} />
        </Pressable>
      </View>

      <View style={styles.scoreRow}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Moves Left</Text>
          <Text style={[styles.statValue, moves <= 5 && styles.lowMoves]}>{moves}</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Goal Left</Text>
          <Text style={styles.statValue}>{goalSummary.reduce((sum, goal) => sum + goal.left, 0)}</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Open Swaps</Text>
          <Text style={[styles.statValue, !legalMoveCount && styles.lowMoves]}>{legalMoveCount}</Text>
        </View>
      </View>

      <View style={styles.goalRow}>
        {goalSummary.map(goal => (
            <View key={goal.tile.id} style={styles.goalPill}>
              <View style={[styles.goalIcon, { borderColor: goal.tile.glow }]}>
                <View style={styles.goalIconArt}>
                  <FloatingItemShape tileId={goal.tile.id} level={level} />
                </View>
              </View>
            <Text style={styles.goalText}>{goal.left}</Text>
          </View>
        ))}
      </View>

      <StarMeterBar progress={starCharge} reserve={starReserveCharge} charged={starCharge >= 100 || specialActive || starChoiceVisible} />

      <View style={[styles.boardShell, specialActive && styles.boardShellSpecial, clearBurst && styles.boardShellHot, clearBurst?.tone === 'jackpot' && styles.boardShellJackpot, { width: actualBoardWidth + 14 }]}>
        {reshuffleFlash ? <View pointerEvents="none" style={styles.reshuffleFlash} /> : null}
        {specialActive ? <View pointerEvents="none" style={styles.rainbowBorder} /> : null}
        <View style={[styles.boardStage, { width: actualBoardWidth, height: actualBoardHeight }]}>
          <View pointerEvents="none" style={styles.boardAmbience}>
            <View style={styles.ambientSun} />
            <View style={styles.ambientRidge} />
            <View style={styles.ambientGrassBand}>
              {Array.from({ length: 24 }).map((_, index) => (
                <View
                  key={index}
                  style={[
                    styles.grassBlade,
                    {
                      left: `${index * 4.4}%`,
                      height: 26 + (index % 5) * 7,
                      opacity: 0.35 + (index % 4) * 0.08,
                      transform: [{ rotate: `${index % 2 === 0 ? -10 - (index % 5) : 8 + (index % 6)}deg` }],
                    },
                  ]}
                />
              ))}
            </View>
          </View>
          <View style={[styles.board, { width: actualBoardWidth, height: actualBoardHeight, gap: tileGap }]}>
            {board.map((row, rowIndex) => row.map((cell, colIndex) => {
              const pos = { row: rowIndex, col: colIndex };
              const isSelected = selected ? samePos(selected, pos) : false;
              const isMatched = previewMatches.has(posKey(pos));
              return (
                <Pressable
                  key={cell.id}
                  onPress={() => handlePress(pos)}
                  style={({ pressed }) => [
                    styles.tileButton,
                    {
                      width: tilePixels,
                      height: tilePixels,
                    },
                    isSelected && styles.tileButtonSelected,
                    isMatched && styles.tileButtonMatched,
                    pressed && styles.pressed,
                  ]}
                >
                  {cell.special ? <SpecialStarTile size={tilePixels} /> : <FallingTileFace cell={cell} level={level} selected={isSelected} matched={isMatched} tileSize={tilePixels} />}
                  {cell.power === 'spark' ? <View pointerEvents="none" style={styles.sparkTileAura}><View style={styles.sparkTileGloss} /><Text style={styles.sparkTileTxt}>✦</Text></View> : null}
                  {cell.ink ? <View pointerEvents="none" style={styles.inkSplatter}><View style={styles.inkSplatterDrop} /></View> : null}
                  {cell.blocked ? (
                    <View pointerEvents="none" style={styles.shortageLock}>
                      <Ionicons name="lock-closed" size={Math.max(16, tilePixels * 0.32)} color="#FFF9F0" />
                      <Text style={styles.shortageLockText}>STOCK</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            }))}
          </View>
          {clearBurst ? <ClearExplosionLayer burst={clearBurst} tilePixels={tilePixels} tileGap={tileGap} /> : null}
        </View>
      </View>

      <RewardRevealModal
        level={level}
        playerXp={playerXp}
        visible={rewardVisible}
        nextLevelTitle={MATCH_LEVELS[levelIndex + 1]?.name}
        movesRemaining={pendingCompletionBonus?.movesRemaining ?? moves}
        onClaim={() => {
          onComplete?.(level, pendingCompletionBonus || { materialMultiplier, guaranteedPrize, movesRemaining: moves });
          setRewardVisible(false);
          setPendingCompletionBonus(null);
          onExit();
        }}
      />
      <StarChoiceModal visible={starChoiceVisible} choices={starChoices} onChoose={applyStarChoice} />
      <NoMovesModal visible={noMovesVisible} onReshuffle={cinematicReshuffle} />
      <OutOfMovesModal
        visible={lost}
        coins={coins}
        cost={extraMoveCost}
        partialRatio={partialRewardRatio}
        onBuyMoves={buyExtraMoves}
        onEndMatch={claimPartialReward}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 16,
  },
  specialDim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10,7,18,0.26)',
  },
  topBar: {
    width: '100%',
    maxWidth: 470,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 7,
    paddingBottom: 5,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(43,18,56,0.86)',
    borderWidth: 2,
    borderColor: C.border,
  },
  iconButtonText: {
    color: C.white,
    fontSize: 18,
    fontWeight: '900',
  },
  themeMarquee: {
    flex: 1,
    minHeight: 50,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#FFD45C',
    backgroundColor: '#110B08',
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  scoreBadge: {
    alignSelf: 'stretch',
    minWidth: 84,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,249,240,0.91)',
    borderRightWidth: 2,
    borderRightColor: 'rgba(165,107,54,0.74)',
  },
  scoreBadgeLabel: {
    color: C.ink,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  scoreBadgeValue: {
    color: '#5B2B17',
    fontSize: 18,
    fontWeight: '900',
  },
  messageWrap: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 8,
    justifyContent: 'center',
    gap: 3,
  },
  statusMessage: {
    color: '#FFD45C',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
    textShadowColor: '#FF5BC8',
    textShadowRadius: 8,
  },
  pinballBulbRow: {
    height: 5,
    flexDirection: 'row',
    gap: 3,
    overflow: 'hidden',
  },
  pinballBulb: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,212,92,0.18)',
  },
  pinballBulbOn: {
    backgroundColor: '#FF5BC8',
    shadowColor: '#FF5BC8',
    shadowOpacity: 1,
    shadowRadius: 7,
  },
  pinballBulbOnAlt: {
    backgroundColor: '#6DEBFF',
    shadowColor: '#6DEBFF',
    shadowOpacity: 1,
    shadowRadius: 7,
  },
  scoreRow: {
    width: '100%',
    maxWidth: 430,
    flexDirection: 'row',
    gap: 7,
    marginBottom: 5,
  },
  statBox: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(42,27,20,0.82)',
    borderWidth: 2,
    borderColor: C.border,
    alignItems: 'center',
  },
  statLabel: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  statValue: {
    color: C.white,
    fontSize: 18,
    fontWeight: '900',
  },
  lowMoves: {
    color: C.danger,
  },
  goalRow: {
    width: '100%',
    maxWidth: 430,
    flexDirection: 'row',
    gap: 6,
    marginBottom: 5,
  },
  goalPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,249,240,0.9)',
    borderWidth: 2,
    borderColor: 'rgba(255,212,92,0.78)',
  },
  goalIcon: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    backgroundColor: '#FFF9F0',
  },
  goalIconArt: {
    width: 44,
    height: 44,
    transform: [{ scale: 0.56 }],
  },
  goalText: {
    color: C.ink,
    fontSize: 16,
    fontWeight: '900',
  },
  activeBadgeRow: {
    width: '100%',
    maxWidth: 430,
    minHeight: 0,
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
    justifyContent: 'center',
  },
  activeBadge: {
    borderRadius: 8,
    backgroundColor: 'rgba(255,212,92,0.22)',
    borderWidth: 1,
    borderColor: C.gold,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  activeBadgeGreen: {
    borderRadius: 8,
    backgroundColor: 'rgba(97,191,122,0.22)',
    borderWidth: 1,
    borderColor: C.green,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  activeBadgeTxt: {
    color: C.white,
    fontSize: 10,
    fontWeight: '900',
  },
  boostRail: {
    width: '100%',
    maxWidth: 430,
    flexDirection: 'row',
    gap: 6,
    marginBottom: 7,
  },
  boostCard: {
    flex: 1,
    minHeight: 72,
    borderRadius: 8,
    backgroundColor: 'rgba(255,212,92,0.18)',
    borderWidth: 1,
    borderColor: C.gold,
    padding: 5,
    alignItems: 'center',
    gap: 3,
  },
  boostCardLocked: {
    backgroundColor: 'rgba(42,27,20,0.8)',
    borderColor: C.border,
    opacity: 0.7,
  },
  boostCardSpent: {
    opacity: 0.46,
  },
  boostCardArmed: {
    backgroundColor: 'rgba(97,191,122,0.2)',
    borderColor: C.green,
    borderWidth: 2,
  },
  boostPicture: {
    width: 40,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FFF9F0',
    borderWidth: 1,
    borderColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  boostPictureLocked: {
    backgroundColor: '#47352A',
    borderColor: '#7A6048',
  },
  boostGrid: {
    width: 27,
    height: 27,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
  },
  boostGridCell: {
    width: 7,
    height: 7,
    borderRadius: 2,
    backgroundColor: '#8FB0C8',
  },
  boostGridCellHot: {
    backgroundColor: C.gold,
  },
  boostPictureBig: {
    color: '#2B160C',
    fontSize: 18,
    fontWeight: '900',
  },
  boostPictureArrow: {
    position: 'absolute',
    color: '#7B4A22',
    fontSize: 10,
    fontWeight: '900',
    left: 14,
    top: 10,
  },
  boostPictureSmall: {
    position: 'absolute',
    color: C.red,
    fontSize: 14,
    fontWeight: '900',
    right: 6,
    bottom: 3,
  },
  spongeIcon: {
    width: 28,
    height: 18,
    borderRadius: 6,
    backgroundColor: '#FFE17A',
    borderWidth: 2,
    borderColor: '#C08A28',
    transform: [{ rotate: '-8deg' }],
  },
  spongeFoam: {
    position: 'absolute',
    width: 9,
    height: 9,
    borderRadius: 5,
    right: -3,
    top: -6,
    backgroundColor: '#FFFFFF',
  },
  spongeFoamTwo: {
    width: 6,
    height: 6,
    right: 5,
    top: -5,
  },
  rainbowStarWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    left: '10%',
    top: '10%',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.2)',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.9,
    shadowRadius: 12,
  },
  rainbowStarTxt: {
    color: '#FFFFFF',
    fontWeight: '900',
    textShadowColor: '#FF5BC8',
    textShadowRadius: 7,
  },
  boostCardCopy: {
    alignItems: 'center',
    minHeight: 24,
  },
  boostShort: {
    color: C.gold,
    fontSize: 8,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  boostName: {
    color: C.white,
    fontSize: 9,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 10,
  },
  boostCount: {
    color: C.white,
    fontSize: 8,
    fontWeight: '900',
  },
  boardShell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    padding: 7,
    marginTop: 5,
    backgroundColor: '#1A100A',
    borderWidth: 2,
    borderColor: C.gold,
    shadowColor: C.gold,
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
    position: 'relative',
  },
  starMeterBarWrap: {
    width: '100%',
    maxWidth: 430,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,212,92,0.72)',
    backgroundColor: 'rgba(26,16,10,0.88)',
    paddingHorizontal: 9,
    paddingVertical: 6,
    marginBottom: 3,
  },
  starMeterBarLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  starMeterBarLabel: {
    color: '#FFD45C',
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  starMeterBarValue: {
    color: '#FFF9F0',
    fontSize: 9,
    fontWeight: '900',
  },
  starMeterBarTrack: {
    height: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255,249,240,0.14)',
    overflow: 'visible',
    borderWidth: 1,
    borderColor: 'rgba(255,249,240,0.24)',
  },
  starMeterBarTrackCharged: {
    borderColor: 'rgba(255,255,255,0.72)',
  },
  starMeterBarFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#FFD45C',
  },
  starMeterBarFillRainbow: {
    backgroundColor: '#FF5BC8',
  },
  starMeterBarReserve: {
    position: 'absolute',
    left: 0,
    top: 1,
    bottom: 1,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  starMeterBarSpark: {
    position: 'absolute',
    top: -5,
    width: 15,
    height: 15,
    borderRadius: 999,
    backgroundColor: '#FFD45C',
    borderWidth: 2,
    borderColor: '#1A100A',
    shadowColor: '#FFF9F0',
    shadowOpacity: 0.95,
    shadowRadius: 9,
  },
  starMeterBarSparkRainbow: {
    backgroundColor: '#FF5BC8',
    borderColor: '#FFFFFF',
  },
  starMeterBarSparkWhite: {
    width: 12,
    height: 12,
    backgroundColor: '#FFFFFF',
    borderColor: '#6DEBFF',
    shadowColor: '#FFFFFF',
  },
  boardShellSpecial: {
    borderColor: '#FFFFFF',
    shadowColor: '#E67CFF',
    shadowOpacity: 0.78,
    shadowRadius: 26,
  },
  reshuffleFlash: {
    position: 'absolute',
    left: -10,
    right: -10,
    top: -10,
    bottom: -10,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.24)',
    borderWidth: 4,
    borderTopColor: '#FF5BC8',
    borderRightColor: '#6DEBFF',
    borderBottomColor: '#A9FF68',
    borderLeftColor: '#FFD45C',
    zIndex: 20,
  },
  rainbowBorder: {
    position: 'absolute',
    left: -3,
    right: -3,
    top: -3,
    bottom: -3,
    borderRadius: 11,
    borderWidth: 3,
    borderTopColor: '#FF5BC8',
    borderRightColor: '#6DEBFF',
    borderBottomColor: '#A9FF68',
    borderLeftColor: '#FFD45C',
  },
  boardShellHot: {
    borderColor: C.red,
    shadowColor: C.red,
    shadowOpacity: 0.72,
    shadowRadius: 24,
    elevation: 12,
  },
  boardShellJackpot: {
    borderColor: C.green,
    shadowColor: C.green,
    shadowOpacity: 0.86,
    shadowRadius: 28,
  },
  boardStage: {
    position: 'relative',
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#4F78A5',
  },
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    zIndex: 2,
  },
  boardAmbience: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#4F78A5',
  },
  ambientSun: {
    position: 'absolute',
    right: 18,
    top: 18,
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255,212,92,0.38)',
  },
  ambientRidge: {
    position: 'absolute',
    left: -24,
    right: -24,
    bottom: 54,
    height: 82,
    borderTopLeftRadius: 120,
    borderTopRightRadius: 120,
    backgroundColor: 'rgba(123,74,34,0.32)',
    transform: [{ rotate: '-2deg' }],
  },
  ambientGrassBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 94,
    backgroundColor: 'rgba(43,74,35,0.42)',
  },
  grassBlade: {
    position: 'absolute',
    bottom: -8,
    width: 5,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    backgroundColor: '#D4B166',
  },
  tileButton: {
    borderRadius: 8,
    backgroundColor: 'rgba(255,249,240,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,249,240,0.22)',
    padding: 1,
    zIndex: 3,
  },
  tileButtonSelected: {
    borderWidth: 2,
    borderColor: C.gold,
    backgroundColor: 'rgba(255,212,92,0.16)',
  },
  tileButtonMatched: {
    borderColor: 'rgba(255,255,255,0.5)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  sparkTileAura: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 6,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.88)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.65,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  sparkTileGloss: {
    position: 'absolute',
    left: '-20%',
    right: '-20%',
    top: '28%',
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.45)',
    transform: [{ rotate: '-28deg' }],
  },
  sparkTileTxt: {
    marginTop: 1,
    marginRight: 4,
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 17,
    fontWeight: '900',
    textShadowColor: '#FF5BC8',
    textShadowRadius: 8,
  },
  shortageLock: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(28,20,18,0.9)',
    borderWidth: 2,
    borderColor: 'rgba(255,249,240,0.82)',
  },
  shortageLockText: {
    color: '#FFF9F0',
    fontSize: 7,
    fontWeight: '900',
    marginTop: 1,
  },
  inkSplatter: {
    position: 'absolute',
    zIndex: 7,
    left: '7%',
    top: '7%',
    width: '36%',
    height: '36%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.58)',
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 5,
    transform: [{ rotate: '-18deg' }],
  },
  inkSplatterDrop: {
    width: '44%',
    height: '44%',
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.52)',
    position: 'absolute',
    right: -3,
    bottom: 2,
  },
  specialTileFace: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: '#130815',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderTopColor: '#FF5BC8',
    borderRightColor: '#6DEBFF',
    borderBottomColor: '#A9FF68',
    borderLeftColor: '#FFD45C',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.95,
    shadowRadius: 14,
  },
  specialTileHalo: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 4,
    borderTopColor: '#FF5BC8',
    borderRightColor: '#6DEBFF',
    borderBottomColor: '#A9FF68',
    borderLeftColor: '#FFD45C',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.88,
    shadowRadius: 12,
  },
  specialTileStar: {
    color: '#FFF9F0',
    fontWeight: '900',
    textShadowColor: '#FF5BC8',
    textShadowRadius: 9,
  },
  fallingTileFace: {
    width: '100%',
    height: '100%',
  },
  pressed: {
    opacity: 0.96,
    backgroundColor: 'rgba(255,212,92,0.18)',
    transform: [{ scale: 1.05 }],
  },
  itemFace: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  itemFaceSelected: {
    shadowColor: C.gold,
    shadowOpacity: 0.65,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  itemFaceMatched: {
    opacity: 0.58,
  },
  itemGlow: {
    position: 'absolute',
    width: '78%',
    height: '78%',
    borderRadius: 999,
    opacity: 0.18,
  },
  itemGlowSelected: {
    width: '96%',
    height: '96%',
    opacity: 0.52,
  },
  itemGlowMatched: {
    width: '108%',
    height: '108%',
    opacity: 0.7,
  },
  selectedAura: {
    position: 'absolute',
    width: '92%',
    height: '92%',
    borderRadius: 8,
    borderWidth: 3,
    opacity: 0.85,
  },
  itemFloat: {
    width: 45,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemCanvas: {
    width: 44,
    height: 44,
  },
  generatedTileIcon: {
    width: 48,
    height: 48,
    resizeMode: 'contain',
  },
  hatCrown: {
    position: 'absolute',
    left: 9,
    top: 6,
    width: 26,
    height: 23,
    borderRadius: 9,
    borderWidth: 3,
    overflow: 'hidden',
  },
  hatBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 5,
    height: 5,
  },
  hatBrim: {
    position: 'absolute',
    left: 1,
    right: 1,
    bottom: 8,
    height: 13,
    borderRadius: 10,
    borderWidth: 3,
    transform: [{ rotate: '-3deg' }],
  },
  hatShine: {
    position: 'absolute',
    left: 17,
    top: 11,
    width: 5,
    height: 13,
    borderRadius: 4,
    opacity: 0.5,
  },
  starWrap: {
    position: 'absolute',
    left: 5,
    top: 5,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starPoint: {
    position: 'absolute',
    width: 15,
    height: 21,
    borderRadius: 4,
    borderWidth: 2,
  },
  starCenter: {
    width: 25,
    height: 25,
    borderRadius: 13,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  bootShaft: {
    position: 'absolute',
    left: 13,
    top: 2,
    width: 19,
    height: 30,
    borderRadius: 6,
    borderWidth: 3,
  },
  bootStitch: {
    position: 'absolute',
    left: 4,
    top: 6,
    width: 8,
    height: 13,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '-22deg' }],
  },
  bootFoot: {
    position: 'absolute',
    left: 7,
    bottom: 5,
    width: 31,
    height: 14,
    borderRadius: 6,
    borderWidth: 3,
  },
  bootHeel: {
    position: 'absolute',
    left: 10,
    bottom: 1,
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  bootToe: {
    position: 'absolute',
    right: 0,
    bottom: 9,
    width: 0,
    height: 0,
    borderLeftWidth: 13,
    borderTopWidth: 8,
    borderBottomWidth: 4,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  horseshoeArc: {
    position: 'absolute',
    left: 6,
    top: 4,
    width: 32,
    height: 36,
    borderRadius: 20,
    borderWidth: 8,
    borderTopWidth: 9,
    borderBottomWidth: 0,
  },
  horseshoeInner: {
    position: 'absolute',
    left: 14,
    top: 13,
    width: 17,
    height: 21,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 0,
    opacity: 0.55,
  },
  horseshoeEnd: {
    position: 'absolute',
    bottom: 4,
    width: 12,
    height: 10,
    borderRadius: 3,
    borderWidth: 2,
  },
  horseshoeEndLeft: {
    left: 5,
  },
  horseshoeEndRight: {
    right: 5,
  },
  horseshoeNail: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  cactusBody: {
    position: 'absolute',
    left: 17,
    top: 3,
    width: 14,
    height: 36,
    borderRadius: 8,
    borderWidth: 3,
  },
  cactusArm: {
    position: 'absolute',
    width: 15,
    height: 20,
    borderRadius: 8,
    borderWidth: 3,
  },
  cactusArmLeft: {
    left: 5,
    top: 16,
    borderRightWidth: 0,
  },
  cactusArmRight: {
    right: 3,
    top: 10,
    borderLeftWidth: 0,
  },
  cactusNeedle: {
    position: 'absolute',
    width: 2,
    height: 8,
    borderRadius: 2,
    opacity: 0.85,
  },
  cactusNeedleOne: {
    left: 21,
    top: 13,
    transform: [{ rotate: '28deg' }],
  },
  cactusNeedleTwo: {
    left: 24,
    top: 25,
    transform: [{ rotate: '-28deg' }],
  },
  bandanaItem: {
    position: 'absolute',
    left: 5,
    top: 6,
    width: 34,
    height: 33,
    borderRadius: 7,
    borderWidth: 3,
    overflow: 'hidden',
    transform: [{ rotate: '45deg' }],
  },
  bandanaKnot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  bandanaStripe: {
    position: 'absolute',
    width: 5,
    height: 42,
    top: -6,
    opacity: 0.56,
  },
  bandanaStripeOne: {
    left: 8,
  },
  bandanaStripeTwo: {
    right: 8,
  },
  bandanaDot: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 3,
    opacity: 0.85,
  },
  bandanaDotOne: {
    left: 8,
    top: 8,
  },
  bandanaDotTwo: {
    right: 8,
    bottom: 9,
  },
  aviatorLens: {
    position: 'absolute',
    top: 15,
    width: 19,
    height: 15,
    borderRadius: 9,
    borderWidth: 3,
  },
  aviatorLeft: {
    left: 3,
    transform: [{ rotate: '8deg' }],
  },
  aviatorRight: {
    right: 3,
    transform: [{ rotate: '-8deg' }],
  },
  aviatorBridge: {
    position: 'absolute',
    left: 20,
    top: 20,
    width: 5,
    height: 4,
    borderRadius: 3,
  },
  aviatorShine: {
    position: 'absolute',
    left: 8,
    top: 18,
    width: 9,
    height: 3,
    borderRadius: 2,
    opacity: 0.65,
  },
  cowPrintSwatch: {
    position: 'absolute',
    left: 6,
    top: 6,
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 3,
    overflow: 'hidden',
    transform: [{ rotate: '-7deg' }],
  },
  cowSpot: {
    position: 'absolute',
    borderRadius: 999,
  },
  cowSpotOne: {
    left: 4,
    top: 4,
    width: 12,
    height: 9,
    transform: [{ rotate: '-18deg' }],
  },
  cowSpotTwo: {
    right: 3,
    top: 12,
    width: 14,
    height: 11,
    transform: [{ rotate: '24deg' }],
  },
  cowSpotThree: {
    left: 8,
    bottom: 3,
    width: 10,
    height: 8,
  },
  shirtBody: {
    position: 'absolute',
    left: 11,
    top: 9,
    width: 22,
    height: 29,
    borderRadius: 6,
    borderWidth: 3,
    overflow: 'hidden',
  },
  shirtPlacket: {
    position: 'absolute',
    left: 9,
    top: 0,
    bottom: 0,
    width: 3,
    opacity: 0.8,
  },
  shirtLine: {
    position: 'absolute',
    opacity: 0.48,
  },
  shirtLineOne: {
    left: 0,
    right: 0,
    top: 10,
    height: 3,
  },
  shirtLineTwo: {
    top: 0,
    bottom: 0,
    left: 5,
    width: 3,
  },
  shirtYoke: {
    position: 'absolute',
    left: 3,
    right: 3,
    top: 5,
    height: 8,
    borderBottomWidth: 2,
    borderRadius: 6,
  },
  shirtSleeve: {
    position: 'absolute',
    top: 12,
    width: 13,
    height: 18,
    borderRadius: 6,
    borderWidth: 3,
  },
  shirtSleeveLeft: {
    left: 2,
    transform: [{ rotate: '25deg' }],
  },
  shirtSleeveRight: {
    right: 2,
    transform: [{ rotate: '-25deg' }],
  },
  shortsLeft: {
    position: 'absolute',
    left: 7,
    top: 12,
    width: 17,
    height: 24,
    borderRadius: 5,
    borderWidth: 3,
    transform: [{ rotate: '4deg' }],
  },
  shortsRight: {
    position: 'absolute',
    right: 7,
    top: 12,
    width: 17,
    height: 24,
    borderRadius: 5,
    borderWidth: 3,
    transform: [{ rotate: '-4deg' }],
  },
  shortsWaist: {
    position: 'absolute',
    left: 8,
    right: 8,
    top: 10,
    height: 6,
    borderRadius: 3,
  },
  shortsFray: {
    position: 'absolute',
    bottom: 5,
    width: 11,
    height: 3,
    borderRadius: 2,
  },
  shortsFrayOne: {
    left: 9,
  },
  shortsFrayTwo: {
    right: 9,
  },
  buckleOuter: {
    position: 'absolute',
    left: 5,
    top: 11,
    width: 34,
    height: 24,
    borderRadius: 9,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buckleInner: {
    width: 19,
    height: 11,
    borderRadius: 5,
    borderWidth: 2,
  },
  buckleBar: {
    position: 'absolute',
    width: 4,
    height: 24,
    borderRadius: 3,
  },
  jacketBody: {
    position: 'absolute',
    left: 10,
    top: 7,
    width: 24,
    height: 32,
    borderRadius: 6,
    borderWidth: 3,
  },
  jacketOpen: {
    position: 'absolute',
    left: 8,
    top: 2,
    bottom: 3,
    width: 8,
    borderLeftWidth: 2,
    borderRightWidth: 2,
  },
  jacketPocket: {
    position: 'absolute',
    left: 3,
    bottom: 7,
    width: 7,
    height: 6,
    borderWidth: 2,
    borderRadius: 2,
  },
  jacketSleeve: {
    position: 'absolute',
    top: 11,
    width: 12,
    height: 23,
    borderRadius: 5,
    borderWidth: 3,
  },
  jacketSleeveLeft: {
    left: 3,
    transform: [{ rotate: '16deg' }],
  },
  jacketSleeveRight: {
    right: 3,
    transform: [{ rotate: '-16deg' }],
  },
  fringeLine: {
    position: 'absolute',
    left: 2,
    right: 2,
    bottom: 5,
    height: 3,
    borderRadius: 2,
  },
  pocketItem: {
    position: 'absolute',
    left: 8,
    top: 8,
    width: 28,
    height: 31,
    borderRadius: 6,
    borderWidth: 3,
  },
  pocketStitch: {
    position: 'absolute',
    left: 5,
    right: 5,
    top: 7,
    height: 14,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  boloCord: {
    position: 'absolute',
    top: 6,
    width: 4,
    height: 35,
    borderRadius: 3,
  },
  boloCordLeft: {
    left: 17,
    transform: [{ rotate: '9deg' }],
  },
  boloCordRight: {
    right: 17,
    transform: [{ rotate: '-9deg' }],
  },
  boloGem: {
    position: 'absolute',
    left: 14,
    top: 14,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
  },
  purseHandle: {
    position: 'absolute',
    left: 14,
    top: 4,
    width: 17,
    height: 16,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderRadius: 10,
  },
  purseBody: {
    position: 'absolute',
    left: 7,
    top: 16,
    width: 31,
    height: 22,
    borderRadius: 7,
    borderWidth: 3,
    overflow: 'hidden',
  },
  camiBody: {
    position: 'absolute',
    left: 12,
    top: 12,
    width: 20,
    height: 27,
    borderRadius: 7,
    borderWidth: 3,
    overflow: 'hidden',
  },
  camiLace: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 4,
    height: 5,
    opacity: 0.65,
  },
  camiStrap: {
    position: 'absolute',
    top: 5,
    width: 4,
    height: 12,
    borderRadius: 2,
  },
  camiStrapLeft: {
    left: 14,
    transform: [{ rotate: '18deg' }],
  },
  camiStrapRight: {
    right: 14,
    transform: [{ rotate: '-18deg' }],
  },
  bootStud: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  bootStudOne: {
    right: 3,
    top: 7,
  },
  bootStudTwo: {
    right: 3,
    top: 15,
  },
  clearBurstCell: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearRing: {
    position: 'absolute',
    width: '110%',
    height: '110%',
    borderRadius: 999,
    borderWidth: 4,
  },
  clearCore: {
    position: 'absolute',
    width: '74%',
    height: '74%',
    borderRadius: 999,
  },
  prizeParticle: {
    position: 'absolute',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.78)',
    shadowColor: C.white,
    shadowOpacity: 0.5,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  prizeCoin: {
    borderColor: '#FFF1A8',
  },
  prizeChip: {
    borderWidth: 2,
    borderColor: C.white,
  },
  scissorBlade: {
    position: 'absolute',
    width: 29,
    height: 8,
    borderRadius: 6,
    borderWidth: 1,
    left: 15,
    top: 16,
  },
  scissorBladeOne: {
    transform: [{ rotate: '-31deg' }],
  },
  scissorBladeTwo: {
    transform: [{ rotate: '31deg' }],
  },
  scissorHandle: {
    position: 'absolute',
    width: 15,
    height: 15,
    borderRadius: 10,
    borderWidth: 4,
    left: 2,
  },
  scissorHandleOne: {
    top: 8,
  },
  scissorHandleTwo: {
    bottom: 8,
  },
  scissorPivot: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 4,
    left: 16,
    top: 18,
  },
  buttonItem: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 18,
    borderWidth: 4,
    left: 5,
    top: 5,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
  },
  buttonRim: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 12,
    borderWidth: 2,
    left: 2,
    top: 2,
    opacity: 0.55,
  },
  buttonHole: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  buttonHoleOne: {
    left: 9,
    top: 9,
  },
  buttonHoleTwo: {
    right: 9,
    top: 9,
  },
  buttonHoleThree: {
    left: 9,
    bottom: 9,
  },
  buttonHoleFour: {
    right: 9,
    bottom: 9,
  },
  spoolCap: {
    position: 'absolute',
    width: 31,
    height: 8,
    borderRadius: 5,
    left: 7,
  },
  spoolTop: {
    top: 4,
  },
  spoolBottom: {
    bottom: 4,
  },
  spoolBody: {
    position: 'absolute',
    width: 25,
    height: 30,
    borderRadius: 5,
    borderWidth: 2,
    left: 10,
    top: 7,
    overflow: 'hidden',
  },
  spoolThreadLine: {
    position: 'absolute',
    width: 25,
    height: 2,
    left: -2,
    transform: [{ rotate: '-12deg' }],
    opacity: 0.82,
  },
  zipperTape: {
    position: 'absolute',
    width: 12,
    height: 38,
    borderRadius: 6,
    left: 16,
    top: 1,
  },
  zipperTooth: {
    position: 'absolute',
    width: 6,
    height: 4,
    borderRadius: 1,
    left: 19,
  },
  zipperPullRing: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    left: 13,
    bottom: 0,
  },
  zipperPullTab: {
    position: 'absolute',
    width: 5,
    height: 15,
    borderRadius: 3,
    left: 19,
    bottom: 12,
  },
  needleBody: {
    position: 'absolute',
    width: 6,
    height: 37,
    borderRadius: 5,
    borderWidth: 1,
    left: 19,
    top: 3,
    transform: [{ rotate: '36deg' }],
  },
  needleEye: {
    position: 'absolute',
    width: 12,
    height: 8,
    borderRadius: 7,
    borderWidth: 2,
    left: 11,
    top: 4,
    transform: [{ rotate: '36deg' }],
  },
  needlePoint: {
    position: 'absolute',
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    left: 27,
    bottom: 2,
    transform: [{ rotate: '36deg' }],
  },
  swatchItem: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 7,
    borderWidth: 3,
    left: 5,
    top: 5,
    overflow: 'hidden',
    transform: [{ rotate: '-9deg' }],
  },
  swatchFold: {
    position: 'absolute',
    right: -1,
    top: -1,
    width: 0,
    height: 0,
    borderLeftWidth: 11,
    borderTopWidth: 11,
    borderLeftColor: 'transparent',
    borderTopColor: 'transparent',
  },
  swatchStripe: {
    position: 'absolute',
    width: 7,
    height: 43,
    top: -5,
    opacity: 0.52,
    transform: [{ rotate: '22deg' }],
  },
  swatchStripeOne: {
    left: 8,
  },
  swatchStripeTwo: {
    right: 7,
  },
  messageCard: {
    width: '100%',
    maxWidth: 430,
    minHeight: 62,
    marginTop: 8,
    borderRadius: 8,
    padding: 10,
    backgroundColor: C.panel,
    borderWidth: 2,
    borderColor: C.border,
  },
  messageTitle: {
    color: C.gold,
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  messageText: {
    marginTop: 3,
    color: C.white,
    fontSize: 14,
    fontWeight: '800',
  },
  ruleCard: {
    width: '100%',
    maxWidth: 430,
    marginTop: 8,
    borderRadius: 8,
    padding: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  ruleText: {
    color: C.muted,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  rewardOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  rewardBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(22,13,8,0.72)',
  },
  rewardCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: C.gold,
    backgroundColor: '#FFF9F0',
    padding: 16,
    alignItems: 'center',
    gap: 10,
    shadowColor: C.gold,
    shadowOpacity: 0.55,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 14 },
    elevation: 14,
  },
  rewardBurst: {
    width: 66,
    height: 66,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#7B4A22',
    backgroundColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '45deg' }],
    marginTop: -38,
  },
  rewardBurstTxt: {
    color: '#7B4A22',
    fontSize: 38,
    fontWeight: '900',
    transform: [{ rotate: '-45deg' }],
  },
  rewardEyebrow: {
    color: '#4F78A5',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  rewardTitle: {
    color: '#2B160C',
    fontSize: 27,
    lineHeight: 31,
    fontWeight: '900',
    textAlign: 'center',
  },
  rewardSub: {
    color: '#6B4B32',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  rewardNextPanel: {
    width: '100%',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#A56B36',
    backgroundColor: '#2B160C',
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 2,
  },
  rewardNextLabel: {
    color: C.gold,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rewardNextTitle: {
    color: C.white,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '900',
    textAlign: 'center',
  },
  rewardRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
  },
  rewardPill: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(123,74,34,0.28)',
    backgroundColor: '#F7E4BC',
    paddingVertical: 9,
    alignItems: 'center',
  },
  rewardPillLabel: {
    color: '#7B4A22',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rewardPillValue: {
    color: '#2B160C',
    fontSize: 19,
    fontWeight: '900',
  },
  unlockBoostPanel: {
    width: '100%',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: C.gold,
    backgroundColor: '#2B160C',
    padding: 10,
    gap: 7,
  },
  unlockBoostHeader: {
    color: C.gold,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  unlockBoostCard: {
    borderRadius: 8,
    backgroundColor: 'rgba(255,249,240,0.1)',
    padding: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  unlockBoostCopy: {
    flex: 1,
  },
  unlockBoostName: {
    color: C.white,
    fontSize: 15,
    fontWeight: '900',
  },
  unlockBoostDesc: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  starMenuOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  starMenuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(8,5,16,0.72)',
  },
  starMenuCard: {
    width: '100%',
    maxWidth: 430,
    borderRadius: 12,
    borderWidth: 3,
    borderTopColor: '#FF5BC8',
    borderRightColor: '#6DEBFF',
    borderBottomColor: '#A9FF68',
    borderLeftColor: '#FFD45C',
    backgroundColor: '#201227',
    padding: 14,
    alignItems: 'center',
    gap: 9,
  },
  starMenuHero: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF9F0',
    borderWidth: 2,
    borderColor: C.gold,
    marginTop: -36,
  },
  starMenuHeroTxt: {
    color: '#FF5BC8',
    fontSize: 34,
    fontWeight: '900',
    textShadowColor: '#6DEBFF',
    textShadowRadius: 6,
  },
  starMenuEyebrow: {
    color: C.gold,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  starMenuTitle: {
    color: C.white,
    fontSize: 25,
    fontWeight: '900',
  },
  starChoiceRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
  },
  starChoiceCard: {
    flex: 1,
    minHeight: 150,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,212,92,0.55)',
    backgroundColor: 'rgba(255,249,240,0.1)',
    padding: 8,
    alignItems: 'center',
    gap: 5,
  },
  starChoiceShort: {
    color: C.gold,
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  starChoiceName: {
    color: C.white,
    fontSize: 13,
    lineHeight: 15,
    fontWeight: '900',
    textAlign: 'center',
  },
  starChoiceDesc: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  noMovesOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    backgroundColor: 'rgba(8,5,16,0.72)',
  },
  noMovesCard: {
    width: '88%',
    maxWidth: 380,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#FFD45C',
    backgroundColor: '#110B08',
    padding: 18,
    alignItems: 'center',
    shadowColor: '#FF5BC8',
    shadowOpacity: 0.72,
    shadowRadius: 24,
  },
  noMovesLights: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  noMovesBulb: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,212,92,0.25)',
  },
  noMovesBulbOn: {
    backgroundColor: '#FF5BC8',
    shadowColor: '#FF5BC8',
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  noMovesKicker: {
    color: '#6DEBFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  noMovesTitle: {
    color: '#FFD45C',
    fontSize: 25,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 4,
  },
  noMovesCopy: {
    color: C.white,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 8,
  },
  noMovesBtn: {
    marginTop: 16,
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: '#FFD45C',
    borderWidth: 2,
    borderColor: '#FFF9F0',
  },
  noMovesBtnTxt: {
    color: C.ink,
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  noMovesBtnDisabled: {
    opacity: 0.45,
  },
  endMatchBtn: {
    marginTop: 10,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,249,240,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,249,240,0.45)',
  },
  endMatchBtnTxt: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  materialRewardGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  materialRewardCard: {
    width: '48%',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#4F78A5',
    backgroundColor: '#E7F1FA',
    padding: 10,
    minHeight: 74,
  },
  materialRewardIcon: {
    color: '#4F78A5',
    fontSize: 11,
    fontWeight: '900',
  },
  materialRewardName: {
    color: '#2B160C',
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '900',
    textTransform: 'capitalize',
    marginTop: 2,
  },
  materialRewardAmount: {
    color: '#7B4A22',
    fontSize: 20,
    fontWeight: '900',
    marginTop: 2,
  },
  rewardClaimBtn: {
    width: '100%',
    borderRadius: 8,
    backgroundColor: '#2B160C',
    borderBottomWidth: 5,
    borderBottomColor: '#A56B36',
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 2,
  },
  rewardClaimTxt: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
});
