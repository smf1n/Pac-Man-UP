/* ============================================================
   Pac-Man: UP · Score
   Счёт по степеням двойки, комбо, рекорд с сохранением,
   PAC-MAN MODE, обновление HUD.
   ============================================================ */

import { State, Utils, Storage } from './core.js';

/* ---------- Инициализация ---------- */
export function initScore() {
  /* Рекорд из storage */
  State.record = State.record || 0;

  /* Подписка на изменение счёта */
  State.on('score', () => {
    updateHud();
  });

  State.on('degree-up', (degree) => {
    Utils.toast('Степень: ' + degree);
    Utils.vibrate(20);
  });

  State.on('combo', (combo) => {
    updateComboHud(combo);
  });

  State.on('pacman-mode', (active) => {
    if (active) {
      Utils.toast('PAC-MAN MODE!');
      Utils.vibrate(60);
    }
  });
}

/* ---------- Сброс счёта на старте забега ---------- */
export function resetScore() {
  State.score = 0;
  State.degree = 2;
  State.combo = 1;
  State.comboCount = 0;
  State.pacmanMode = false;
  State.pacmanModeTime = 0;
  updateHud();
  updateComboHud(1);
}

/* ---------- Обновление HUD ---------- */
export function updateHud() {
  const scoreEl = document.getElementById('hudScore');
  const recordEl = document.getElementById('hudRecord');
  const degreeEl = document.getElementById('hudDegree');

  if (scoreEl) scoreEl.textContent = State.score;
  if (recordEl) recordEl.textContent = State.record;
  if (degreeEl) degreeEl.textContent = State.degree;

  updateProgress();
}

/* ---------- Прогресс до следующей степени ---------- */
function updateProgress() {
  const fill = document.getElementById('progressFill');
  const label = document.getElementById('progressLabel');
  if (!fill || !label) return;

  const next = State.degree;
  const prev = next / 2;
  const range = next - prev;
  const progress = Math.max(0, Math.min(1, (State.score - prev) / range));

  fill.style.width = (progress * 100) + '%';
  label.textContent = 'до ' + next;
}

/* ---------- Комбо ---------- */
function updateComboHud(combo) {
  const el = document.getElementById('hudCombo');
  if (!el) return;

  const valEl = el.querySelector('.pm-combo-val');
  if (valEl) valEl.textContent = combo;

  el.classList.toggle('active', combo > 1);
  el.classList.remove('pulse');
  void el.offsetWidth;
  el.classList.add('pulse');
}

/* ---------- Проверка рекорда ---------- */
export function checkRecord() {
  if (State.score > State.record) {
    State.record = State.score;
    State.emit('record', State.record);
    Storage.saveDebounced();
    return true;
  }
  return false;
}

/* ---------- Обновление рекорда в меню ---------- */
export function updateMenuRecord() {
  const el = document.getElementById('menuRecord');
  if (el) el.textContent = State.record;
}

/* ---------- Обновление рекорда на экране Game Over ---------- */
export function updateGameOverRecord() {
  const recordEl = document.getElementById('gameOverRecord');
  const newRow = document.getElementById('newRecordRow');
  if (recordEl) recordEl.textContent = State.record;
  if (newRow) newRow.classList.toggle('show', State._newRecord || false);
}

/* ---------- Итог забега ---------- */
export function finalizeRun() {
  const isNew = checkRecord();
  State._newRecord = isNew;
  updateGameOverRecord();
  Storage.save();
}

/* ---------- Множитель очков ---------- */
export function applyScoreMultiplier(base) {
  const mult = State.activePowerup === 'double' ? 2 : 1;
  const comboMult = State.combo > 1 ? State.combo : 1;
  return base * mult * comboMult;
}

export default {
  initScore,
  resetScore,
  updateHud,
  checkRecord,
  updateMenuRecord,
  updateGameOverRecord,
  finalizeRun,
  applyScoreMultiplier
};
