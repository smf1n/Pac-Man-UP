/* ============================================================
   Pac-Man: UP · Maze
   Процедурная генерация бесконечного лабиринта.
   Растёт по мере прохождения (каждые 1024 очка — новая зона).
   ============================================================ */

import { State, Utils } from './core.js';

/* ---------- Константы ---------- */
const CELL_WALL = 0;
const CELL_PATH = 1;
const CELL_DOT  = 2;

/* ---------- Генерация лабиринта ---------- */
export function generateMaze(seed = null) {
  const W = State.mazeWidth || 15;
  const H = State.mazeHeight || 25;

  /* Инициализация — всё стены */
  const maze = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) row.push(CELL_WALL);
    maze.push(row);
  }

  /* Генератор случайных чисел (детерминированный, если seed) */
  const rng = seed !== null ? Utils.seedRandom(seed) : Math.random;

  /* Проход «лабиринт» — алгоритм рекурсивного бэктрекинга */
  const visited = Array.from({ length: H }, () => Array(W).fill(false));
  const stack = [];

  /* Стартовая клетка — центр */
  const startX = Math.floor(W / 2);
  const startY = Math.floor(H / 2);

  /* Делаем стартовую клетку проходом */
  maze[startY][startX] = CELL_PATH;
  visited[startY][startX] = true;
  stack.push({ x: startX, y: startY });

  const directions = [
    { dx: 0, dy: -2 },
    { dx: 2, dy: 0 },
    { dx: 0, dy: 2 },
    { dx: -2, dy: 0 }
  ];

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const shuffled = [...directions].sort(() => rng() - 0.5);
    let moved = false;

    for (const dir of shuffled) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;

      if (nx > 0 && nx < W - 1 && ny > 0 && ny < H - 1 && !visited[ny][nx]) {
        /* Прорубаем стену между текущей и новой */
        const wallX = current.x + dir.dx / 2;
        const wallY = current.y + dir.dy / 2;
        maze[wallY][wallX] = CELL_PATH;
        maze[ny][nx] = CELL_PATH;
        visited[ny][nx] = true;
        stack.push({ x: nx, y: ny });
        moved = true;
        break;
      }
    }

    if (!moved) stack.pop();
  }

  /* Добавляем немного «петель» — убираем часть стен */
  const extraPassages = Math.floor((W * H) * 0.08);
  for (let i = 0; i < extraPassages; i++) {
    const x = Utils.randomInt(1, W - 2);
    const y = Utils.randomInt(1, H - 2);
    if (maze[y][x] === CELL_WALL) maze[y][x] = CELL_PATH;
  }

  /* Расставляем точки на всех проходах, кроме стартовой зоны */
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (maze[y][x] === CELL_PATH) {
        /* Стартовая зона — без точек */
        if (Math.abs(x - startX) <= 1 && Math.abs(y - startY) <= 1) continue;
        maze[y][x] = CELL_DOT;
      }
    }
  }

  /* Сохраняем в State */
  State.maze = maze;
  State.mazeWidth = W;
  State.mazeHeight = H;

  return {
    maze,
    startX,
    startY,
    width: W,
    height: H
  };
}

/* ---------- Расширение лабиринта (новая зона) ---------- */
export function expandMaze() {
  /* Каждые 1024 очка — увеличиваем размер */
  const newW = State.mazeWidth + 2;
  const newH = State.mazeHeight + 4;

  /* Не даём разрастись слишком сильно */
  if (newW > 31 || newH > 51) return false;

  State.mazeWidth = newW;
  State.mazeHeight = newH;
  State.zone++;

  const result = generateMaze();
  return result;
}

/* ---------- Проверка: можно ли войти в клетку ---------- */
export function isWall(x, y) {
  if (!State.maze || y < 0 || y >= State.mazeHeight) return true;
  if (x < 0 || x >= State.mazeWidth) return true;
  return State.maze[y][x] === CELL_WALL;
}

export function isPath(x, y) {
  return !isWall(x, y);
}

/* ---------- Удаление точки ---------- */
export function eatDot(x, y) {
  if (!State.maze || y < 0 || y >= State.mazeHeight) return false;
  if (x < 0 || x >= State.mazeWidth) return false;
  if (State.maze[y][x] === CELL_DOT) {
    State.maze[y][x] = CELL_PATH;
    return true;
  }
  return false;
}

/* ---------- Подсчёт оставшихся точек ---------- */
export function countDots() {
  let count = 0;
  if (!State.maze) return 0;
  for (let y = 0; y < State.mazeHeight; y++) {
    for (let x = 0; x < State.mazeWidth; x++) {
      if (State.maze[y][x] === CELL_DOT) count++;
    }
  }
  return count;
}

/* ---------- Ближайшая точка (для гравитации) ---------- */
export function nearestDot(worldX, worldY) {
  let best = null;
  let bestDist = Infinity;
  for (let y = 0; y < State.mazeHeight; y++) {
    for (let x = 0; x < State.mazeWidth; x++) {
      if (State.maze[y][x] !== CELL_DOT) continue;
      const wx = x * State.cellSize + State.cellSize / 2;
      const wy = y * State.cellSize + State.cellSize / 2;
      const d = Utils.distance(worldX, worldY, wx, wy);
      if (d < bestDist) {
        bestDist = d;
        best = { x: wx, y: wy, gx: x, gy: y };
      }
    }
  }
  return best;
}

/* ---------- Визуальные размеры лабиринта ---------- */
export function computeMazeLayout() {
  const canvasW = window.innerWidth;
  const canvasH = window.innerHeight;

  const cellSize = Math.min(
    28,
    Math.floor(Math.min(canvasW * 0.9 / State.mazeWidth, canvasH * 0.85 / State.mazeHeight))
  );

  State.cellSize = cellSize;

  const mazePxW = State.mazeWidth * cellSize;
  const mazePxH = State.mazeHeight * cellSize;

  State.mazeOffsetX = Math.floor((canvasW - mazePxW) / 2);
  State.mazeOffsetY = Math.floor((canvasH - mazePxH) / 2);

  return {
    cellSize,
    offsetX: State.mazeOffsetX,
    offsetY: State.mazeOffsetY,
    width: mazePxW,
    height: mazePxH
  };
}

/* ---------- Экспорт констант ---------- */
export const CELLS = {
  WALL: CELL_WALL,
  PATH: CELL_PATH,
  DOT: CELL_DOT
};

export default {
  generateMaze,
  expandMaze,
  isWall,
  isPath,
  eatDot,
  countDots,
  nearestDot,
  computeMazeLayout,
  CELLS
};
