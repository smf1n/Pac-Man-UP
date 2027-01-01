/* ============================================================
   Pac-Man: UP · UI
   Меню, панели (кастомизация, пауза, game over),
   HUD-кнопки, тосты, привязка всех элементов.
   ============================================================ */

import { State, Utils } from './core.js';
import { startGame, pauseGame, resumeGame, restartGame, exitToMenu } from './engine.js';
import { updateMenuRecord } from './score.js';

/* ---------- Инициализация UI ---------- */
export function initUI() {
  bindMenu();
  bindPause();
  bindGameOver();
  bindCustomization();
  bindHud();
  bindStateListeners();

  /* Стартовое состояние */
  updateMenuRecord();
  showMenu();
}

/* ============================================================
   МЕНЮ
   ============================================================ */
function bindMenu() {
  const playBtn = document.getElementById('playBtn');
  if (playBtn) {
    playBtn.addEventListener('pointerup', () => {
      const mode = State.mode || 'classic';
      hideMenu();
      startGame(mode);
    });
  }

  document.querySelectorAll('.pm-mode-card').forEach(card => {
    card.addEventListener('pointerup', () => {
      const mode = card.dataset.mode;
      State.set('mode', mode);
      document.querySelectorAll('.pm-mode-card').forEach(c => c.classList.toggle('active', c === card));
      Utils.toast('Режим: ' + card.querySelector('.pm-mode-name').textContent);
      Utils.vibrate(10);
    });
  });

  const customizeBtn = document.getElementById('customizeBtn');
  if (customizeBtn) {
    customizeBtn.addEventListener('pointerup', () => openPanel('customizePanel'));
  }

  const dailyBtn = document.getElementById('dailyBtn');
  if (dailyBtn) {
    dailyBtn.addEventListener('pointerup', () => {
      State.set('mode', 'speedrun');
      Utils.toast('Ежедневный вызов');
      startGame('speedrun');
    });
  }
}

export function showMenu() {
  const menu = document.getElementById('mainMenu');
  if (menu) menu.classList.remove('hidden');
  State.set('screen', 'menu');
  updateMenuRecord();
}

export function hideMenu() {
  const menu = document.getElementById('mainMenu');
  if (menu) menu.classList.add('hidden');
}

/* ============================================================
   ПАУЗА
   ============================================================ */
function bindPause() {
  const pauseBtn = document.getElementById('pauseBtn');
  if (pauseBtn) {
    pauseBtn.addEventListener('pointerup', () => {
      if (State.screen === 'playing') {
        pauseGame();
        openPanel('pausePanel');
      }
    });
  }

  const resumeBtn = document.getElementById('resumeBtn');
  if (resumeBtn) {
    resumeBtn.addEventListener('pointerup', () => {
      closePanel('pausePanel');
      resumeGame();
    });
  }

  const restartBtn = document.getElementById('restartBtn');
  if (restartBtn) {
    restartBtn.addEventListener('pointerup', () => {
      closePanel('pausePanel');
      restartGame();
    });
  }

  const exitBtn = document.getElementById('exitBtn');
  if (exitBtn) {
    exitBtn.addEventListener('pointerup', () => {
      closePanel('pausePanel');
      exitToMenu();
      showMenu();
    });
  }
}

/* ============================================================
   GAME OVER
   ============================================================ */
function bindGameOver() {
  const againBtn = document.getElementById('againBtn');
  if (againBtn) {
    againBtn.addEventListener('pointerup', () => {
      closePanel('gameOverPanel');
      restartGame();
    });
  }

  const menuBtn = document.getElementById('menuBtn');
  if (menuBtn) {
    menuBtn.addEventListener('pointerup', () => {
      closePanel('gameOverPanel');
      exitToMenu();
      showMenu();
    });
  }
}

/* ============================================================
   КАСТОМИЗАЦИЯ
   ============================================================ */
function bindCustomization() {
  const closeBtn = document.getElementById('customizeClose');
  if (closeBtn) {
    closeBtn.addEventListener('pointerup', () => closePanel('customizePanel'));
  }

  /* Скины Pac-Man */
  document.querySelectorAll('#skinGrid .pm-skin').forEach(btn => {
    btn.addEventListener('pointerup', () => {
      const skin = btn.dataset.skin;
      State.set('skin', skin);
      document.querySelectorAll('#skinGrid .pm-skin').forEach(b => b.classList.toggle('active', b === btn));
      Utils.toast('Скин: ' + btn.querySelector('span').textContent);
      Utils.vibrate(8);
    });
  });

  /* Скины лабиринта */
  document.querySelectorAll('#mazeSkinGrid .pm-skin').forEach(btn => {
    btn.addEventListener('pointerup', () => {
      const maze = btn.dataset.maze;
      State.set('mazeSkin', maze);
      document.querySelectorAll('#mazeSkinGrid .pm-skin').forEach(b => b.classList.toggle('active', b === btn));
      Utils.toast('Лабиринт: ' + btn.querySelector('span').textContent);
      Utils.vibrate(8);
    });
  });

  /* Восстановление активных скинов */
  syncSkinSelection();
}

function syncSkinSelection() {
  document.querySelectorAll('#skinGrid .pm-skin').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.skin === State.skin);
  });
  document.querySelectorAll('#mazeSkinGrid .pm-skin').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.maze === State.mazeSkin);
  });
}

/* ============================================================
   HUD
   ============================================================ */
function bindHud() {
  const debugBar = document.getElementById('debugBar');
  if (debugBar) {
    /* Показываем debug-бар при долгом тапе по HUD */
    const hud = document.getElementById('hud');
    if (hud) {
      let timer = null;
      hud.addEventListener('pointerdown', () => {
        timer = setTimeout(() => {
          debugBar.classList.toggle('show');
          Utils.vibrate(20);
        }, 1500);
      });
      hud.addEventListener('pointerup', () => {
        if (timer) clearTimeout(timer);
      });
    }

    /* Debug-кнопки для пауэрапов */
    debugBar.querySelectorAll('.pm-debug-btn').forEach(btn => {
      btn.addEventListener('pointerup', () => {
        const id = btn.dataset.powerup;
        if (State.screen === 'playing') {
          import('./powerups.js').then(m => m.activatePowerup(id));
        }
      });
    });
  }
}

/* ============================================================
   ПАНЕЛИ
   ============================================================ */
export function openPanel(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

export function closePanel(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

/* ============================================================
   СЛУШАТЕЛИ STATE
   ============================================================ */
function bindStateListeners() {
  State.on('screen', (screen) => {
    if (screen === 'gameover') {
      showGameOver();
    }
  });

  State.on('game-over', (reason) => {
    showGameOver();
  });

  State.on('powerup', (id) => {
    updatePowerupIndicator(id);
  });

  State.on('combo', (combo) => {
    /* Уже обновляется в score.js */
  });
}

/* ---------- Показать game over ---------- */
function showGameOver() {
  const panel = document.getElementById('gameOverPanel');
  const titleEl = document.getElementById('gameOverTitle');
  const scoreEl = document.getElementById('gameOverScore');
  const recordEl = document.getElementById('gameOverRecord');
  const newRow = document.getElementById('newRecordRow');

  if (titleEl) {
    const reason = State._endReason;
    if (reason === 'wall-caught') titleEl.textContent = 'Стена поглотила';
    else if (reason === 'wall-ghost-caught') titleEl.textContent = 'Глюк-призрак поймал';
    else if (reason === 'timeout') titleEl.textContent = 'Время вышло';
    else titleEl.textContent = 'Игра окончена';
  }

  if (scoreEl) scoreEl.textContent = State.score;
  if (recordEl) recordEl.textContent = State.record;
  if (newRow) newRow.classList.toggle('show', !!State._newRecord);

  if (panel) panel.classList.add('open');
}

/* ---------- Индикатор пауэрапа ---------- */
function updatePowerupIndicator(id) {
  const el = document.getElementById('powerupIndicator');
  const icon = document.getElementById('powerupIcon');
  const name = document.getElementById('powerupName');
  if (!el) return;

  if (!id) {
    el.classList.remove('active');
    return;
  }

  const types = {
    laser:     { icon: '⚡', name: 'Лазер',      color: '#FF453A' },
    tornado:   { icon: '🌪', name: 'Торнадо',    color: '#4ECDC4' },
    gravity:   { icon: '🌀', name: 'Гравитация', color: '#8A4FFF' },
    shield:    { icon: '🛡', name: 'Щит',        color: '#34C759' },
    double:    { icon: '×2', name: '×2 Очки',    color: '#FFD84A' }
  };

  const t = types[id];
  if (!t) return;

  if (icon) {
    icon.textContent = t.icon;
    icon.style.background = t.color;
    icon.style.boxShadow = '0 0 14px ' + t.color + '88';
  }
  if (name) name.textContent = t.name;
  el.classList.add('active');
}

export default {
  initUI,
  showMenu,
  hideMenu,
  openPanel,
  closePanel
};
