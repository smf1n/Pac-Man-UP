/* ============================================================
   Pac-Man: UP · Player
   Pac-Man: движение, жесты (4 направления), анимация рта,
   поедание точек, столкновения со стенами.
   ============================================================ */

import { State, Utils } from './core.js';
import { isWall, eatDot } from './maze.js';

/* ---------- Инициализация игрока ---------- */
export function initPlayer(startX, startY) {
  const cs = State.cellSize;
  State.player.x = startX * cs + cs / 2 + State.mazeOffsetX;
  State.player.y = startY * cs + cs / 2 + State.mazeOffsetY;
  State.player.dir = 'right';
  State.player.nextDir = 'right';
  State.player.alive = true;
  State.player.mouth = 0;
  State.player.speed = 4;
  State.player.radius = Math.max(10, cs * 0.42);
}

/* ---------- Смена направления (жест / клавиша) ---------- */
export function setDirection(dir) {
  if (State.mode === 'mirror') {
    dir = mirrorDirection(dir);
  }
  State.player.nextDir = dir;
}

function mirrorDirection(dir) {
  switch (dir) {
    case 'left':  return 'right';
    case 'right': return 'left';
    case 'up':    return 'down';
    case 'down':  return 'up';
    default:      return dir;
  }
}

/* ---------- Обновление игрока ---------- */
export function updatePlayer(dt) {
  const p = State.player;
  if (!p.alive) return;

  const cs = State.cellSize;
  const speed = p.speed * (dt / 16.67);

  /* Пробуем повернуть */
  if (p.nextDir !== p.dir) {
    if (canMove(p.x, p.y, p.nextDir, p.radius)) {
      p.dir = p.nextDir;
    }
  }

  /* Движение в текущем направлении */
  let nx = p.x;
  let ny = p.y;

  switch (p.dir) {
    case 'left':  nx -= speed; break;
    case 'right': nx += speed; break;
    case 'up':    ny -= speed; break;
    case 'down':  ny += speed; break;
  }

  /* Проверка стен */
  if (!canMove(nx, ny, p.dir, p.radius)) {
    /* Прижимаем к центру клетки */
    nx = snapAxis(p.x, p.dir, cs);
    ny = snapAxis(p.y, p.dir, cs);
    /* Пробуем nextDir ещё раз (тут же, для отзывчивости) */
    if (p.nextDir !== p.dir && canMove(nx, ny, p.nextDir, p.radius)) {
      p.dir = p.nextDir;
    }
  } else {
    p.x = nx;
    p.y = ny;
  }

  /* Проверка: не выехали ли за пределы лабиринта */
  if (p.x < State.mazeOffsetX - cs || p.x > State.mazeOffsetX + State.mazeWidth * cs + cs) {
    p.x = Utils.clamp(p.x, State.mazeOffsetX + cs / 2, State.mazeOffsetX + State.mazeWidth * cs - cs / 2);
  }
  if (p.y < State.mazeOffsetY - cs || p.y > State.mazeOffsetY + State.mazeHeight * cs + cs) {
    p.y = Utils.clamp(p.y, State.mazeOffsetY + cs / 2, State.mazeOffsetY + State.mazeHeight * cs - cs / 2);
  }

  /* Анимация рта */
  p.mouth = (p.mouth + dt * 0.008) % 1;

  /* Поедание точек */
  const gx = Math.floor((p.x - State.mazeOffsetX) / cs);
  const gy = Math.floor((p.y - State.mazeOffsetY) / cs);
  if (eatDot(gx, gy)) {
    onDotEaten();
  }
}

/* ---------- Проверка, можно ли двигаться ---------- */
function canMove(x, y, dir, radius) {
  const cs = State.cellSize;
  let tx = x;
  let ty = y;

  switch (dir) {
    case 'left':  tx -= radius; break;
    case 'right': tx += radius; break;
    case 'up':    ty -= radius; break;
    case 'down':  ty += radius; break;
  }

  const gx = Math.floor((tx - State.mazeOffsetX) / cs);
  const gy = Math.floor((ty - State.mazeOffsetY) / cs);

  return !isWall(gx, gy);
}

/* ---------- Прижать к центру клетки по оси движения ---------- */
function snapAxis(pos, dir, cs) {
  const offset = State.mazeOffsetX;
  const offsetY = State.mazeOffsetY;
  if (dir === 'left' || dir === 'right') {
    const gy = Math.floor((pos - offsetY) / cs);
    return gy * cs + offsetY + cs / 2;
  } else {
    const gx = Math.floor((pos - offset) / cs);
    return gx * cs + offset + cs / 2;
  }
}

/* ---------- Обработка поедания точки ---------- */
function onDotEaten() {
  State.score += 2;
  State.emit('score', State.score);

  /* Проверка степени двойки */
  const nextDegree = State.degree * 2;
  if (State.score >= nextDegree) {
    State.set('degree', nextDegree);
    State.emit('degree-up', nextDegree);
    if (nextDegree >= 1024) {
      onZoneUp();
    }
  }
}

/* ---------- Переход на новую зону ---------- */
function onZoneUp() {
  State.emit('zone-up', State.zone + 1);
}

/* ---------- Отрисовка Pac-Man ---------- */
export function drawPlayer(ctx) {
  const p = State.player;
  if (!p.alive) return;

  const r = p.radius;
  const mouthAngle = (0.15 + Math.abs(Math.sin(p.mouth * Math.PI)) * 0.25) * Math.PI;

  /* Угол направления */
  let angle = 0;
  switch (p.dir) {
    case 'right': angle = 0; break;
    case 'down':  angle = Math.PI / 2; break;
    case 'left':  angle = Math.PI; break;
    case 'up':    angle = -Math.PI / 2; break;
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);

  /* Свечение */
  ctx.shadowColor = State.skin === 'neon' ? '#4A9EFF' : 'rgba(255, 216, 74, 0.55)';
  ctx.shadowBlur = 18;

  /* Тело Pac-Man */
  let fill = '#FFD84A';
  if (State.skin === 'neon') fill = '#4A9EFF';
  else if (State.skin === 'pixel') fill = '#FFB800';
  else if (State.skin === 'metal') fill = '#C0C0C0';
  else if (State.skin === 'glass') fill = 'rgba(255, 255, 255, 0.85)';

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, r, mouthAngle / 2, Math.PI * 2 - mouthAngle / 2);
  ctx.closePath();
  ctx.fill();

  /* Глаз */
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1a1d22';
  ctx.beginPath();
  ctx.arc(r * 0.15, -r * 0.4, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  /* Блик */
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.beginPath();
  ctx.arc(r * 0.12, -r * 0.45, r * 0.05, 0, Math.PI * 2);
  ctx.fill();

  /* PAC-MAN MODE — большое свечение */
  if (State.pacmanMode) {
    ctx.shadowColor = '#FFD84A';
    ctx.shadowBlur = 40;
    ctx.strokeStyle = 'rgba(255, 216, 74, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/* ---------- Жесты ---------- */
export function initGestures() {
  const canvas = document.getElementById('gameCanvas');
  if (!canvas) return;

  let startX = 0, startY = 0, startTime = 0;

  canvas.addEventListener('pointerdown', (e) => {
    if (State.screen !== 'playing') return;
    startX = e.clientX;
    startY = e.clientY;
    startTime = performance.now();
  }, { passive: true });

  canvas.addEventListener('pointerup', (e) => {
    if (State.screen !== 'playing') return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const dt = performance.now() - startTime;

    if (dt > 600) return;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) < 40) return;

    if (absX > absY) {
      setDirection(dx > 0 ? 'right' : 'left');
    } else {
      setDirection(dy > 0 ? 'down' : 'up');
    }

    Utils.vibrate(8);
  }, { passive: true });

  /* Клавиатура */
  document.addEventListener('keydown', (e) => {
    if (State.screen !== 'playing') return;
    switch (e.key) {
      case 'ArrowLeft':  case 'a': case 'A': setDirection('left'); break;
      case 'ArrowRight': case 'd': case 'D': setDirection('right'); break;
      case 'ArrowUp':    case 'w': case 'W': setDirection('up'); break;
      case 'ArrowDown':  case 's': case 'S': setDirection('down'); break;
      default: return;
    }
    e.preventDefault();
    Utils.vibrate(8);
  });
}

export default {
  initPlayer,
  setDirection,
  updatePlayer,
  drawPlayer,
  initGestures
};
