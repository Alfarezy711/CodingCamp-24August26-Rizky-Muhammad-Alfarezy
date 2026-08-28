/**
 * Todo List Life Dashboard — app.js
 * Pure Vanilla JS, no frameworks, no build tools.
 * Module Pattern: each component is a plain object with its own state and methods.
 */

'use strict';

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// ---------------------------------------------------------------------------
// EventBus
// ---------------------------------------------------------------------------

const EventBus = {
  on(eventName, callback) {
    document.addEventListener(eventName, (e) => callback(e.detail));
  },
  emit(eventName, detail) {
    document.dispatchEvent(new CustomEvent(eventName, { detail }));
  },
};

// ---------------------------------------------------------------------------
// StorageManager
// ---------------------------------------------------------------------------

const StorageManager = {
  KEYS: {
    THEME: 'dashboard_theme',
    NAME: 'dashboard_name',
    TASKS: 'dashboard_tasks',
    LINKS: 'dashboard_links',
  },

  get(key) {
    return localStorage.getItem(key);
  },

  set(key, value) {
    localStorage.setItem(key, value);
  },

  getJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      console.warn(`[StorageManager] Failed to parse key "${key}". Using fallback.`, e);
      return fallback;
    }
  },

  setJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },
};

// ---------------------------------------------------------------------------
// ThemeManager
// ---------------------------------------------------------------------------

const ThemeManager = {
  _current: 'light',

  init() {
    const saved = StorageManager.get(StorageManager.KEYS.THEME);
    this._current = saved === 'dark' ? 'dark' : 'light';
    this._apply();
  },

  toggle() {
    this._current = this._current === 'light' ? 'dark' : 'light';
    StorageManager.set(StorageManager.KEYS.THEME, this._current);
    this._apply();
    EventBus.emit('themeChanged', { theme: this._current });
  },

  current() {
    return this._current;
  },

  _apply() {
    const body = document.body;
    if (this._current === 'dark') {
      body.classList.add('dark-mode');
    } else {
      body.classList.remove('dark-mode');
    }
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      const isDark = this._current === 'dark';
      const ariaLabel = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
      btn.setAttribute('aria-label', ariaLabel);
      btn.title = ariaLabel;
      const iconEl = btn.querySelector('.theme-icon');
      if (iconEl) iconEl.textContent = isDark ? '☀️' : '🌙';
      const labelEl = btn.querySelector('.theme-label');
      if (labelEl) labelEl.textContent = isDark ? 'Mode Terang' : 'Mode Gelap';
    }
  },
};

// ---------------------------------------------------------------------------
// NameManager
// ---------------------------------------------------------------------------

const NameManager = {
  _default: 'Pengguna',

  load() {
    const saved = StorageManager.get(StorageManager.KEYS.NAME);
    if (!saved || saved.trim() === '') return this._default;
    return saved.trim();
  },

  save(rawName) {
    const trimmed = (rawName || '').trim();
    if (trimmed === '') return false; // ignore — keep existing
    const limited = trimmed.slice(0, 50);
    StorageManager.set(StorageManager.KEYS.NAME, limited);
    EventBus.emit('nameChanged', { name: limited });
    return true;
  },
};

// ---------------------------------------------------------------------------
// GreetingWidget
// ---------------------------------------------------------------------------

const GreetingWidget = {
  _intervalId: null,

  init() {
    this.update();
    this._intervalId = setInterval(() => this.update(), 1000);

    EventBus.on('nameChanged', ({ name }) => {
      const nameEl = document.getElementById('greeting-name-display');
      if (nameEl) nameEl.textContent = name;
      const greetingEl = document.getElementById('greeting-text');
      if (greetingEl) {
        const now = new Date();
        greetingEl.textContent = `${this.getGreeting(now.getHours())}, ${name}!`;
      }
    });
  },

  update() {
    const now = new Date();
    const name = NameManager.load();

    const timeEl = document.getElementById('clock-display');
    if (timeEl) timeEl.textContent = this.formatTime(now);

    const dateEl = document.getElementById('date-display');
    if (dateEl) dateEl.textContent = this.formatDate(now);

    const greetingEl = document.getElementById('greeting-text');
    if (greetingEl) greetingEl.textContent = `${this.getGreeting(now.getHours())}, ${name}!`;
  },

  getGreeting(hour) {
    if (hour >= 5 && hour <= 11) return 'Selamat Pagi';
    if (hour >= 12 && hour <= 14) return 'Selamat Siang';
    if (hour >= 15 && hour <= 17) return 'Selamat Sore';
    return 'Selamat Malam'; // 18–23 dan 0–4
  },

  formatTime(date) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  },

  formatDate(date) {
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    const dayName = days[date.getDay()];
    const day = date.getDate();
    const monthName = months[date.getMonth()];
    const year = date.getFullYear();
    return `${dayName}, ${day} ${monthName} ${year}`;
  },
};

// ---------------------------------------------------------------------------
// FocusTimer
// ---------------------------------------------------------------------------

const FocusTimer = {
  TOTAL_SECONDS: 25 * 60, // 1500

  state: {
    secondsLeft: 25 * 60,
    isRunning: false,
    isCompleted: false,
    intervalId: null,
  },

  init() {
    document.getElementById('timer-start').addEventListener('click', () => this.start());
    document.getElementById('timer-stop').addEventListener('click', () => this.stop());
    document.getElementById('timer-reset').addEventListener('click', () => this.reset());
    this.render();
  },

  start() {
    if (this.state.isRunning || this.state.isCompleted) return;
    this.state.isRunning = true;
    this.state.intervalId = setInterval(() => this.tick(), 1000);
    this.render();
  },

  stop() {
    if (!this.state.isRunning) return;
    clearInterval(this.state.intervalId);
    this.state.intervalId = null;
    this.state.isRunning = false;
    this.render();
  },

  reset() {
    clearInterval(this.state.intervalId);
    this.state.intervalId = null;
    this.state.isRunning = false;
    this.state.isCompleted = false;
    this.state.secondsLeft = this.TOTAL_SECONDS;
    const display = document.getElementById('timer-display');
    if (display) display.classList.remove('timer-complete-flash');
    const banner = document.getElementById('timer-complete-banner');
    if (banner) banner.classList.add('hidden');
    this.render();
  },

  tick() {
    if (this.state.secondsLeft > 0) {
      this.state.secondsLeft -= 1;
      this.render();
    }
    if (this.state.secondsLeft === 0) {
      this.onComplete();
    }
  },

  onComplete() {
    clearInterval(this.state.intervalId);
    this.state.intervalId = null;
    this.state.isRunning = false;
    this.state.isCompleted = true;
    this.render();
    this.playNotification();
  },

  async playNotification() {
    // Visual indicator — always shown
    const display = document.getElementById('timer-display');
    const banner = document.getElementById('timer-complete-banner');
    if (display) display.classList.add('timer-complete-flash');
    if (banner) banner.classList.remove('hidden');

    // Hide banner after 5 seconds (keeps visible >= 3s)
    setTimeout(() => {
      if (banner) banner.classList.add('hidden');
      if (display) display.classList.remove('timer-complete-flash');
    }, 5000);

    // Audio — graceful fallback
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        const ctx = new AudioContext();
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, ctx.currentTime);
        gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
        oscillator.start(ctx.currentTime);
        oscillator.stop(ctx.currentTime + 1.5);
      }
    } catch (e) {
      console.warn('[FocusTimer] Audio playback failed, visual indicator only.', e);
    }
  },

  formatTimer(seconds) {
    const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
    const ss = String(seconds % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  },

  render() {
    const display = document.getElementById('timer-display');
    const startBtn = document.getElementById('timer-start');
    const stopBtn = document.getElementById('timer-stop');

    if (display) display.textContent = this.formatTimer(this.state.secondsLeft);

    if (startBtn) {
      startBtn.disabled = this.state.isRunning || this.state.isCompleted;
    }
    if (stopBtn) {
      stopBtn.disabled = !this.state.isRunning;
    }

    // Progress ring update
    const progressCircle = document.getElementById('timer-progress-circle');
    if (progressCircle) {
      const circumference = 2 * Math.PI * 54; // r=54
      const progress = this.state.secondsLeft / this.TOTAL_SECONDS;
      const offset = circumference * (1 - progress);
      progressCircle.style.strokeDashoffset = offset;
    }
  },
};

// ---------------------------------------------------------------------------
// TodoList
// ---------------------------------------------------------------------------

const TodoList = {
  tasks: [],

  init() {
    this.tasks = StorageManager.getJSON(StorageManager.KEYS.TASKS, []);
    this._bindInputEvents();
    this.render();
  },

  _bindInputEvents() {
    const input = document.getElementById('todo-input');
    const addBtn = document.getElementById('todo-add-btn');

    addBtn.addEventListener('click', () => this._submitTask());
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this._submitTask();
    });
  },

  _submitTask() {
    const input = document.getElementById('todo-input');
    const raw = input.value;
    const result = this.addTask(raw);
    if (result === 'added') {
      input.value = '';
      this._clearWarning();
    }
  },

  addTask(description) {
    const trimmed = (description || '').trim();
    if (trimmed === '') return 'empty';

    const isDuplicate = this.tasks.some(
      (t) => t.description.toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      this._showWarning('Tugas ini sudah ada dalam daftar.');
      return 'duplicate';
    }

    const task = {
      id: generateId(),
      description: trimmed,
      completed: false,
      createdAt: Date.now(),
    };
    this.tasks.push(task);
    this.persist();
    this.render();
    return 'added';
  },

  toggleTask(id) {
    const task = this.tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    this.persist();
    this.render();
  },

  editTask(id) {
    // Store editing ID in state
    this._editingId = id;
    this.render();
    // Focus the input after render
    const inputEl = document.getElementById(`edit-input-${id}`);
    if (inputEl) {
      inputEl.focus();
      inputEl.select();
    }
  },

  saveEdit(id, newDescription) {
    const trimmed = (newDescription || '').trim();
    const task = this.tasks.find((t) => t.id === id);
    if (!task) return;

    if (trimmed === '') {
      // Keep original, exit edit mode
      this._editingId = null;
      this.render();
      return;
    }

    if (trimmed.length > 255) {
      this._showEditWarning(id, 'Deskripsi tugas tidak boleh melebihi 255 karakter.');
      return;
    }

    const isDuplicate = this.tasks.some(
      (t) => t.id !== id && t.description.toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      this._showEditWarning(id, 'Tugas dengan nama ini sudah ada dalam daftar.');
      return;
    }

    task.description = trimmed;
    this._editingId = null;
    this.persist();
    this.render();
  },

  cancelEdit(id) {
    this._editingId = null;
    this.render();
  },

  deleteTask(id) {
    this.tasks = this.tasks.filter((t) => t.id !== id);
    this.persist();
    this.render();
  },

  persist() {
    StorageManager.setJSON(StorageManager.KEYS.TASKS, this.tasks);
  },

  _showWarning(msg) {
    const el = document.getElementById('todo-warning');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this._warnTimeout);
    this._warnTimeout = setTimeout(() => this._clearWarning(), 3000);
  },

  _clearWarning() {
    const el = document.getElementById('todo-warning');
    if (el) {
      el.textContent = '';
      el.classList.add('hidden');
    }
  },

  _showEditWarning(id, msg) {
    const el = document.getElementById(`edit-warning-${id}`);
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this._editWarnTimeout);
    this._editWarnTimeout = setTimeout(() => {
      el.textContent = '';
      el.classList.add('hidden');
    }, 3000);
  },

  render() {
    const list = document.getElementById('todo-list');
    if (!list) return;

    if (this.tasks.length === 0) {
      list.innerHTML = `<li class="todo-empty">Belum ada tugas. Yuk tambahkan sesuatu!</li>`;
      return;
    }

    list.innerHTML = '';
    this.tasks.forEach((task) => {
      const li = document.createElement('li');
      li.className = `todo-item${task.completed ? ' completed' : ''}`;
      li.dataset.id = task.id;

      if (this._editingId === task.id) {
        // Edit mode
        li.innerHTML = `
          <div class="todo-edit-wrapper">
            <input
              type="text"
              id="edit-input-${task.id}"
              class="todo-edit-input"
              value="${this._escapeHtml(task.description)}"
              maxlength="255"
              aria-label="Edit task"
            />
            <div class="todo-edit-actions">
              <button class="btn btn-sm btn-primary save-edit-btn" data-id="${task.id}" aria-label="Save edit">
                <span>✓</span> Simpan
              </button>
              <button class="btn btn-sm btn-ghost cancel-edit-btn" data-id="${task.id}" aria-label="Cancel edit">
                <span>✕</span> Batal
              </button>
            </div>
            <div id="edit-warning-${task.id}" class="warning-msg hidden" role="alert"></div>
          </div>
        `;
        // Bind edit input events after setting innerHTML
        const inputEl = li.querySelector(`#edit-input-${task.id}`);
        const saveBtn = li.querySelector('.save-edit-btn');
        const cancelBtn = li.querySelector('.cancel-edit-btn');

        inputEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') this.saveEdit(task.id, inputEl.value);
          if (e.key === 'Escape') this.cancelEdit(task.id);
        });
        saveBtn.addEventListener('click', () => this.saveEdit(task.id, inputEl.value));
        cancelBtn.addEventListener('click', () => this.cancelEdit(task.id));
      } else {
        // Normal mode
        li.innerHTML = `
          <button class="todo-toggle-btn" data-id="${task.id}" aria-label="${task.completed ? 'Mark as active' : 'Mark as completed'}" title="${task.completed ? 'Tandai aktif' : 'Tandai selesai'}">
            <span class="toggle-icon">${task.completed ? '✅' : '⬜'}</span>
          </button>
          <span class="todo-text${task.completed ? ' strikethrough' : ''}">${this._escapeHtml(task.description)}</span>
          <div class="todo-actions">
            <button class="btn btn-sm btn-ghost edit-btn" data-id="${task.id}" aria-label="Edit task" title="Edit tugas">
              ✏️
            </button>
            <button class="btn btn-sm btn-danger delete-btn" data-id="${task.id}" aria-label="Delete task" title="Hapus tugas">
              🗑️
            </button>
          </div>
        `;
        li.querySelector('.todo-toggle-btn').addEventListener('click', () => this.toggleTask(task.id));
        li.querySelector('.edit-btn').addEventListener('click', () => this.editTask(task.id));
        li.querySelector('.delete-btn').addEventListener('click', () => this.deleteTask(task.id));
      }

      list.appendChild(li);
    });

    // Focus edit input if in edit mode
    if (this._editingId) {
      const inputEl = document.getElementById(`edit-input-${this._editingId}`);
      if (inputEl) {
        inputEl.focus();
        inputEl.select();
      }
    }
  },

  _escapeHtml(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  },
};

// ---------------------------------------------------------------------------
// QuickLinks
// ---------------------------------------------------------------------------

const QuickLinks = {
  links: [],

  init() {
    this.links = StorageManager.getJSON(StorageManager.KEYS.LINKS, []);
    this._bindInputEvents();
    this.render();
  },

  _bindInputEvents() {
    const addBtn = document.getElementById('link-add-btn');
    addBtn.addEventListener('click', () => this._submitLink());

    const labelInput = document.getElementById('link-label-input');
    const urlInput = document.getElementById('link-url-input');

    [labelInput, urlInput].forEach((el) => {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this._submitLink();
      });
    });
  },

  _submitLink() {
    const labelEl = document.getElementById('link-label-input');
    const urlEl = document.getElementById('link-url-input');
    const label = labelEl.value;
    const url = urlEl.value;

    const result = this.addLink(label, url);
    if (result === 'added') {
      labelEl.value = '';
      urlEl.value = '';
      this._clearWarning();
    }
  },

  addLink(label, url) {
    const trimLabel = (label || '').trim();
    const trimUrl = (url || '').trim();

    if (trimLabel === '' || trimUrl === '') {
      this._showWarning('Label dan URL tidak boleh kosong.');
      return 'empty';
    }

    if (!trimUrl.startsWith('http://') && !trimUrl.startsWith('https://')) {
      this._showWarning('URL harus dimulai dengan http:// atau https://');
      return 'invalid_url';
    }

    const link = {
      id: generateId(),
      label: trimLabel,
      url: trimUrl,
    };
    this.links.push(link);
    this.persist();
    this.render();
    return 'added';
  },

  deleteLink(id) {
    this.links = this.links.filter((l) => l.id !== id);
    this.persist();
    this.render();
  },

  persist() {
    StorageManager.setJSON(StorageManager.KEYS.LINKS, this.links);
  },

  _showWarning(msg) {
    const el = document.getElementById('link-warning');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(this._warnTimeout);
    this._warnTimeout = setTimeout(() => this._clearWarning(), 3000);
  },

  _clearWarning() {
    const el = document.getElementById('link-warning');
    if (el) {
      el.textContent = '';
      el.classList.add('hidden');
    }
  },

  render() {
    const container = document.getElementById('links-container');
    if (!container) return;

    if (this.links.length === 0) {
      container.innerHTML = `<p class="links-empty">Belum ada tautan tersimpan.</p>`;
      return;
    }

    container.innerHTML = '';
    this.links.forEach((link) => {
      const card = document.createElement('div');
      card.className = 'link-card';
      card.innerHTML = `
        <a href="${this._escapeAttr(link.url)}" target="_blank" rel="noopener noreferrer" class="link-anchor" title="${this._escapeAttr(link.url)}">
          <span class="link-favicon" aria-hidden="true">🔗</span>
          <span class="link-label">${this._escapeHtml(link.label)}</span>
        </a>
        <button class="link-delete-btn btn btn-sm btn-danger" data-id="${link.id}" aria-label="Delete ${this._escapeAttr(link.label)}" title="Hapus tautan">
          ✕
        </button>
      `;
      card.querySelector('.link-delete-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        this.deleteLink(link.id);
      });
      container.appendChild(card);
    });
  },

  _escapeHtml(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  },

  _escapeAttr(str) {
    return (str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },
};

// ---------------------------------------------------------------------------
// Name Input UI
// ---------------------------------------------------------------------------

const NameInputUI = {
  init() {
    const saveBtn = document.getElementById('name-save-btn');
    const nameInput = document.getElementById('name-input');
    const greetingText = document.getElementById('greeting-text');

    // Populate input with current name
    nameInput.value = NameManager.load();

    saveBtn.addEventListener('click', () => this._saveName());
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this._saveName();
    });

    // Clicking the greeting text focuses the name input
    if (greetingText) {
      greetingText.style.cursor = 'pointer';
      greetingText.title = 'Klik untuk ubah nama';
      greetingText.addEventListener('click', () => {
        nameInput.focus();
        nameInput.select();
      });
    }
  },

  _saveName() {
    const nameInput = document.getElementById('name-input');
    const saved = NameManager.save(nameInput.value);
    if (saved) {
      nameInput.value = NameManager.load();
      this._showFeedback('Nama berhasil disimpan!');
    } else {
      this._showFeedback('Nama tidak boleh kosong.', true);
    }
  },

  _showFeedback(msg, isError = false) {
    const fb = document.getElementById('name-feedback');
    if (!fb) return;
    fb.textContent = msg;
    fb.className = `name-feedback ${isError ? 'name-feedback--error' : 'name-feedback--success'}`;
    fb.classList.remove('hidden');
    clearTimeout(this._fbTimeout);
    this._fbTimeout = setTimeout(() => {
      fb.classList.add('hidden');
    }, 3000);
  },
};

// ---------------------------------------------------------------------------
// Theme toggle button
// ---------------------------------------------------------------------------

function initThemeToggleButton() {
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.addEventListener('click', () => ThemeManager.toggle());
  }
}

// ---------------------------------------------------------------------------
// init — bootstrapped on DOMContentLoaded
// ---------------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
  // 1. Apply theme BEFORE any other render (prevents flash)
  ThemeManager.init();

  // 2. Greeting & Clock
  GreetingWidget.init();

  // 3. Name input UI
  NameInputUI.init();

  // 4. Focus Timer
  FocusTimer.init();

  // 5. Todo List
  TodoList.init();

  // 6. Quick Links
  QuickLinks.init();

  // 7. Theme toggle button
  initThemeToggleButton();
});
