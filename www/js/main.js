/* ============================================================
   Pac-Man: UP · Main
   Точка входа: инициализация всех систем, обработка ошибок,
   запуск приложения.
   ============================================================ */

import { State, Utils, Storage, onFrame, startRAF } from './core.js';
import { initEngine } from './engine.js';
import { initUI } from './ui.js';
import { initScore } from './score.js';
import { initGestures } from './player.js';

/* ---------- Bootstrap ---------- */
async function bootstrap() {
  /* Загружаем сохранённое состояние */
  Storage.load();
  Storage.bindAutoSave();

  /* Инициализация систем */
  initScore();
  initUI();
  initEngine();
  initGestures();

  /* Стартовое состояние */
  State.set('screen', 'menu');

  /* Показываем меню */
  const menu = document.getElementById('mainMenu');
  if (menu) menu.classList.remove('hidden');

  /* Обработка видимости вкладки — пауза при сворачивании */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && State.screen === 'playing') {
      /* Не паузим автоматически — просто не тратим ресурсы */
    }
  });

  /* Экспорт для отладки */
  window.PAC = {
    state: State,
    utils: Utils,
    start: (mode) => import('./engine.js').then(m => m.startGame(mode || 'classic')),
    pause: () => import('./engine.js').then(m => m.pauseGame()),
    resume: () => import('./engine.js').then(m => m.resumeGame()),
    end: () => import('./engine.js').then(m => m.endGame()),
    powerup: (id) => import('./powerups.js').then(m => m.activatePowerup(id)),
    toast: (t) => Utils.toast(t)
  };

  console.log(
    '%c Pac-Man: UP v1.0.19 ',
    'background: #FFD84A; color: #1a1d22; padding: 4px 8px; border-radius: 4px; font-weight: bold;',
    '\nПриложение запущено.'
  );
}

/* ---------- Запуск ---------- */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}

/* ---------- Обработка ошибок ---------- */
window.addEventListener('error', (e) => {
  console.error('[Global Error]', e.error);
});

window.addEventListener('unhandledrejection', (e) => {
  console.error('[Unhandled Promise]', e.reason);
});
