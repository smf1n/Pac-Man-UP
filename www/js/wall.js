/* ============================================================
   Pac-Man: UP · Wall
   Стена-глюк: преследует игрока, ускоряется, пускает глюк-призраков,
   предупреждает о близости. Умная: предсказывает маршрут.
   ============================================================ */

import { State, Utils } from './core.js';
import { isWall } from './maze.js';

/* ---------- Инициализация стены ---------- */
export function initWall() {
  State.wall.x = -State.mazeWidth * State.cellSize * 0.5;
  State.wall.speed = 1.6;
  State.wall.active = true;
  State.wall.warning = false;

  /* Сброс таймеров глюк-призраков */
  State._wallGhostTimer = 0;
  State._wallRampTimer = 0;
  State._wallWarnTimer = 0;
}

/* ---------- Обновление стены ---------- */
export function updateWall(dt) {
  const wall = State.wall;
  if (!wall.active) return;

  const cs = State.cellSize;
  const p = State.player;

  /* Скорость растёт со временем */
  State._wallRampTimer = (State._wallRampTimer || 0) + dt;
  if (State._wallRampTimer > 5000) {
    State._wallRampTimer = 0;
    wall.speed = Math.min(wall.speed + 0.2, 4.5);
  }

  /* Ускорение, если близко */
  const dist = p.x - wall.x;
  const dangerDist = cs * 6;
  if (dist < dangerDist) {
    wall.warning = true;
    wall.speed = Math.min(wall.speed + 0.02 * (dt / 16.67), 5.5);
  } else {
    wall.warning = false;
    wall.speed = Math.max(wall.speed - 0.01 * (dt / 16.67), 1.4);
  }

  /* Движение вправо (за игроком) */
  wall.x += wall.speed * (dt / 16.67);

  /* Глюк-призраки: каждые 4 секунды пускает мини-стену */
  State._wallGhostTimer = (State._wallGhostTimer || 0) + dt;
  if (State._wallGhostTimer > 4000) {
    State._wallGhostTimer = 0;
    spawnWallGhost();
  }

  /* Предупреждение — если очень близко */
  if (dist < cs * 3) {
    State._wallWarnTimer = (State._wallWarnTimer || 0) + dt;
    if (State._wallWarnTimer > 300) {
      State._wallWarnTimer = 0;
      Utils.vibrate(30);
    }
  }
}

/* ---------- Проверка столкновения стены с игроком ---------- */
export function checkWallCollision() {
  const wall = State.wall;
  const p = State.player;
  if (!wall.active || !p.alive) return false;

  /* Стена — вертикальная линия, «съедает» всё, что левее */
  if (p.x - p.radius < wall.x) {
    p.alive = false;
    State.emit('wall-caught');
    return true;
  }
  return false;
}

/* ---------- Глюк-призрак ---------- */
function spawnWallGhost() {
  const cs = State.cellSize;
  const wall = State.wall;

  /* Ищем проход в колонке около стены */
  const gx = Math.floor((wall.x - State.mazeOffsetX) / cs);
  if (gx < 0 || gx >= State.mazeWidth) return;

  let gy = -1;
  for (let y = 1; y < State.mazeHeight - 1; y++) {
    if (!isWall(gx, y)) { gy = y; break; }
  }
  if (gy < 0) return;

  const ghost = {
    id: 'wall-ghost-' + Date.now(),
    x: gx * cs + cs / 2 + State.mazeOffsetX,
    y: gy * cs + cs / 2 + State.mazeOffsetY,
    radius: Math.max(8, cs * 0.35),
    speed: 2.5,
    dir: 'right',
    alive: true,
    isWallGhost: true
  };

  if (!State._wallGhosts) State._wallGhosts = [];
  State._wallGhosts.push(ghost);
}

/* ---------- Обновление глюк-призраков ---------- */
export function updateWallGhosts(dt) {
  if (!State._wallGhosts) return;

  const cs = State.cellSize;
  const p = State.player;

  for (let i = State._wallGhosts.length - 1; i >= 0; i--) {
    const g = State._wallGhosts[i];

    /* Летят в сторону игрока */
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 4) {
      /* Догнал — исчезает */
      State._wallGhosts.splice(i, 1);
      continue;
    }

    const speed = g.speed * (dt / 16.67);
    g.x += (dx / dist) * speed;
    g.y += (dy / dist) * speed;

    /* Столкновение с игроком */
    if (dist < (p.radius + g.radius) * 0.7) {
      if (State.activePowerup === 'shield') {
        State._wallGhosts.splice(i, 1);
        Utils.toast('Щит уничтожил глюк-призрака');
        Utils.vibrate(30);
        continue;
      }
      if (State.pacmanMode) {
        State._wallGhosts.splice(i, 1);
        State.score += 100;
        State.emit('score', State.score);
        Utils.toast('+100');
        continue;
      }
      p.alive = false;
      State.emit('wall-ghost-caught');
      State._wallGhosts.splice(i, 1);
    }
  }
}

/* ---------- Отрисовка стены ---------- */
export function drawWall(ctx) {
  const wall = State.wall;
  if (!wall.active) return;

  const cs = State.cellSize;
  const x = wall.x;
  const yTop = State.mazeOffsetY;
  const yBottom = State.mazeOffsetY + State.mazeHeight * cs;

  /* Основная стена — градиент */
  const grad = ctx.createLinearGradient(x - 60, 0, x + 20, 0);
  grad.addColorStop(0, 'rgba(255, 69, 58, 0)');
  grad.addColorStop(0.5, 'rgba(255, 69, 58, 0.45)');
  grad.addColorStop(1, 'rgba(255, 69, 58, 0.95)');

  ctx.save();
  ctx.shadowColor = 'rgba(255, 69, 58, 0.75)';
  ctx.shadowBlur = 30;

  ctx.fillStyle = grad;
  ctx.fillRect(x - 60, yTop, 80, yBottom - yTop);

  /* Яркая линия на переднем крае */
  ctx.strokeStyle = 'rgba(255, 200, 200, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, yTop);
  ctx.lineTo(x, yBottom);
  ctx.stroke();

  /* Глитч-полосы */
  ctx.shadowBlur = 0;
  for (let i = 0; i < 8; i++) {
    const gy = yTop + (Math.random() * (yBottom - yTop));
    const gh = 2 + Math.random() * 4;
    ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.3 + Math.random() * 0.4) + ')';
    ctx.fillRect(x - 20 - Math.random() * 30, gy, 60 + Math.random() * 40, gh);
  }

  /* Частицы-глюки */
  for (let i = 0; i < 3; i++) {
    const gy = yTop + Math.random() * (yBottom - yTop);
    ctx.fillStyle = 'rgba(255, 100, 100, 0.85)';
    ctx.fillRect(x + 10 + Math.random() * 20, gy, 2, 2);
  }

  ctx.restore();
}

/* ---------- Отрисовка глюк-призраков ---------- */
export function drawWallGhosts(ctx) {
  if (!State._wallGhosts) return;

  for (const g of State._wallGhosts) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.shadowColor = 'rgba(255, 69, 58, 0.9)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#FF453A';
    ctx.beginPath();
    ctx.arc(0, 0, g.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-g.radius * 0.3, -g.radius * 0.15, g.radius * 0.22, 0, Math.PI * 2);
    ctx.arc( g.radius * 0.3, -g.radius * 0.15, g.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1d22';
    ctx.beginPath();
    ctx.arc(-g.radius * 0.3, -g.radius * 0.15, g.radius * 0.10, 0, Math.PI * 2);
    ctx.arc( g.radius * 0.3, -g.radius * 0.15, g.radius * 0.10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/* ---------- Публичный API ---------- */
export default {
  initWall,
  updateWall,
  checkWallCollision,
  updateWallGhosts,
  drawWall,
  drawWallGhosts
};
