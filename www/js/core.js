/* ============================================================
   Pac-Man: UP · Core
   State, Utils, RAF, Storage — всё в одном файле.
   ============================================================ */

/* ============================================================
   STATE
   ============================================================ */
export const State = {
  /* ---------- Game ---------- */
  screen: 'menu',           // 'menu' | 'playing' | 'paused' | 'gameover'
  mode: 'classic',          // 'classic' | 'speedrun' | 'survival' | 'mirror'
  score: 0,
  record: 0,
  degree: 2,                // текущая степень двойки
  combo: 1,                 // множитель комбо
  comboCount: 0,            // сколько призраков подряд
  pacmanMode: false,        // PAC-MAN MODE активен
  pacmanModeTime: 0,

  /* ---------- Maze ---------- */
  mazeWidth: 0,
  mazeHeight: 0,
  cellSize: 28,
  maze: [],                 // 2D массив (0 = стена, 1 = коридор, 2 = точка)
  mazeOffsetX: 0,
  mazeOffsetY: 0,
  zone: 0,                  // текущая зона (растёт каждые 1024 очка)

  /* ---------- Player ---------- */
  player: {
    x: 0, y: 0,
    dir: 'right',           // 'left' | 'right' | 'up' | 'down'
    nextDir: 'right',
    speed: 4,
    radius: 12,
    mouth: 0,               // 0..1 анимация
    alive: true
  },

  /* ---------- Ghosts ---------- */
  ghosts: [],               // массив объектов призраков
  ghostSpeed: 2.2,

  /* ---------- Wall ---------- */
  wall: {
    x: -200,
    speed: 1.6,
    active: true,
    warning: false
  },

  /* ---------- Powerups ---------- */
  activePowerup: null,      // 'laser' | 'tornado' | 'gravity' | 'shield' | 'double'
  powerupTime: 0,
  powerupDuration: 8,       // секунды

  /* ---------- Time ---------- */
  gameTime: 0,
  lastTime: 0,

  /* ---------- Customization ---------- */
  skin: 'classic',
  mazeSkin: 'dark',

  /* ---------- Daily ---------- */
  dailySeed: null,
  dailyPlayed: false,

  /* ---------- Listeners ---------- */
  _listeners: {},

  on(key, fn) {
    if (!this._listeners[key]) this._listeners[key] = [];
    this._listeners[key].push(fn);
    return () => {
      this._listeners[key] = this._listeners[key].filter(f => f !== fn);
    };
  },

  emit(key, value) {
    const list = this._listeners[key];
    if (list) list.forEach(fn => {
      try { fn(value, key); } catch (e) { console.error('[State]', e); }
    });
    const all = this._listeners['*'];
    if (all) all.forEach(fn => {
      try { fn(key, value); } catch (e) { console.error('[State]', e); }
    });
  },

  set(key, value) {
    if (this[key] === value) return value;
    this[key] = value;
    this.emit(key, value);
    return value;
  },

  toggle(key) {
    return this.set(key, !this[key]);
  }
};

/* ============================================================
   UTILS
   ============================================================ */
export const Utils = {
  clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  },

  lerp(a, b, t) {
    return a + (b - a) * t;
  },

  distance(x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  },

  random(min, max) {
    return min + Math.random() * (max - min);
  },

  randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },

  pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  },

  pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  },

  formatTime(ms) {
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    return this.pad2(m) + ':' + this.pad2(s % 60);
  },

  /* Toast */
  _toastTimer: null,
  toast(text, duration = 1800) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      el.classList.remove('show');
      this._toastTimer = null;
    }, duration);
  },

  /* Vibrate */
  vibrate(ms = 10) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (_) {}
    }
  },

  /* Seed random (для ежедневного вызова) */
  seedRandom(seed) {
    let x = seed | 0;
    return function () {
      x = (x * 9301 + 49297) % 233280;
      return x / 233280;
    };
  },

  /* Сегодняшний сид */
  todaySeed() {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  }
};

/* ============================================================
   RAF — единый цикл
   ============================================================ */
const rafListeners = new Set();
let rafRunning = false;
let rafLastTime = 0;
let rafStartTime = 0;
let rafId = null;

const rafMetrics = {
  fps: 0,
  frameCount: 0,
  lastFpsUpdate: 0
};

function rafTick(now) {
  if (!rafRunning) return;
  const delta = rafLastTime ? now - rafLastTime : 16.67;
  rafLastTime = now;
  if (!rafStartTime) rafStartTime = now;

  rafMetrics.frameCount++;
  if (now - rafMetrics.lastFpsUpdate >= 1000) {
    rafMetrics.fps = Math.round(rafMetrics.frameCount * 1000 / (now - rafMetrics.lastFpsUpdate));
    rafMetrics.frameCount = 0;
    rafMetrics.lastFpsUpdate = now;
  }

  const snapshot = Array.from(rafListeners);
  for (let i = 0; i < snapshot.length; i++) {
    const fn = snapshot[i];
    if (!rafListeners.has(fn)) continue;
    try {
      fn(now, delta, now - rafStartTime);
    } catch (e) {
      console.error('[RAF]', e);
    }
  }
  rafId = requestAnimationFrame(rafTick);
}

export function onFrame(fn) {
  rafListeners.add(fn);
  if (!rafRunning) startRAF();
  return () => rafListeners.delete(fn);
}

export function startRAF() {
  if (rafRunning) return;
  rafRunning = true;
  rafLastTime = 0;
  rafStartTime = 0;
  rafId = requestAnimationFrame(rafTick);
}

export function stopRAF() {
  rafRunning = false;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  rafLastTime = 0;
  rafStartTime = 0;
}

export function getRafMetrics() {
  return { fps: rafMetrics.fps, listeners: rafListeners.size, running: rafRunning };
}

/* ============================================================
   STORAGE — localStorage
   ============================================================ */
const STORAGE_KEY = 'pacman-up:state';

const PERSIST = [
  'record',
  'skin',
  'mazeSkin',
  'mode',
  'dailyPlayed'
];

export const Storage = {
  save() {
    const data = {};
    PERSIST.forEach(k => {
      if (State[k] !== undefined) data[k] = State[k];
    });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {}
  },

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      PERSIST.forEach(k => {
        if (data[k] !== undefined) State[k] = data[k];
      });
      return true;
    } catch (_) {
      return false;
    }
  },

  clear() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  },

  /* Автосохранение при изменении */
  bindAutoSave() {
    State.on('*', (key) => {
      if (PERSIST.includes(key)) this.saveDebounced();
    });
  },

  _saveTimer: null,
  saveDebounced(delay = 250) {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.save();
    }, delay);
  }
};

export default { State, Utils, onFrame, startRAF, stopRAF, Storage };
