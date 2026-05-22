import type { MatchLevel, MatchTileId } from '../data/matchLevels';

export type MatchCell = {
  id: string;
  tile: MatchTileId;
  blocked?: boolean;
  ink?: boolean;
  special?: boolean;
  power?: 'spark';
};

export type MatchPos = {
  row: number;
  col: number;
};

export type MatchGroup = MatchPos[];

export type GoalProgress = Partial<Record<MatchTileId, number>>;

let cellSeq = 0;

function boardRows(level: MatchLevel) {
  return level.boardRows || level.boardSize;
}

function boardCols(level: MatchLevel) {
  return level.boardCols || level.boardSize;
}

export function makeCell(tile: MatchTileId): MatchCell {
  cellSeq += 1;
  return { id: `${tile}-${cellSeq}`, tile };
}

function copyCell(cell: MatchCell): MatchCell {
  return { ...cell };
}

export function cloneBoard<T>(board: T[][]): T[][] {
  return board.map(row => row.slice());
}

export function isAdjacent(a: MatchPos, b: MatchPos) {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function cellKey(pos: MatchPos) {
  return `${pos.row}:${pos.col}`;
}

export function samePos(a: MatchPos, b: MatchPos) {
  return a.row === b.row && a.col === b.col;
}

function chooseTile(level: MatchLevel, board: MatchCell[][], row: number, col: number): MatchTileId {
  const pool = level.tilePool;
  const shuffled = pool
    .map(tile => ({ tile, weight: Math.random() }))
    .sort((a, b) => a.weight - b.weight)
    .map(entry => entry.tile);

  for (const tile of shuffled) {
    const left1 = board[row]?.[col - 1]?.tile;
    const left2 = board[row]?.[col - 2]?.tile;
    const up1 = board[row - 1]?.[col]?.tile;
    const up2 = board[row - 2]?.[col]?.tile;
    if (left1 === tile && left2 === tile) continue;
    if (up1 === tile && up2 === tile) continue;
    return tile;
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

function generateBoard(level: MatchLevel): MatchCell[][] {
  const board: MatchCell[][] = [];
  for (let row = 0; row < boardRows(level); row++) {
    board[row] = [];
    for (let col = 0; col < boardCols(level); col++) {
      board[row][col] = makeCell(chooseTile(level, board, row, col));
    }
  }
  return board;
}

export function createPlayableBoard(level: MatchLevel): MatchCell[][] {
  for (let attempt = 0; attempt < 60; attempt++) {
    const board = generateBoard(level);
    if (!calculateMatchGroups(board).length && hasLegalMove(board)) return board;
  }

  return generateBoard(level);
}

export function applyObstacles(board: MatchCell[][], level: MatchLevel) {
  const shortageCount = level.obstacles?.inventoryShortage?.count || 0;
  const inkCount = level.obstacles?.ink?.startCount || 0;
  if (!shortageCount && !inkCount) return board;

  const next = board.map(row => row.map(copyCell));
  const rows = next.length;
  const cols = next[0]?.length || 0;
  const centerRow = (rows - 1) / 2;
  const centerCol = (cols - 1) / 2;
  const positions: MatchPos[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const edgeDistance = Math.min(row, col, rows - 1 - row, cols - 1 - col);
      if (edgeDistance <= 0) continue;
      positions.push({ row, col });
    }
  }

  const shuffled = positions
    .map(pos => ({
      pos,
      weight: Math.random() + Math.abs(pos.row - centerRow) * 0.06 + Math.abs(pos.col - centerCol) * 0.05,
    }))
    .sort((a, b) => a.weight - b.weight)
    .map(entry => entry.pos);

  for (const pos of shuffled.slice(0, shortageCount)) {
    next[pos.row][pos.col] = { ...next[pos.row][pos.col], blocked: true, ink: false };
  }

  const inkPositions = shuffled
    .filter(pos => !next[pos.row][pos.col].blocked)
    .slice(shortageCount, shortageCount + inkCount);
  for (const pos of inkPositions) {
    next[pos.row][pos.col] = { ...next[pos.row][pos.col], ink: true };
  }

  return next;
}

export function calculateMatchGroups(board: MatchCell[][]): MatchGroup[] {
  const groups: MatchGroup[] = [];
  const rows = board.length;
  const cols = board[0]?.length || 0;

  for (let row = 0; row < rows; row++) {
    let runStart = 0;
    for (let col = 1; col <= cols; col++) {
      if (
        col < cols &&
        !board[row][col].blocked &&
        !board[row][col].special &&
        !board[row][runStart].blocked &&
        !board[row][runStart].special &&
        board[row][col].tile === board[row][runStart].tile
      ) continue;
      if (col - runStart >= 3) {
        const group: MatchGroup = [];
        for (let c = runStart; c < col; c++) {
          if (!board[row][c].blocked && !board[row][c].special) group.push({ row, col: c });
        }
        if (group.length >= 3) groups.push(group);
      }
      runStart = col;
    }
  }

  for (let col = 0; col < cols; col++) {
    let runStart = 0;
    for (let row = 1; row <= rows; row++) {
      if (
        row < rows &&
        !board[row][col].blocked &&
        !board[row][col].special &&
        !board[runStart][col].blocked &&
        !board[runStart][col].special &&
        board[row][col].tile === board[runStart][col].tile
      ) continue;
      if (row - runStart >= 3) {
        const group: MatchGroup = [];
        for (let r = runStart; r < row; r++) {
          if (!board[r][col].blocked && !board[r][col].special) group.push({ row: r, col });
        }
        if (group.length >= 3) groups.push(group);
      }
      runStart = row;
    }
  }

  return groups;
}

export function flattenMatchGroups(groups: MatchGroup[]): MatchPos[] {
  const matches = new Map<string, MatchPos>();
  for (const group of groups) {
    for (const pos of group) matches.set(cellKey(pos), pos);
  }
  return [...matches.values()];
}

export function swapCells(board: MatchCell[][], a: MatchPos, b: MatchPos) {
  if (board[a.row][a.col].blocked || board[b.row][b.col].blocked) return cloneBoard(board);
  const next = cloneBoard(board);
  const temp = next[a.row][a.col];
  next[a.row][a.col] = next[b.row][b.col];
  next[b.row][b.col] = temp;
  return next;
}

export function hasLegalMove(board: MatchCell[][]) {
  return countLegalMoves(board) > 0;
}

export function countLegalMoves(board: MatchCell[][]) {
  const rows = board.length;
  const cols = board[0]?.length || 0;
  let count = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const current = { row, col };
      if (board[row][col].blocked || board[row][col].special) continue;
      const neighbors = [
        { row: row + 1, col },
        { row, col: col + 1 },
      ].filter(pos => pos.row < rows && pos.col < cols && !board[pos.row][pos.col].blocked && !board[pos.row][pos.col].special);
      if (neighbors.some(neighbor => calculateMatchGroups(swapCells(board, current, neighbor)).length > 0)) {
        count += 1;
      }
    }
  }
  return count;
}

function refillBoard(board: MatchCell[][], level: MatchLevel, marked: Set<string>) {
  const next = board.map(row => row.map(copyCell));
  const rows = boardRows(level);
  const cols = boardCols(level);

  for (let col = 0; col < cols; col++) {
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

  return next;
}

export function settleBoard(board: MatchCell[][], level: MatchLevel) {
  let next = cloneBoard(board);
  const cleared: MatchTileId[] = [];
  const cascadeSizes: number[] = [];

  for (let guard = 0; guard < 16; guard++) {
    const groups = calculateMatchGroups(next);
    const matches = flattenMatchGroups(groups);
    if (!matches.length) break;

    const marked = new Set<string>();
    for (const pos of matches) {
      const cell = next[pos.row][pos.col];
      if (cell.ink) {
        next[pos.row][pos.col] = { ...cell, ink: false };
      } else {
        marked.add(cellKey(pos));
        cleared.push(cell.tile);
      }
    }
    cascadeSizes.push(matches.length);
    next = refillBoard(next, level, marked);
  }

  return {
    board: next,
    cleared,
    cascades: cascadeSizes.length,
    cascadeSizes,
  };
}

export function addProgress(current: GoalProgress, cleared: MatchTileId[]) {
  const next: GoalProgress = { ...current };
  for (const tile of cleared) next[tile] = (next[tile] || 0) + 1;
  return next;
}

export function spreadInk(board: MatchCell[][], count = 1): MatchCell[][] {
  let next = board.map(row => row.map(copyCell));
  const rows = next.length;
  const cols = next[0]?.length || 0;

  for (let spread = 0; spread < count; spread += 1) {
    const candidates: MatchPos[] = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        if (!next[row][col].ink) continue;
        for (const pos of [
          { row: row - 1, col },
          { row: row + 1, col },
          { row, col: col - 1 },
          { row, col: col + 1 },
        ]) {
          if (pos.row < 0 || pos.col < 0 || pos.row >= rows || pos.col >= cols) continue;
          const cell = next[pos.row][pos.col];
          if (!cell.blocked && !cell.ink) candidates.push(pos);
        }
      }
    }
    if (!candidates.length) break;
    const pos = candidates[Math.floor(Math.random() * candidates.length)];
    next[pos.row][pos.col] = { ...next[pos.row][pos.col], ink: true };
  }

  return next;
}

export function clearAllInk(board: MatchCell[][]): MatchCell[][] {
  return board.map(row => row.map(cell => (cell.ink ? { ...cell, ink: false } : { ...cell })));
}

export function addInkSplatter(board: MatchCell[][]): MatchCell[][] {
  const next = board.map(row => row.map(copyCell));
  const candidates: MatchPos[] = [];
  for (let row = 0; row < next.length; row += 1) {
    for (let col = 0; col < (next[0]?.length || 0); col += 1) {
      const cell = next[row][col];
      if (!cell.blocked && !cell.ink && !cell.special) candidates.push({ row, col });
    }
  }
  const pos = candidates[Math.floor(Math.random() * Math.max(1, candidates.length))];
  if (pos) next[pos.row][pos.col] = { ...next[pos.row][pos.col], ink: true };
  return next;
}

export function addInventoryShortage(board: MatchCell[][]): MatchCell[][] {
  const next = board.map(row => row.map(copyCell));
  const rows = next.length;
  const cols = next[0]?.length || 0;
  const candidates: MatchPos[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const edgeDistance = Math.min(row, col, rows - 1 - row, cols - 1 - col);
      const cell = next[row][col];
      if (edgeDistance > 0 && !cell.blocked && !cell.ink && !cell.special) candidates.push({ row, col });
    }
  }
  const pos = candidates[Math.floor(Math.random() * Math.max(1, candidates.length))];
  if (pos) next[pos.row][pos.col] = { ...next[pos.row][pos.col], blocked: true, ink: false };
  return next;
}

export function goalsMet(level: MatchLevel, progress: GoalProgress) {
  return level.goals.every(goal => (progress[goal.tile] || 0) >= goal.count);
}
