/* ============================================================
   Pac-Man: UP · Engine
   Игровой цикл: обновление всех систем, отрисовка, пауза,
   старт / стоп / рестарт.
   ============================================================ */

import { State, Utils, onFrame, startRAF } from './core.js';
import { generateMaze, computeMazeLayout, countDots, expandMaze } from './maze.js';
import { initPlayer, updatePlayer, drawPlayer } from './player.js';
import { initGhosts, updateGhosts, checkGhostCollisions, drawGhosts } from './ghosts.js';
import { initWall, updateWall, checkWallCollision, updateWallGhosts, drawWall, drawWallGhosts } from './wall.js';
import { initPowerups, updatePowerups, processPowerupEffects, drawPowerups, resetPowerups } from './powerups.js';
import { resetScore, updateHud, finalizeRun } from './score.js';

/* ---------- Canvas ---------- */
let canvas = null;
let ctx = null;
let frameOff = null;
let running = false;

/* ---------- Инициализация ---------- */
export function initEngine() {
  canvas = document.getElementById('gameCanvas');
  if (!canvas) return;

  ctx = canvas.getContext('2d', { alpha: false });
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  /* Подписка на кадры */
  frameOff = onFrame(loop);
  startRAF();
}

function resizeCanvas() {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';

  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  /* Пересчёт layout, если игра идёт */
  if (State.maze && State.maze.length > 0) {
    computeMazeLayout();
  }
}

/* ---------- Старт игры ---------- */
export function startGame(mode = 'classic') {
  State.set('mode', mode);
  State.set('screen', 'playing');
  State.set('zone', 0);
  State.mazeWidth = 15;
  State.mazeHeight = 25;

  /* Генерация лабиринта */
  const mazeInfo = generateMaze();
  computeMazeLayout();

  /* Игрок */
  initPlayer(mazeInfo.startX, mazeInfo.startY);

  /* Призраки */
  initGhosts(mazeInfo);

  /* Стена */
  initWall();

  /* Пауэрапы */
  resetPowerups();

  /* Счёт */
  resetScore();
  updateHud();

  State._dotsLeft = countDots();
  State.gameTime = 0;
  State.lastTime = performance.now();

  running = true;
  Utils.toast('Игра началась');
}

/* ---------- Пауза ---------- */
export function pauseGame() {
  if (State.screen !== 'playing') return;
  State.set('screen', 'paused');
  running = false;
}

export function resumeGame() {
  if (State.screen !== 'paused') return;
  State.set('screen', 'playing');
  State.lastTime = performance.now();
  running = true;
}

/* ---------- Завершение ---------- */
export function endGame(reason = 'caught') {
  if (State.screen === 'gameover') return;
  running = false;
  State.set('screen', 'gameover');
  State._endReason = reason;
  finalizeRun();
  State.emit('game-over', reason);
}

/* ---------- Рестарт ---------- */
export function restartGame() {
  startGame(State.mode);
}

/* ---------- Возврат в меню ---------- */
export function exitToMenu() {
  running = false;
  State.set('screen', 'menu');
  State.emit('exit-menu');
}

/* ---------- Основной цикл ---------- */
function loop(now, delta) {
  if (!ctx || !canvas) return;

  const dt = Math.min(delta, 50); /* защита от больших скачков */

  /* Отрисовка фона */
  drawBackground();

  if (State.screen === 'playing' && running) {
    State.gameTime += dt;

    /* Обновление систем */
    updatePlayer(dt);
    updateGhosts(dt);
    updateWall(dt);
    updateWallGhosts(dt);
    updatePowerups(dt);
    processPowerupEffects(dt);

    /* Коллизии */
    checkGhostCollisions();
    checkWallCollision();

    /* Проверка на переход в новую зону */
    State._dotsLeft = countDots();
    if (State._dotsLeft === 0) {
      onLevelComplete();
    }

    /* HUD */
    updateHud();
  }

  /* Отрисовка лабиринта */
  drawMaze();

  /* Отрисовка пауэрапов */
  drawPowerups(ctx);

  /* Отрисовка призраков */
  drawGhosts(ctx);
  drawWallGhosts(ctx);

  /* Отрисовка игрока */
  drawPlayer(ctx);

  /* Отрисовка стены */
  drawWall(ctx);

  /* PAC-MAN MODE — вспышка */
  if (State.pacmanMode) {
    drawPacmanModeOverlay();
  }

  /* Оверлей паузы */
  if (State.screen === 'paused') {
    drawPauseOverlay();
  }

  /* Оверлей game over */
  if (State.screen === 'gameover') {
    drawGameOverOverlay();
  }
}

/* ---------- Фон ---------- */
function drawBackground() {
  const w = window.innerWidth;
  const h = window.innerHeight;

  /* Тёмный градиент */
  const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h));
  if (State.mazeSkin === 'neon') {
    grad.addColorStop(0, '#1a0a2e');
    grad.addColorStop(1, '#0a0510');
  } else if (State.mazeSkin === 'retro') {
    grad.addColorStop(0, '#000000');
    grad.addColorStop(1, '#000000');
  } else {
    grad.addColorStop(0, '#0a0c10');
    grad.addColorStop(1, '#000000');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

/* ---------- Лабиринт ---------- */
function drawMaze() {
  if (!State.maze) return;
  const cs = State.cellSize;
  const ox = State.mazeOffsetX;
  const oy = State.mazeOffsetY;

  for (let y = 0; y < State.mazeHeight; y++) {
    for (let x = 0; x < State.mazeWidth; x++) {
      const cell = State.maze[y][x];
      const px = x * cs + ox;
      const py = y * cs + oy;

      if (cell === 0) {
        /* Стена */
        ctx.fillStyle = State.mazeSkin === 'neon' ? '#4A1FFF' : '#1E6BFF';
        ctx.shadowColor = State.mazeSkin === 'neon' ? 'rgba(138,79,255,0.55)' : 'rgba(30,107,255,0.55)';
        ctx.shadowBlur = 4;
        ctx.fillRect(px + 1, py + 1, cs - 2, cs - 2);
        ctx.shadowBlur = 0;
      } else if (cell === 2) {
        /* Точка */
        ctx.fillStyle = '#FFD84A';
        ctx.shadowColor = 'rgba(255,216,74,0.55)';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(px + cs / 2, py + cs / 2, Math.max(2, cs * 0.10), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
  }
}

/* ---------- PAC-MAN MODE ---------- */
function drawPacmanModeOverlay() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pulse = 0.08 + Math.sin(performance.now() * 0.008) * 0.04;
  ctx.fillStyle = `rgba(255, 216, 74, ${pulse})`;
  ctx.fillRect(0, 0, w, h);
}

/* ---------- Оверлей паузы ---------- */
function drawPauseOverlay() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(0, 0, w, h);
}

/* ---------- Оверлей game over ---------- */
function drawGameOverOverlay() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.fillRect(0, 0, w, h);
}

/* ---------- Уровень пройден ---------- */
function onLevelComplete() {
  const next = State.zone + 1;
  State.set('zone', next);

  Utils.toast('Зона ' + next + '!');

  /* Расширяем лабиринт */
  const expanded = expandMaze();
  if (expanded) {
    computeMazeLayout();
    const mazeInfo = {
      startX: Math.floor(State.mazeWidth / 2),
      startY: Math.floor(State.mazeHeight / 2)
    };
    initPlayer(mazeInfo.startX, mazeInfo.startY);
    initGhosts(mazeInfo);
    resetPowerups();
    State._dotsLeft = countDots();
  }
}

/* ---------- Экспорт ---------- */
export default {
  initEngine,
  startGame,
  pauseGame,
  resumeGame,
  endGame,
  restartGame,
  exitToMenu
};
