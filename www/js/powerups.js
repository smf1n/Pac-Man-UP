/* ============================================================
   Pac-Man: UP · Powerups
   5 пауэрапов: лазер, торнадо, гравитация, щит, ×2.
   Каждый — со своей механикой и таймером действия.
   ============================================================ */

import { State, Utils } from './core.js';
import { isWall } from './maze.js';
import { nearestDot } from './maze.js';

/* ---------- Типы пауэрапов ---------- */
export const POWERUP_TYPES = [
  { id: 'laser',     name: 'Лазер',      icon: '⚡', color: '#FF453A', glow: 'rgba(255,69,58,0.55)',  duration: 8 },
  { id: 'tornado',   name: 'Торнадо',    icon: '🌪', color: '#4ECDC4', glow: 'rgba(78,205,196,0.55)', duration: 8 },
  { id: 'gravity',   name: 'Гравитация', icon: '🌀', color: '#8A4FFF', glow: 'rgba(138,79,255,0.55)', duration: 8 },
  { id: 'shield',    name: 'Щит',        icon: '🛡', color: '#34C759', glow: 'rgba(52,199,89,0.55)',  duration: 10 },
  { id: 'double',    name: '×2',         icon: '×2', color: '#FFD84A', glow: 'rgba(255,216,74,0.55)', duration: 10 }
];

/* ---------- Спавн пауэрапов на карте ---------- */
export function initPowerups() {
  State._powerupSpawns = [];
  State._powerupTimer = 0;

  /* Расставляем несколько пауэрапов на карте */
  spawnPowerupPacks();
}

function spawnPowerupPacks() {
  const count = 5;
  const types = POWERUP_TYPES;

  for (let i = 0; i < count; i++) {
    /* Ищем случайную проходную клетку подальше от центра */
    let tries = 50;
    let gx, gy;
    do {
      gx = Utils.randomInt(1, State.mazeWidth - 2);
      gy = Utils.randomInt(1, State.mazeHeight - 2);
      tries--;
    } while (tries > 0 && isWall(gx, gy));

    if (isWall(gx, gy)) continue;

    const type = types[i % types.length];
    State._powerupSpawns.push({
      x: gx * State.cellSize + State.cellSize / 2 + State.mazeOffsetX,
      y: gy * State.cellSize + State.cellSize / 2 + State.mazeOffsetY,
      type: type.id,
      active: true,
      pulse: Math.random() * Math.PI * 2
    });
  }
}

/* ---------- Обновление пауэрапов ---------- */
export function updatePowerups(dt) {
  /* Проверяем столкновение игрока с пауэрапами */
  const p = State.player;
  if (!State._powerupSpawns) return;

  for (let i = 0; i < State._powerupSpawns.length; i++) {
    const pu = State._powerupSpawns[i];
    if (!pu.active) continue;

    pu.pulse += dt * 0.005;

    const dist = Utils.distance(p.x, p.y, pu.x, pu.y);
    if (dist < p.radius + 18) {
      pu.active = false;
      activatePowerup(pu.type);
    }
  }

  /* Таймер активного пауэрапа */
  if (State.activePowerup) {
    State.powerupTime -= dt;
    if (State.powerupTime <= 0) {
      deactivatePowerup();
    }
  }

  /* PAC-MAN MODE — таймер */
  if (State.pacmanMode) {
    State.pacmanModeTime -= dt;
    if (State.pacmanModeTime <= 0) {
      State.pacmanMode = false;
      State.emit('pacman-mode', false);
    }
  }
}

/* ---------- Активация пауэрапа ---------- */
export function activatePowerup(id) {
  const type = POWERUP_TYPES.find(t => t.id === id);
  if (!type) return;

  /* Деактивируем старый */
  if (State.activePowerup && State.activePowerup !== id) {
    deactivatePowerup();
  }

  State.activePowerup = id;
  State.powerupTime = type.duration * 1000;

  Utils.toast('Пауэрап: ' + type.name);
  Utils.vibrate(20);

  /* Специфика */
  if (id === 'shield') {
    /* Щит просто есть */
  } else if (id === 'double') {
    /* Удваивает очки — обрабатывается в score */
  } else if (id === 'laser') {
    /* Лазер — при движении убивает призраков в линии */
  } else if (id === 'tornado') {
    /* Торнадо — притягивает призраков */
  } else if (id === 'gravity') {
    /* Гравитация — собирает точки */
  }

  State.emit('powerup', id);
}

/* ---------- Деактивация ---------- */
export function deactivatePowerup() {
  const id = State.activePowerup;
  State.activePowerup = null;
  State.powerupTime = 0;
  State.emit('powerup', null);

  if (id) {
    Utils.toast('Пауэрап закончился');
  }
}

/* ---------- Обработка активного пауэрапа ---------- */
export function processPowerupEffects(dt) {
  if (!State.activePowerup) return;

  const p = State.player;
  const id = State.activePowerup;

  if (id === 'laser') {
    processLaser();
  } else if (id === 'tornado') {
    processTornado(dt);
  } else if (id === 'gravity') {
    processGravity(dt);
  }
}

/* ---------- Лазер ---------- */
function processLaser() {
  const p = State.player;

  /* Уничтожаем призраков в линии по направлению движения */
  for (const g of State.ghosts) {
    if (!g.alive || g.voidHidden) continue;
    const sameRow = Math.abs(g.y - p.y) < State.cellSize * 0.7;
    const sameCol = Math.abs(g.x - p.x) < State.cellSize * 0.7;

    if (sameRow || sameCol) {
      g.alive = false;
      State.score += 200;
      State.emit('score', State.score);
      Utils.toast('Лазер! +200');
      Utils.vibrate(20);
    }
  }
}

/* ---------- Торнадо ---------- */
function processTornado(dt) {
  const p = State.player;
  const radius = State.cellSize * 8;

  for (const g of State.ghosts) {
    if (!g.alive || g.voidHidden) continue;
    const dist = Utils.distance(p.x, p.y, g.x, g.y);
    if (dist < radius) {
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const norm = Math.sqrt(dx * dx + dy * dy) || 1;
      const pull = 2.5 * (dt / 16.67);
      g.x += (dx / norm) * pull;
      g.y += (dy / norm) * pull;
    }
  }
}

/* ---------- Гравитация ---------- */
function processGravity(dt) {
  const p = State.player;
  const nearest = nearestDot(p.x, p.y);
  if (!nearest) return;

  const dx = nearest.x - p.x;
  const dy = nearest.y - p.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < State.cellSize * 6) {
    /* Точка сама «прилетает» к игроку */
    p.x += (dx / dist) * 0.8 * (dt / 16.67);
    p.y += (dy / dist) * 0.8 * (dt / 16.67);
  }
}

/* ---------- Множитель очков ---------- */
export function getScoreMultiplier() {
  if (State.activePowerup === 'double') return 2;
  return 1;
}

/* ---------- Отрисовка пауэрапов ---------- */
export function drawPowerups(ctx) {
  if (!State._powerupSpawns) return;

  for (const pu of State._powerupSpawns) {
    if (!pu.active) continue;

    const type = POWERUP_TYPES.find(t => t.id === pu.type);
    if (!type) continue;

    const pulse = 1 + Math.sin(pu.pulse) * 0.15;
    const r = 16 * pulse;

    ctx.save();
    ctx.translate(pu.x, pu.y);
    ctx.shadowColor = type.glow;
    ctx.shadowBlur = 24;

    /* Фон */
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
    ctx.fill();

    /* Кольцо */
    ctx.strokeStyle = type.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    /* Иконка */
    ctx.shadowBlur = 0;
    ctx.fillStyle = type.color;
    ctx.font = 'bold ' + Math.round(r * 1.3) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(type.icon, 0, 2);

    ctx.restore();
  }
}

/* ---------- Сброс на новую зону ---------- */
export function resetPowerups() {
  State.activePowerup = null;
  State.powerupTime = 0;
  initPowerups();
}

export default {
  POWERUP_TYPES,
  initPowerups,
  updatePowerups,
  activatePowerup,
  deactivatePowerup,
  processPowerupEffects,
  getScoreMultiplier,
  drawPowerups,
  resetPowerups
};
