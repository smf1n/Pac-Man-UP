/* ============================================================
   Pac-Man: UP · Ghosts
   8 призраков: Blinky, Pinky, Inky, Clyde + Glitch, Echo,
   Void, Mirror. У каждого — свой ИИ преследования.
   ============================================================ */

import { State, Utils } from './core.js';
import { isWall } from './maze.js';

/* ---------- Типы призраков ---------- */
const GHOST_TYPES = [
  { id: 'blinky', name: 'Blinky', color: '#FF3B30', glow: 'rgba(255,59,48,0.55)', ai: 'chase'     },
  { id: 'pinky',  name: 'Pinky',  color: '#FFB8FF', glow: 'rgba(255,184,255,0.55)', ai: 'ambush'    },
  { id: 'inky',   name: 'Inky',   color: '#00E5FF', glow: 'rgba(0,229,255,0.55)',   ai: 'teleport'  },
  { id: 'clyde',  name: 'Clyde',  color: '#FFB852', glow: 'rgba(255,184,82,0.55)',  ai: 'wander'    },
  { id: 'glitch', name: 'Glitch', color: '#8A4FFF', glow: 'rgba(138,79,255,0.55)',  ai: 'glitch'    },
  { id: 'echo',   name: 'Echo',   color: '#4A9EFF', glow: 'rgba(74,158,255,0.55)',  ai: 'echo'      },
  { id: 'void',   name: 'Void',   color: '#4A3A6A', glow: 'rgba(74,58,106,0.55)',   ai: 'void'      },
  { id: 'mirror', name: 'Mirror', color: '#4ECDC4', glow: 'rgba(78,205,196,0.55)',  ai: 'mirror'    }
];

/* ---------- Инициализация призраков ---------- */
export function initGhosts(mazeInfo) {
  const ghosts = [];
  const cs = State.cellSize;
  const offsetX = State.mazeOffsetX;
  const offsetY = State.mazeOffsetY;

  /* Стартовая позиция для призраков — в центре лабиринта */
  const startX = mazeInfo.startX;
  const startY = mazeInfo.startY;

  /* Сколько призраков на старте — 4 классических */
  const initialCount = 4;

  for (let i = 0; i < initialCount; i++) {
    const t = GHOST_TYPES[i];
    ghosts.push(createGhost(t, startX, startY, i, cs, offsetX, offsetY));
  }

  State.ghosts = ghosts;
}

/* ---------- Создать одного призрака ---------- */
function createGhost(type, startX, startY, idx, cs, offsetX, offsetY) {
  /* Расставляем вокруг центра */
  const offset = [
    { dx: -1, dy: -1 },
    { dx:  1, dy: -1 },
    { dx: -1, dy:  1 },
    { dx:  1, dy:  1 }
  ][idx % 4];

  return {
    type: type.id,
    name: type.name,
    color: type.color,
    glow: type.glow,
    ai: type.ai,
    x: (startX + offset.dx) * cs + cs / 2 + offsetX,
    y: (startY + offset.dy) * cs + cs / 2 + offsetY,
    dir: 'up',
    speed: State.ghostSpeed,
    radius: Math.max(10, cs * 0.40),
    alive: true,
    scared: false,
    mode: 'scatter',   // 'scatter' | 'chase' | 'frightened'
    teleportCooldown: 0,
    voidHidden: false,
    voidTimer: 0,
    echoHistory: [],
    lastEatTime: 0
  };
}

/* ---------- Обновление всех призраков ---------- */
export function updateGhosts(dt) {
  const now = performance.now();

  for (let i = 0; i < State.ghosts.length; i++) {
    const g = State.ghosts[i];
    if (!g.alive) continue;

    /* Специальные таймеры */
    if (g.ai === 'void') {
      g.voidTimer -= dt;
      if (g.voidTimer <= 0) {
        g.voidHidden = !g.voidHidden;
        g.voidTimer = g.voidHidden ? 1500 : 2500;
        if (!g.voidHidden) {
          /* Появляется рядом с игроком */
          const p = State.player;
          const cs = State.cellSize;
          const offsets = [
            { dx: 0, dy: -1 }, { dx: 1, dy: 0 },
            { dx: 0, dy: 1 },  { dx: -1, dy: 0 }
          ];
          for (const o of offsets) {
            const tx = p.x + o.dx * cs;
            const ty = p.y + o.dy * cs;
            const gx = Math.floor((tx - State.mazeOffsetX) / cs);
            const gy = Math.floor((ty - State.mazeOffsetY) / cs);
            if (!isWall(gx, gy)) {
              g.x = tx;
              g.y = ty;
              break;
            }
          }
        }
      }
    }

    if (g.ai === 'echo') {
      /* Запоминаем историю игрока */
      g.echoHistory.push({ x: State.player.x, y: State.player.y });
      if (g.echoHistory.length > 60) g.echoHistory.shift();
    }

    if (g.ai === 'glitch') {
      g.teleportCooldown -= dt;
      if (g.teleportCooldown <= 0) {
        g.teleportCooldown = 5000;
        teleportGhost(g);
      }
    }

    if (g.voidHidden) continue;

    /* Движение */
    if (g.scared) {
      moveAway(g, dt);
    } else {
      switch (g.ai) {
        case 'chase':    moveTowards(g, dt); break;
        case 'ambush':   moveAmbush(g, dt); break;
        case 'teleport': moveTowards(g, dt); break;
        case 'wander':   moveWander(g, dt); break;
        case 'glitch':   moveWander(g, dt); break;
        case 'echo':     moveEcho(g, dt); break;
        case 'void':     moveTowards(g, dt); break;
        case 'mirror':   moveMirror(g, dt); break;
        default:         moveTowards(g, dt); break;
      }
    }
  }
}

/* ---------- Проверка столкновения с игроком ---------- */
export function checkGhostCollisions() {
  const p = State.player;
  if (!p.alive) return;

  for (let i = 0; i < State.ghosts.length; i++) {
    const g = State.ghosts[i];
    if (!g.alive || g.voidHidden) continue;

    const d = Utils.distance(p.x, p.y, g.x, g.y);
    if (d < (p.radius + g.radius) * 0.8) {
      if (State.pacmanMode || g.scared || State.activePowerup === 'shield') {
        /* Призрак съеден */
        eatGhost(g);
      } else {
        /* Игрок пойман */
        onPlayerCaught();
      }
    }
  }
}

/* ---------- Съесть призрака ---------- */
function eatGhost(g) {
  g.alive = false;
  State.score += 200 * State.combo;
  State.emit('score', State.score);

  State.comboCount++;
  State.combo = Math.pow(2, Math.min(4, Math.floor(State.comboCount / 2)));
  State.emit('combo', State.combo);

  if (State.comboCount >= 16) {
    State.pacmanMode = true;
    State.pacmanModeTime = 5000;
    State.emit('pacman-mode', true);
  }

  Utils.toast('+' + (200 * State.combo));
  Utils.vibrate(30);

  /* Респавн через 3 секунды */
  setTimeout(() => {
    if (State.screen !== 'playing') return;
    respawnGhost(g);
  }, 3000);
}

/* ---------- Респавн ---------- */
function respawnGhost(g) {
  const cs = State.cellSize;
  const cx = Math.floor(State.mazeWidth / 2);
  const cy = Math.floor(State.mazeHeight / 2);
  g.x = cx * cs + cs / 2 + State.mazeOffsetX;
  g.y = cy * cs + cs / 2 + State.mazeOffsetY;
  g.alive = true;
  g.scared = false;
  g.voidHidden = false;
}

/* ---------- Игрок пойман ---------- */
function onPlayerCaught() {
  if (State.activePowerup === 'shield') {
    State.activePowerup = null;
    State.emit('powerup', null);
    Utils.toast('Щит поглотил удар');
    Utils.vibrate(40);
    return;
  }
  State.player.alive = false;
  State.emit('player-caught');
}

/* ============================================================
   ИИ ДВИЖЕНИЯ
   ============================================================ */

function canMoveGhost(g, dx, dy) {
  const cs = State.cellSize;
  const nx = g.x + dx;
  const ny = g.y + dy;
  const gx = Math.floor((nx - State.mazeOffsetX) / cs);
  const gy = Math.floor((ny - State.mazeOffsetY) / cs);
  return !isWall(gx, gy);
}

function moveTowards(g, dt) {
  const p = State.player;
  const dx = p.x - g.x;
  const dy = p.y - g.y;
  const speed = g.speed * (dt / 16.67);

  const candidates = [];
  if (Math.abs(dx) > 4) candidates.push({ dir: dx > 0 ? 'right' : 'left', weight: Math.abs(dx) });
  if (Math.abs(dy) > 4) candidates.push({ dir: dy > 0 ? 'down' : 'up', weight: Math.abs(dy) });

  candidates.sort((a, b) => b.weight - a.weight);

  for (const c of candidates) {
    const d = directionVector(c.dir);
    if (canMoveGhost(g, d.x * speed, d.y * speed)) {
      g.x += d.x * speed;
      g.y += d.y * speed;
      g.dir = c.dir;
      return;
    }
  }

  /* Не смогли — случайное направление */
  const dirs = ['left', 'right', 'up', 'down'].sort(() => Math.random() - 0.5);
  for (const dir of dirs) {
    const d = directionVector(dir);
    if (canMoveGhost(g, d.x * speed, d.y * speed)) {
      g.x += d.x * speed;
      g.y += d.y * speed;
      g.dir = dir;
      return;
    }
  }
}

function moveAway(g, dt) {
  const p = State.player;
  const dx = g.x - p.x;
  const dy = g.y - p.y;
  const speed = g.speed * (dt / 16.67);

  const candidates = [];
  if (Math.abs(dx) > 4) candidates.push({ dir: dx > 0 ? 'right' : 'left', weight: Math.abs(dx) });
  if (Math.abs(dy) > 4) candidates.push({ dir: dy > 0 ? 'down' : 'up', weight: Math.abs(dy) });

  candidates.sort((a, b) => b.weight - a.weight);

  for (const c of candidates) {
    const d = directionVector(c.dir);
    if (canMoveGhost(g, d.x * speed, d.y * speed)) {
      g.x += d.x * speed;
      g.y += d.y * speed;
      g.dir = c.dir;
      return;
    }
  }
}

function moveAmbush(g, dt) {
  /* Pinky — режет путь перед игроком */
  const p = State.player;
  const lookahead = 3 * State.cellSize;
  let tx = p.x;
  let ty = p.y;

  switch (p.dir) {
    case 'left':  tx -= lookahead; break;
    case 'right': tx += lookahead; break;
    case 'up':    ty -= lookahead; break;
    case 'down':  ty += lookahead; break;
  }

  const dx = tx - g.x;
  const dy = ty - g.y;
  const speed = g.speed * (dt / 16.67);

  const candidates = [];
  if (Math.abs(dx) > 4) candidates.push({ dir: dx > 0 ? 'right' : 'left', weight: Math.abs(dx) });
  if (Math.abs(dy) > 4) candidates.push({ dir: dy > 0 ? 'down' : 'up', weight: Math.abs(dy) });
  candidates.sort((a, b) => b.weight - a.weight);

  for (const c of candidates) {
    const d = directionVector(c.dir);
    if (canMoveGhost(g, d.x * speed, d.y * speed)) {
      g.x += d.x * speed;
      g.y += d.y * speed;
      g.dir = c.dir;
      return;
    }
  }
  moveWander(g, dt);
}

function moveWander(g, dt) {
  const speed = g.speed * (dt / 16.67);
  const d = directionVector(g.dir);
  if (canMoveGhost(g, d.x * speed, d.y * speed)) {
    g.x += d.x * speed;
    g.y += d.y * speed;
    return;
  }

  /* Смена направления */
  const dirs = ['left', 'right', 'up', 'down'].sort(() => Math.random() - 0.5);
  for (const dir of dirs) {
    const dv = directionVector(dir);
    if (canMoveGhost(g, dv.x * speed, dv.y * speed)) {
      g.x += dv.x * speed;
      g.y += dv.y * speed;
      g.dir = dir;
      return;
    }
  }
}

function moveEcho(g, dt) {
  /* Echo повторяет движения игрока с задержкой */
  const speed = g.speed * (dt / 16.67);
  if (g.echoHistory.length > 20) {
    const target = g.echoHistory[g.echoHistory.length - 20];
    const dx = target.x - g.x;
    const dy = target.y - g.y;

    if (Math.abs(dx) > Math.abs(dy)) {
      const dir = dx > 0 ? 'right' : 'left';
      const d = directionVector(dir);
      if (canMoveGhost(g, d.x * speed, d.y * speed)) {
        g.x += d.x * speed;
        g.y += d.y * speed;
        g.dir = dir;
        return;
      }
    } else {
      const dir = dy > 0 ? 'down' : 'up';
      const d = directionVector(dir);
      if (canMoveGhost(g, d.x * speed, d.y * speed)) {
        g.x += d.x * speed;
        g.y += d.y * speed;
        g.dir = dir;
        return;
      }
    }
  }
  moveWander(g, dt);
}

function moveMirror(g, dt) {
  /* Mirror движется зеркально игроку */
  const p = State.player;
  const cs = State.cellSize;
  const mirrorX = State.mazeOffsetX + (State.mazeWidth * cs) - (p.x - State.mazeOffsetX);
  const dx = mirrorX - g.x;
  const dy = p.y - g.y;
  const speed = g.speed * (dt / 16.67);

  if (Math.abs(dx) > Math.abs(dy)) {
    const dir = dx > 0 ? 'right' : 'left';
    const d = directionVector(dir);
    if (canMoveGhost(g, d.x * speed, d.y * speed)) {
      g.x += d.x * speed;
      g.y += d.y * speed;
      g.dir = dir;
      return;
    }
  } else {
    const dir = dy > 0 ? 'down' : 'up';
    const d = directionVector(dir);
    if (canMoveGhost(g, d.x * speed, d.y * speed)) {
      g.x += d.x * speed;
      g.y += d.y * speed;
      g.dir = dir;
      return;
    }
  }
  moveTowards(g, dt);
}

function teleportGhost(g) {
  const cs = State.cellSize;
  const tries = 20;
  for (let i = 0; i < tries; i++) {
    const tx = Utils.randomInt(1, State.mazeWidth - 2);
    const ty = Utils.randomInt(1, State.mazeHeight - 2);
    if (!isWall(tx, ty)) {
      g.x = tx * cs + cs / 2 + State.mazeOffsetX;
      g.y = ty * cs + cs / 2 + State.mazeOffsetY;
      return;
    }
  }
}

function directionVector(dir) {
  switch (dir) {
    case 'left':  return { x: -1, y: 0 };
    case 'right': return { x: 1, y: 0 };
    case 'up':    return { x: 0, y: -1 };
    case 'down':  return { x: 0, y: 1 };
    default:      return { x: 0, y: 0 };
  }
}

/* ---------- Отрисовка призраков ---------- */
export function drawGhosts(ctx) {
  for (const g of State.ghosts) {
    if (!g.alive || g.voidHidden) continue;

    const r = g.radius;
    const x = g.x;
    const y = g.y;

    ctx.save();
    ctx.translate(x, y);

    /* Свечение */
    ctx.shadowColor = g.glow;
    ctx.shadowBlur = 18;

    /* Тело призрака: полукруг сверху + зубцы снизу */
    ctx.fillStyle = g.scared ? '#4A9EFF' : g.color;

    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, 0, false);
    ctx.lineTo(r, r * 0.9);

    /* Зубцы снизу */
    const waves = 3;
    const waveW = (r * 2) / waves;
    for (let i = 0; i < waves; i++) {
      const wx = r - i * waveW;
      ctx.lineTo(wx - waveW / 2, r * 0.7);
      ctx.lineTo(wx - waveW, r * 0.9);
    }

    ctx.closePath();
    ctx.fill();

    /* Глаза */
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.15, r * 0.28, 0, Math.PI * 2);
    ctx.arc( r * 0.35, -r * 0.15, r * 0.28, 0, Math.PI * 2);
    ctx.fill();

    /* Зрачки */
    ctx.fillStyle = '#1a1d22';
    ctx.beginPath();
    ctx.arc(-r * 0.35 + r * 0.08, -r * 0.15, r * 0.13, 0, Math.PI * 2);
    ctx.arc( r * 0.35 + r * 0.08, -r * 0.15, r * 0.13, 0, Math.PI * 2);
    ctx.fill();

    /* Scared — синие глаза-кружочки */
    if (g.scared) {
      ctx.fillStyle = '#FFD84A';
      ctx.beginPath();
      ctx.arc(-r * 0.35, -r * 0.15, r * 0.10, 0, Math.PI * 2);
      ctx.arc( r * 0.35, -r * 0.15, r * 0.10, 0, Math.PI * 2);
      ctx.fill();
    }

    /* Glitch — глитч-эффект */
    if (g.ai === 'glitch') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.3);
      ctx.lineTo(r, r * 0.3);
      ctx.stroke();
    }

    /* Void — полупрозрачный */
    if (g.ai === 'void') {
      ctx.globalAlpha = 0.7;
    }

    ctx.restore();
  }
}

export default {
  initGhosts,
  updateGhosts,
  checkGhostCollisions,
  drawGhosts,
  GHOST_TYPES
};
