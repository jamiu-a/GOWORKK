/* ============================================================
   GO-WORK APPLICATION CORE — Fixed & Complete
   ============================================================ */

// ---- Configuration ----
const CONFIG = {
  apiBase: 'https://gowork-backend-jb8p.onrender.com/api',
  geocodeBase: 'https://nominatim.openstreetmap.org',
  globe: {
    autoRotateSpeed: 0.08,
    dragSensitivity: 0.4,
    zoomDuration: 1200,
    minZoom: 0.42,
    maxZoom: 2.8,
    globeRadius: 0.42
  }
};

// ---- State Management ----
const State = {
  theme: 'light',
  user: null,
  token: null,
  role: null,
  globe: {
    rotation: { x: 0.15, y: -0.35 },
    targetRotation: { x: 0.15, y: -0.35 },
    zoom: 1,
    targetZoom: 1,
    dragActive: false,
    lastPointer: { x: 0, y: 0 },
    pulsePhase: 0,
    pulseRegions: new Set(),
    pulseIntensity: 0,
    focusLocation: null,
    focusProgress: 0
  },
  toasts: [],
  modals: new Set()
};

// ---- Utility Functions ----
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// ---- Spring Animation Helper ----
function spring(initialValue, { stiffness = 180, damping = 18, mass = 1 } = {}) {
  let current = initialValue;
  let velocity = 0;
  return {
    update(dt, target) {
      const disp = current - target;
      const springForce = -stiffness * disp;
      const dampingForce = -damping * velocity;
      const accel = (springForce + dampingForce) / mass;
      velocity += accel * dt;
      current += velocity * dt;
      if (Math.abs(current - target) < 0.001 && Math.abs(velocity) < 0.001) {
        current = target;
        velocity = 0;
      }
      return current;
    },
    setValue(v) { current = v; velocity = 0; },
    getValue() { return current; }
  };
}

// ============================================================
// THEME SYSTEM
// ============================================================
const Theme = {
  init() {
    const saved = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.set(saved || (prefersDark ? 'dark' : 'light'));
    this.bindToggle();
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
      if (!localStorage.getItem('theme')) this.set(e.matches ? 'dark' : 'light');
    });
  },
  set(theme) {
    State.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    this.updateIcons();
    // Notify globe of theme change
    if (window.Globe && window.Globe.instances) {
      window.Globe.instances.forEach(g => g.onThemeChange?.());
    }
  },
  toggle() { this.set(State.theme === 'dark' ? 'light' : 'dark'); },
  bindToggle() {
    $$('.theme-toggle').forEach(btn => {
      btn.removeEventListener('click', this.toggle);
      btn.addEventListener('click', () => this.toggle());
    });
  },
  updateIcons() {
    $$('.theme-toggle').forEach(btn => {
      btn.setAttribute('aria-label', `Switch to ${State.theme === 'dark' ? 'light' : 'dark'} mode`);
    });
  }
};

// ============================================================
// TOAST SYSTEM
// ============================================================
const Toast = {
  container: null,
  init() {
    this.container = $('#toast-container');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'toast-container';
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
    }
  },
  show(message, type = 'info', title = '', duration = 4000) {
    if (!this.container) this.init();
    const icons = {
      success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
      error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
      info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
      warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
    };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-icon">${icons[type]}</div>
      <div class="toast-content">
        ${title ? `<div class="toast-title">${esc(title)}</div>` : ''}
        <div class="toast-message">${esc(message)}</div>
      </div>
      <button class="toast-close" aria-label="Dismiss"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
    `;
    toast.querySelector('.toast-close').addEventListener('click', () => this.dismiss(toast));
    this.container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('toast-visible'));
    const timer = setTimeout(() => this.dismiss(toast), duration);
    toast.dataset.timer = timer;
    return toast;
  },
  dismiss(toast) {
    const timer = toast.dataset.timer;
    if (timer) clearTimeout(timer);
    toast.classList.add('exiting');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  },
  success(msg, title) { return this.show(msg, 'success', title); },
  error(msg, title) { return this.show(msg, 'error', title); },
  info(msg, title) { return this.show(msg, 'info', title); },
  warning(msg, title) { return this.show(msg, 'warning', title); }
};

// ============================================================
// MODAL SYSTEM
// ============================================================
const Modal = {
  open(modalId) {
    const modal = $(`#${modalId}`);
    if (!modal) return;
    modal.classList.add('open');
    State.modals.add(modalId);
    document.body.style.overflow = 'hidden';
    const focusable = modal.querySelector('button, input, select, textarea, [href], [tabindex]:not([tabindex="-1"])');
    if (focusable) focusable.focus();
    modal.addEventListener('click', this.onBackdropClick);
    document.addEventListener('keydown', this.onKeydown);
  },
  close(modalId) {
    const modal = $(`#${modalId}`);
    if (!modal) return;
    modal.classList.remove('open');
    State.modals.delete(modalId);
    if (State.modals.size === 0) document.body.style.overflow = '';
    modal.removeEventListener('click', this.onBackdropClick);
    if (State.modals.size === 0) document.removeEventListener('keydown', this.onKeydown);
  },
  onBackdropClick(e) { if (e.target === e.currentTarget) Modal.close(e.currentTarget.id); },
  onKeydown(e) { if (e.key === 'Escape') { const lastModal = [...State.modals].pop(); if (lastModal) Modal.close(lastModal); } }
};

// ============================================================
// API CLIENT
// ============================================================
const API = {
  async request(endpoint, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    if (State.token) headers.Authorization = `Bearer ${State.token}`;
    const res = await fetch(`${CONFIG.apiBase}${endpoint}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  },
  auth: {
    register: (data) => API.request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
    login: (data) => API.request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    forgotPassword: (email) => API.request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
    resetPassword: (token, password) => API.request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword: password }) }),
    deleteAccount: () => API.request('/auth/delete-account', { method: 'DELETE' }),
    me: () => API.request('/auth/me')
  },
  workers: {
    list: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return API.request(`/workers${q ? '?' + q : ''}`);
    },
    getMe: () => API.request('/workers/me'),
    save: (data) => API.request('/workers', { method: 'POST', body: JSON.stringify(data) }),
    get: (id) => API.request(`/workers/${id}`),
    update: (id, data) => API.request(`/workers/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: () => API.request('/workers/me', { method: 'DELETE' })
  },
  health: () => API.request('/health')
};

// ============================================================
// GEOCODING
// ============================================================
const Geocoder = {
  cache: new Map(),
  async search(query) {
    const key = query.toLowerCase().trim();
    if (this.cache.has(key)) return this.cache.get(key);
    try {
      const res = await fetch(`${CONFIG.geocodeBase}/search?format=json&q=${encodeURIComponent(query)}&limit=5&countrycodes=ng`, {
        headers: { 'User-Agent': 'Go-Work/1.0' }
      });
      const data = await res.json();
      const results = data.map(r => ({
        name: r.display_name,
        lat: parseFloat(r.lat),
        lon: parseFloat(r.lon),
        type: r.type,
        importance: r.importance
      }));
      this.cache.set(key, results);
      return results;
    } catch (e) {
      console.warn('Geocoding failed:', e);
      return [];
    }
  }
};

// ============================================================
// GLOBE ENGINE
// ============================================================
class GlobeEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.canvasId = canvasId;
    this.rafId = null;
    this.springs = {
      rotationX: spring(State.globe.rotation.x),
      rotationY: spring(State.globe.rotation.y),
      zoom: spring(State.globe.zoom)
    };
    this.bindEvents();
    this.resize();
    this.animate(0);
    // Register instance
    if (!window.Globe.instances) window.Globe.instances = [];
    window.Globe.instances.push(this);
  }

  // World polygons (simplified)
  WORLD_POLYGONS = [
    // AFRICA
    [[-17, 37], [-16, 21], [-12, 27], [-6, 35], [10, 37], [12, 33], [25, 32], [32, 31], [35, 22], [43, 12], [51, 12], [49, 5], [41, -2], [40, -11], [35, -24], [28, -34], [18, -34], [15, -23], [12, -16], [12, -6], [9, 2], [9, 5], [2, 6], [-5, 5], [-8, 4], [-13, 9], [-17, 14], [-17, 37]],
    // NIGERIA
    [[2.7, 6.4], [3.5, 9.2], [4.2, 12.6], [8.5, 13.8], [13.5, 13.2], [14.5, 10.5], [11.8, 7.2], [8.5, 4.5], [5.4, 4.3], [3.2, 6.3], [2.7, 6.4]],
    // EUROPE
    [[-10, 36], [-8, 43], [2, 44], [8, 42], [15, 41], [25, 42], [30, 44], [35, 43], [40, 42], [42, 40], [38, 38], [30, 36], [25, 35], [20, 36], [15, 36], [10, 37], [5, 36], [-2, 36], [-10, 36]],
    // NORTH AMERICA
    [[-168, 71], [-140, 70], [-120, 68], [-100, 70], [-80, 65], [-70, 55], [-60, 50], [-55, 45], [-60, 40], [-65, 30], [-75, 25], [-85, 20], [-95, 18], [-105, 20], [-115, 25], [-120, 30], [-125, 38], [-130, 48], [-140, 55], [-150, 60], [-158, 65], [-168, 71]],
    // SOUTH AMERICA
    [[-80, 12], [-70, 5], [-60, 0], [-55, -5], [-50, -10], [-45, -15], [-40, -20], [-35, -25], [-30, -30], [-35, -40], [-45, -50], [-55, -55], [-65, -55], [-70, -50], [-75, -45], [-78, -35], [-80, -25], [-82, -15], [-82, -5], [-81, 0], [-80, 8], [-80, 12]],
    // ASIA
    [[35, 30], [45, 35], [55, 40], [65, 45], [75, 50], [85, 50], [95, 45], [105, 40], [115, 35], [125, 30], [135, 35], [140, 40], [145, 45], [150, 50], [155, 55], [160, 60], [165, 65], [170, 70], [175, 70], [180, 60], [180, 10], [170, 10], [160, 15], [150, 20], [140, 15], [130, 10], [120, 10], [110, 15], [100, 20], [90, 25], [80, 28], [70, 28], [60, 28], [50, 28], [40, 28], [35, 30]],
    // AUSTRALIA
    [[113, -10], [115, -15], [120, -20], [125, -25], [130, -30], [135, -35], [140, -38], [145, -35], [150, -30], [153, -25], [150, -18], [145, -12], [142, -10], [138, -12], [135, -15], [130, -16], [125, -14], [120, -12], [113, -10]],
    // GREENLAND
    [[-70, 60], [-55, 62], [-45, 65], [-40, 70], [-35, 75], [-30, 80], [-35, 83], [-45, 82], [-55, 80], [-65, 75], [-70, 70], [-70, 60]],
    // ANTARCTICA
    [[-180, -60], [-150, -62], [-120, -60], [-90, -65], [-60, -62], [-30, -60], [0, -65], [30, -62], [60, -60], [90, -65], [120, -62], [150, -60], [180, -60], [150, -70], [120, -75], [90, -80], [60, -75], [30, -78], [0, -80], [-30, -78], [-60, -75], [-90, -78], [-120, -75], [-150, -78], [-180, -70], [-180, -60]]
  ];

  NIGERIA_INDEX = 1;

  TRADE_REGIONS = {
    'plumbing': [0, 1, 2], 'carpentry': [0, 1, 2, 3], 'electrical': [0, 1, 2, 3, 4],
    'welding': [0, 1, 2, 4], 'hvac': [0, 1, 2, 3], 'ac': [0, 1, 2, 3],
    'masonry': [0, 1, 2], 'tiling': [0, 1, 2], 'painting': [0, 1, 2],
    'generator': [0, 1], 'pipefitting': [0, 1, 2], 'roofing': [0, 1, 2],
    'inverter': [0, 1], 'solar': [0, 1, 2], 'fabrication': [0, 1, 2, 4],
    'cooling': [0, 1, 2, 3]
  };

  bindEvents() {
    this.canvas.style.cursor = 'grab';
    this.canvas.addEventListener('pointerdown', e => this.onPointerDown(e));
    window.addEventListener('pointermove', e => this.onPointerMove(e));
    window.addEventListener('pointerup', () => this.onPointerUp());
    this.canvas.addEventListener('click', e => this.onClick(e));

    this.canvas.addEventListener('touchstart', e => { if (e.touches.length === 1) this.onPointerDown(e.touches[0]); }, { passive: true });
    this.canvas.addEventListener('touchmove', e => { if (e.touches.length === 1) this.onPointerMove(e.touches[0]); }, { passive: true });
    this.canvas.addEventListener('touchend', () => this.onPointerUp());

    new ResizeObserver(() => this.resize()).observe(this.canvas.parentElement);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stop(); else if (!this.reducedMotion) this.animate(0);
    });

    const searchInput = $('#globe-search-input') || $('#globe-filter');
    if (searchInput) {
      searchInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') this.onSearch(searchInput.value);
      });
    }
  }

  onPointerDown(e) {
    if (this.reducedMotion) return;
    State.globe.dragActive = true;
    State.globe.lastPointer = { x: e.clientX, y: e.clientY };
    this.canvas.style.cursor = 'grabbing';
    this.springs.rotationY.setValue(State.globe.rotation.y);
  }

  onPointerMove(e) {
    if (!State.globe.dragActive) return;
    const dx = e.clientX - State.globe.lastPointer.x;
    const dy = e.clientY - State.globe.lastPointer.y;
    State.globe.lastPointer = { x: e.clientX, y: e.clientY };
    State.globe.targetRotation.y += dx * CONFIG.globe.dragSensitivity * 0.01;
    State.globe.targetRotation.x -= dy * CONFIG.globe.dragSensitivity * 0.01;
    State.globe.targetRotation.x = clamp(State.globe.targetRotation.x, -0.8, 0.8);
  }

  onPointerUp() {
    State.globe.dragActive = false;
    this.canvas.style.cursor = 'grab';
  }

  onClick(e) {
    if (State.globe.dragActive) return;
    const rect = this.canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    this.hitTest(clickX, clickY);
  }

  hitTest(x, y) {
    for (let i = 0; i < this.projectedPolys.length; i++) {
      const poly = this.projectedPolys[i];
      if (!poly.length) continue;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of poly) {
        minX = Math.min(minX, p.sx); maxX = Math.max(maxX, p.sx);
        minY = Math.min(minY, p.sy); maxY = Math.max(maxY, p.sy);
      }
      if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
        this.pulseRegion(i);
        break;
      }
    }
  }

  pulseRegion(index) {
    State.globe.pulseRegions.add(index);
    State.globe.pulseIntensity = 1;
    State.globe.pulsePhase = 0;
  }

  async onSearch(query) {
    const q = query.trim().toLowerCase();
    const badge = $('#globe-badge');
    if (badge) badge.textContent = q ? q.toUpperCase() : 'ALL TRADES';

    const skillSearch = $('#skill-search') || $('#filter-skill');
    if (skillSearch) { skillSearch.value = q; if (window.renderTalent) window.renderTalent(); }

    State.globe.pulseRegions.clear();
    if (q && this.TRADE_REGIONS[q]) {
      for (const idx of this.TRADE_REGIONS[q]) this.pulseRegion(idx);
    } else if (q) {
      Toast.info(`Searching for "${q}"...`);
      const results = await Geocoder.search(q);
      if (results.length) {
        const top = results[0];
        this.flyToLocation(top.lat, top.lon);
        Toast.success(`Found ${top.name.split(',')[0]}`);
      } else {
        Toast.error(`No results for "${q}"`);
      }
    }
    if (q) Toast.info(`Filtered: ${q}`);
  }

  flyToLocation(lat, lon) {
    const targetY = -lon * Math.PI / 180;
    const targetX = (90 - lat) * Math.PI / 180 - Math.PI / 2;
    State.globe.targetRotation = { x: targetX, y: targetY };
    State.globe.targetZoom = CONFIG.globe.maxZoom;
    State.globe.focusLocation = { lat, lon };
    State.globe.focusProgress = 1;
    setTimeout(() => {
      State.globe.targetZoom = CONFIG.globe.minZoom;
      State.globe.focusLocation = null;
    }, 3000);
  }

  onThemeChange() {
    // Theme changed - next frame will use new colors
  }

  resize() {
    const container = this.canvas.parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.floor(rect.width * dpr);
    this.height = Math.floor(rect.height * dpr);
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.logicalW = rect.width;
    this.logicalH = rect.height;
    this.centerX = this.logicalW / 2;
    this.centerY = this.logicalH / 2;
    this.radius = Math.min(this.logicalW, this.logicalH) * CONFIG.globe.globeRadius * State.globe.zoom;

    this.buildProjections();
  }

  buildProjections() {
    this.projectedPolys = this.WORLD_POLYGONS.map((poly, idx) => {
      const isNigeria = idx === this.NIGERIA_INDEX;
      return poly.map(([lon, lat]) => {
        const rotated = this.rotatePoint(lon, lat, State.globe.rotation.x, State.globe.rotation.y);
        const proj = this.project(rotated.x, rotated.y, rotated.z);
        return { ...proj, lon, lat, isNigeria };
      }).filter(p => p.visible);
    });
  }

  rotatePoint(lon, lat, rx, ry) {
    const phi = (90 - lat) * Math.PI / 180;
    const theta = lon * Math.PI / 180;
    let x = Math.sin(phi) * Math.cos(theta);
    let y = Math.cos(phi);
    let z = Math.sin(phi) * Math.sin(theta);

    const cosY = Math.cos(ry), sinY = Math.sin(ry);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    x = x1; z = z1;

    const cosX = Math.cos(rx), sinX = Math.sin(rx);
    const y1 = y * cosX - z * sinX;
    const z2 = y * sinX + z * cosX;
    y = y1; z = z2;

    return { x, y, z };
  }

  project(x, y, z) {
    const scale = this.radius / (2.5 + z * 1.5);
    return {
      sx: this.centerX + x * scale * 2.5,
      sy: this.centerY - y * scale * 2.5,
      z: z,
      visible: z > -0.2
    };
  }

  animate(t) {
    const dt = 1/60;
    State.globe.rotation.x = this.springs.rotationX.update(dt, State.globe.targetRotation.x);
    State.globe.rotation.y = this.springs.rotationY.update(dt, State.globe.targetRotation.y);
    State.globe.zoom = this.springs.zoom.update(dt, State.globe.targetZoom);

    if (!State.globe.dragActive && !this.reducedMotion) {
      State.globe.targetRotation.y += CONFIG.globe.autoRotateSpeed * 0.01;
    }

    State.globe.pulsePhase += 0.02;
    if (State.globe.pulsePhase > 1) State.globe.pulsePhase = 0;
    State.globe.pulseIntensity *= 0.98;
    if (State.globe.pulseIntensity < 0.01) State.globe.pulseIntensity = 0;

    if (State.globe.focusProgress > 0) {
      State.globe.focusProgress *= 0.985;
      if (State.globe.focusProgress < 0.01) State.globe.focusProgress = 0;
    }

    this.radius = Math.min(this.logicalW, this.logicalH) * CONFIG.globe.globeRadius * State.globe.zoom;
    this.buildProjections();
    this.draw();

    if (!this.reducedMotion) this.rafId = requestAnimationFrame(this.animate.bind(this));
  }

  draw() {
    const ctx = this.ctx;
    const w = this.logicalW;
    const h = this.logicalH;
    const isDark = State.theme === 'dark';

    ctx.clearRect(0, 0, w, h);

    // Outer glow
    const glowGrad = ctx.createRadialGradient(this.centerX, this.centerY, this.radius * 0.3, this.centerX, this.centerY, this.radius * 1.3);
    glowGrad.addColorStop(0, 'rgba(59, 130, 246, 0.08)');
    glowGrad.addColorStop(0.6, 'rgba(59, 130, 246, 0.03)');
    glowGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(this.centerX, this.centerY, this.radius * 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Ocean base
    ctx.fillStyle = isDark ? '#061426' : '#e0f2fe';
    ctx.beginPath();
    ctx.arc(this.centerX, this.centerY, this.radius * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // Ocean gradient
    const oceanGrad = ctx.createRadialGradient(this.centerX, this.centerY, 0, this.centerX, this.centerY, this.radius * 1.05);
    oceanGrad.addColorStop(0, isDark ? 'rgba(14, 165, 233, 0.08)' : 'rgba(59, 130, 246, 0.1)');
    oceanGrad.addColorStop(0.5, isDark ? 'rgba(14, 165, 233, 0.02)' : 'rgba(59, 130, 246, 0.03)');
    oceanGrad.addColorStop(1, isDark ? 'rgba(6, 20, 38, 0.5)' : 'rgba(226, 232, 240, 0.5)');
    ctx.fillStyle = oceanGrad;
    ctx.beginPath();
    ctx.arc(this.centerX, this.centerY, this.radius * 1.05, 0, Math.PI * 2);
    ctx.fill();

    this.drawWireframe();
    this.drawLand();
    if (State.globe.pulseIntensity > 0.01) this.drawPulses();
    this.drawNigeriaHighlight();
    if (State.globe.focusProgress > 0.01 && State.globe.focusLocation) this.drawFocusIndicator();
  }

  drawWireframe() {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.lineWidth = 0.5;

    for (let lat = -60; lat <= 60; lat += 15) {
      ctx.beginPath();
      let first = true;
      for (let lon = -180; lon <= 180; lon += 5) {
        const rotated = this.rotatePoint(lon, lat, State.globe.rotation.x, State.globe.rotation.y);
        const proj = this.project(rotated.x, rotated.y, rotated.z);
        if (proj.visible) {
          if (first) { ctx.moveTo(proj.sx, proj.sy); first = false; }
          else { ctx.lineTo(proj.sx, proj.sy); }
        } else if (!first) { first = true; }
      }
      ctx.stroke();
    }

    for (let lon = -150; lon <= 150; lon += 30) {
      ctx.beginPath();
      let first = true;
      for (let lat = -70; lat <= 70; lat += 5) {
        const rotated = this.rotatePoint(lon, lat, State.globe.rotation.x, State.globe.rotation.y);
        const proj = this.project(rotated.x, rotated.y, rotated.z);
        if (proj.visible) {
          if (first) { ctx.moveTo(proj.sx, proj.sy); first = false; }
          else { ctx.lineTo(proj.sx, proj.sy); }
        } else if (!first) { first = true; }
      }
      ctx.stroke();
    }
  }

  drawLand() {
    const ctx = this.ctx;
    const isDark = State.theme === 'dark';

    for (let i = 0; i < this.projectedPolys.length; i++) {
      const poly = this.projectedPolys[i];
      if (poly.length < 3) continue;

      const isNigeria = poly[0]?.isNigeria;
      const isPulsing = State.globe.pulseRegions.has(i);

      let fillColor, strokeColor, lineWidth;
      if (isNigeria) {
        fillColor = isDark ? 'rgba(251, 191, 36, 0.18)' : 'rgba(251, 191, 36, 0.12)';
        strokeColor = isDark ? 'rgba(251, 191, 36, 0.9)' : 'rgba(217, 119, 6, 0.9)';
        lineWidth = 2;
      } else if (isPulsing) {
        const alpha = 0.2 + State.globe.pulseIntensity * 0.4;
        fillColor = `rgba(34, 211, 238, ${alpha})`;
        strokeColor = `rgba(34, 211, 238, ${0.8})`;
        lineWidth = 1.5;
      } else {
        fillColor = isDark ? '#0f3d2e' : '#14532d';
        strokeColor = isDark ? 'rgba(20, 184, 166, 0.3)' : 'rgba(22, 163, 74, 0.3)';
        lineWidth = 0.8;
      }

      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.moveTo(poly[0].sx, poly[0].sy);
      for (let j = 1; j < poly.length; j++) ctx.lineTo(poly[j].sx, poly[j].sy);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(poly[0].sx, poly[0].sy);
      for (let j = 1; j < poly.length; j++) ctx.lineTo(poly[j].sx, poly[j].sy);
      ctx.closePath();
      ctx.stroke();
    }
  }

  drawPulses() {
    const ctx = this.ctx;
    for (const regionIdx of State.globe.pulseRegions) {
      if (regionIdx >= this.WORLD_POLYGONS.length) continue;
      const poly = this.WORLD_POLYGONS[regionIdx];
      if (!poly.length) continue;

      let cx = 0, cy = 0, count = 0;
      for (const [lon, lat] of poly) {
        const rotated = this.rotatePoint(lon, lat, State.globe.rotation.x, State.globe.rotation.y);
        const proj = this.project(rotated.x, rotated.y, rotated.z);
        if (proj.visible) { cx += proj.sx; cy += proj.sy; count++; }
      }
      if (!count) continue;
      cx /= count; cy /= count;

      const maxR = this.radius * 0.4;
      const currentR = maxR * (0.3 + 0.7 * State.globe.pulsePhase);

      ctx.strokeStyle = `rgba(34, 211, 238, ${(0.5 * (1 - State.globe.pulsePhase)).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, currentR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(34, 211, 238, ${(0.25 * (1 - State.globe.pulsePhase)).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, currentR * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawNigeriaHighlight() {
    const ctx = this.ctx;
    const poly = this.projectedPolys[this.NIGERIA_INDEX];
    if (!poly || poly.length < 3) return;

    let cx = 0, cy = 0;
    for (const p of poly) { cx += p.sx; cy += p.sy; }
    cx /= poly.length; cy /= poly.length;

    const t = Date.now() * 0.001;
    const ringR = this.radius * 0.2 + Math.sin(t * 1.2) * this.radius * 0.03;
    ctx.strokeStyle = `rgba(251, 191, 36, ${(0.4 + 0.2 * Math.sin(t * 1.2)).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(251, 191, 36, 0.95)';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NG', cx, cy - ringR - 10);
  }

  drawFocusIndicator() {
    const ctx = this.ctx;
    if (!State.globe.focusLocation) return;
    const { lat, lon } = State.globe.focusLocation;
    const rotated = this.rotatePoint(lon, lat, State.globe.rotation.x, State.globe.rotation.y);
    const proj = this.project(rotated.x, rotated.y, rotated.z);
    if (!proj.visible) return;

    const progress = State.globe.focusProgress;
    const ringR = this.radius * 0.15 * (1 + progress);
    ctx.strokeStyle = `rgba(59, 130, 246, ${(0.6 * progress).toFixed(3)})`;
    ctx.lineWidth = 3 * progress;
    ctx.beginPath();
    ctx.arc(proj.sx, proj.sy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    const crossSize = 16 * progress;
    ctx.strokeStyle = `rgba(59, 130, 246, ${(0.8 * progress).toFixed(3)})`;
    ctx.lineWidth = 2 * progress;
    ctx.beginPath();
    ctx.moveTo(proj.sx - crossSize, proj.sy);
    ctx.lineTo(proj.sx + crossSize, proj.sy);
    ctx.moveTo(proj.sx, proj.sy - crossSize);
    ctx.lineTo(proj.sx, proj.sy + crossSize);
    ctx.stroke();
  }

  stop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }
}

// ============================================================
// HERO MOTION BACKGROUND
// ============================================================
class HeroMotion {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.particles = [];
    this.rafId = null;
    this.resize();
    this.animate(0);
    window.addEventListener('resize', () => this.resize(), { passive: true });
  }

  resize() {
    const section = this.canvas.closest('section') || document.body;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = section.clientHeight || window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!this.particles.length) {
      this.particles = Array.from({ length: 80 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.6,
        vy: (Math.random() - 0.5) * 0.4,
        r: 1.5 + Math.random() * 2.5,
        opacity: 0.2 + Math.random() * 0.4
      }));
    }
  }

  animate(t) {
    const w = window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.ctx.clearRect(0, 0, w, h);

    for (let band = 0; band < 3; band++) {
      this.ctx.beginPath();
      for (let x = 0; x <= w; x += 20) {
        const y = h * (0.3 + band * 0.2)
          + Math.sin(x * 0.005 + t * 0.001 + band * 1.8) * 40
          + Math.cos(x * 0.01 - t * 0.0006) * 18;
        if (x === 0) this.ctx.moveTo(x, y);
        else this.ctx.lineTo(x, y);
      }
      this.ctx.strokeStyle = band === 1 ? 'rgba(34, 211, 238, 0.15)' : 'rgba(59, 130, 246, 0.1)';
      this.ctx.lineWidth = 1.5;
      this.ctx.stroke();
    }

    for (const p of this.particles) {
      if (!this.reduced) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = w; if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;
      }
      this.ctx.fillStyle = `rgba(147, 197, 253, ${p.opacity})`;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      this.ctx.fill();
    }

    if (!this.reduced) this.rafId = requestAnimationFrame(this.animate.bind(this));
  }
}

// ============================================================
// AUTH SYSTEM
// ============================================================
const Auth = {
  init() {
    this.restoreSession();
    this.bindForms();
    this.checkResetToken();
  },

  restoreSession() {
    State.token = localStorage.getItem('token');
    State.role = localStorage.getItem('role');
    State.user = {
      username: localStorage.getItem('username'),
      email: localStorage.getItem('email')
    };
    this.updateUIForAuth();
    if (State.token && State.role) {
      if (State.role === 'worker') {
        this.showScreen('worker-screen');
        this.loadWorkerProfile();
      } else {
        this.showScreen('client-screen');
        this.loadMarketplace();
      }
    } else {
      this.showScreen('auth-screen');
    }
  },

  checkResetToken() {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('reset');
    if (token) {
      window._resetToken = token;
      Modal.open('reset-modal');
      window.history.replaceState({}, '', window.location.pathname);
    }
  },

  bindForms() {
    // Register form
    const registerForm = $('#register-form form');
    if (registerForm) {
      registerForm.addEventListener('submit', e => { e.preventDefault(); this.handleRegister(); });
    }
    // Login form
    const loginForm = $('#login-form form');
    if (loginForm) {
      loginForm.addEventListener('submit', e => { e.preventDefault(); this.handleLogin(); });
    }
    // Forgot password
    const forgotForm = $('#forgot-modal form');
    if (forgotForm) {
      forgotForm.addEventListener('submit', e => { e.preventDefault(); this.handleForgotPassword(); });
    }
    // Reset password
    const resetForm = $('#reset-modal form');
    if (resetForm) {
      resetForm.addEventListener('submit', e => { e.preventDefault(); this.handleResetPassword(); });
    }
    // Delete account
    $('#delete-modal .btn-danger')?.addEventListener('click', () => this.handleDeleteAccount());
    // Save profile
    const profileForm = $('#profile-form form') || $('#profile-form');
    if (profileForm) {
      profileForm.addEventListener('submit', e => { e.preventDefault(); this.handleSaveProfile(); });
    }

    // Tab switching
    $$('.auth-tab').forEach(tab => {
      tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
    });
  },

  switchTab(tab) {
    const isLogin = tab === 'login';
    $('#login-form')?.classList.toggle('active', isLogin);
    $('#login-form')?.hidden = !isLogin;
    $('#register-form')?.classList.toggle('active', !isLogin);
    $('#register-form')?.hidden = isLogin;
    $('#tab-login')?.classList.toggle('active', isLogin);
    $('#tab-register')?.classList.toggle('active', !isLogin);
  },

  async handleRegister() {
    const username = $('#reg-username')?.value?.trim();
    const email = $('#reg-email')?.value?.trim();
    const password = $('#reg-password')?.value;
    const role = $('#reg-role')?.value;

    if (!username || !email || !password) return Toast.error('Please fill in all fields.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Toast.error('Please enter a valid email address.');
    if (password.length < 6) return Toast.error('Password must be at least 6 characters.');

    try {
      const data = await API.auth.register({ username, email, password, role });
      Toast.success(data.message);
      $('#login-username')!.value = username;
      this.switchTab('login');
    } catch (err) { Toast.error(err.message); }
  },

  async handleLogin() {
    const username = $('#login-username')?.value?.trim();
    const password = $('#login-password')?.value;
    if (!username || !password) return Toast.error('Please enter your credentials.');

    try {
      const data = await API.auth.login({ username, password });
      if (data.token) {
        State.token = data.token;
        State.role = data.role;
        State.user = { username: data.username || username, email: data.email };
        localStorage.setItem('token', data.token);
        localStorage.setItem('role', data.role);
        localStorage.setItem('username', data.username || username);
        localStorage.setItem('email', data.email || '');
        this.updateUIForAuth();
        if (data.role === 'worker') {
          this.showScreen('worker-screen');
          this.loadWorkerProfile();
        } else {
          this.showScreen('client-screen');
          this.loadMarketplace();
        }
      } else {
        Toast.error(data.error || 'Login failed.');
      }
    } catch (err) { Toast.error('Connection failed. Please try again.'); }
  },

  handleLogout() {
    localStorage.clear();
    State.token = State.role = State.user = null;
    this.updateUIForAuth();
    this.showScreen('auth-screen');
    $('#login-username')!.value = '';
    $('#login-password')!.value = '';
    Toast.info('You have been logged out.');
  },

  async handleForgotPassword() {
    const email = $('#forgot-email')?.value?.trim();
    if (!email) return Toast.error('Please enter your email address.');
    try {
      const data = await API.auth.forgotPassword(email);
      Modal.close('forgot-modal');
      Toast.success(data.message);
    } catch (err) { Toast.error(err.message); }
  },

  async handleResetPassword() {
    const newPassword = $('#reset-new-password')?.value;
    const confirmPassword = $('#reset-confirm-password')?.value;
    if (!newPassword || !confirmPassword) return Toast.error('Please fill in both fields.');
    if (newPassword.length < 6) return Toast.error('Password must be at least 6 characters.');
    if (newPassword !== confirmPassword) return Toast.error('Passwords do not match.');

    try {
      const data = await API.auth.resetPassword(window._resetToken, newPassword);
      Modal.close('reset-modal');
      Toast.success(data.message);
      window._resetToken = null;
      this.switchTab('login');
    } catch (err) { Toast.error(err.message); }
  },

  async handleDeleteAccount() {
    const input = $('#delete-confirm-input')?.value?.trim();
    if (input !== 'DELETE') return Toast.error('Type DELETE exactly to confirm.');

    try {
      const data = await API.auth.deleteAccount();
      Modal.close('delete-modal');
      Toast.success(data.message);
      setTimeout(() => this.handleLogout(), 1500);
    } catch (err) { Toast.error(err.message); }
  },

  async loadWorkerProfile() {
    try {
      const data = await API.workers.getMe();
      if (data && !data.profileMissing) {
        $('#w-name')!.value = data.name || '';
        $('#w-title')!.value = data.title || '';
        $('#w-skills')!.value = data.skills ? data.skills.join(', ') : '';
        $('#w-rate')!.value = data.rate || '';
        $('#w-bio')!.value = data.bio || '';
      }
    } catch (e) { console.warn('Failed to load profile:', e); }
  },

  async handleSaveProfile() {
    const profile = {
      name: $('#w-name')?.value?.trim(),
      title: $('#w-title')?.value?.trim(),
      skills: $('#w-skills')?.value?.trim(),
      rate: $('#w-rate')?.value,
      bio: $('#w-bio')?.value?.trim()
    };
    if (!profile.name || !profile.skills || !profile.rate) {
      return Toast.error('Display name, skills, and hourly rate are required.');
    }
    try {
      const data = await API.workers.save(profile);
      Toast.success(data.message || 'Profile saved!');
    } catch (err) { Toast.error(err.message); }
  },

  async loadMarketplace() {
    if (window.loadLiveTalent) window.loadLiveTalent();
  },

  updateUIForAuth() {
    this.renderNavigation();
  },

  renderNavigation() {
    const nav = $('#nav-links');
    const mobileNav = $('#mobile-drawer-nav');
    if (!nav && !mobileNav) return;

    let navHTML = '';
    if (State.token && State.role) {
      navHTML = `
        <div class="nav-buttons-group" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="user-badge" style="font-size:13px;color:var(--color-text-secondary);">Hi, <strong>${esc(State.user?.username || 'User')}</strong></span>
          ${State.role === 'client' ? `<button class="btn btn-secondary nav-action" onclick="Auth.showScreen('client-screen'); Auth.loadMarketplace()" style="font-size:13px;padding:8px 16px;">Find Trades</button>` : ''}
          ${State.role === 'worker' ? `<button class="btn btn-secondary nav-action" onclick="Auth.showScreen('worker-screen'); Auth.loadWorkerProfile()" style="font-size:13px;padding:8px 16px;">My Profile</button>` : ''}
          <button class="btn btn-danger nav-action" onclick="Auth.handleLogout()" style="font-size:13px;padding:8px 16px;">Logout</button>
        </div>
      `;
    } else {
      navHTML = `<button class="btn btn-secondary" onclick="Auth.showScreen('auth-screen')" style="font-size:13px;padding:8px 16px;">Login/Join</button>`;
    }

    if (nav) nav.innerHTML = navHTML;
    if (mobileNav) mobileNav.innerHTML = navHTML.replace('nav-buttons-group', '').replace(/style="[^"]*"/g, '');
  },

  showScreen(screenId) {
    $$('.screen').forEach(s => {
      s.classList.remove('visible');
      s.classList.add('page-exit');
    });
    const target = $(`#${screenId}`);
    if (target) {
      target.classList.add('visible', 'page-enter');
      target.addEventListener('animationend', () => target.classList.remove('page-enter'), { once: true });
    }
    this.renderNavigation();

    // Globe control
    if (window.Globe && window.Globe.instances) {
      window.Globe.instances.forEach(g => {
        if (screenId === 'auth-screen') g.animate(0);
        else g.stop();
      });
    }
  }
};

// ============================================================
// MARKETPLACE / DIRECTORY
// ============================================================
const Marketplace = {
  talent: null,
  init() {
    this.bindFilters();
    this.loadLiveTalent();
  },
  bindFilters() {
    const skillSearch = $('#skill-search') || $('#filter-skill');
    const locationSearch = $('#filter-location');
    const rateSlider = $('#rate-slider') || $('#filter-rate');
    const rateDisplay = $('#rate-display') || $('#filter-rate-display');
    const resetBtn = $('#reset-filters-btn') || $('#reset-client-filters');

    skillSearch?.addEventListener('input', () => this.render());
    locationSearch?.addEventListener('input', () => this.render());
    rateSlider?.addEventListener('input', () => this.render());
    resetBtn?.addEventListener('click', () => {
      skillSearch && (skillSearch.value = '');
      locationSearch && (locationSearch.value = '');
      rateSlider && (rateSlider.value = rateSlider.max);
      this.render();
    });
  },
  async loadLiveTalent() {
    const apiLine = $('#api-line');
    try {
      const res = await fetch(`${CONFIG.apiBase}/workers`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data) && data.length) {
        this.talent = data;
        if (apiLine) apiLine.textContent = `GET /api/workers · ${data.length} live profiles`;
      } else if (apiLine) {
        apiLine.textContent = `GET /api/workers · showing local trade preview`;
      }
    } catch {
      if (apiLine) apiLine.textContent = `GET /api/workers · preview trade directory active`;
    }
    this.render();
  },
  render() {
    const skillSearch = $('#skill-search') || $('#filter-skill');
    const locationSearch = $('#filter-location');
    const rateSlider = $('#rate-slider') || $('#filter-rate');
    const rateDisplay = $('#rate-display') || $('#filter-rate-display');
    const talentGrid = $('#talent-grid') || $('#worker-grid');
    const talentEmpty = $('#talent-empty') || $('#worker-empty');

    const q = skillSearch?.value?.trim()?.toLowerCase() || '';
    const loc = locationSearch?.value?.trim()?.toLowerCase() || '';
    const maxRate = Number(rateSlider?.value) || 25000;
    const sliderMax = Number(rateSlider?.max) || 25000;
    if (rateDisplay) rateDisplay.textContent = maxRate >= sliderMax ? 'Any rate' : `Up to ₦${maxRate.toLocaleString()}/hr`;

    const list = Array.isArray(this.talent) ? this.talent : this.getFallbackTalent();
    const filtered = list.filter(w => {
      const rate = Number(w.rate) || 0;
      const matchesRate = maxRate >= sliderMax || rate <= maxRate;
      const hay = `${w.name || ''} ${w.title || ''} ${w.bio || ''} ${(w.skills || []).join(' ')}`.toLowerCase();
      return matchesRate && (!q || hay.includes(q)) && (!loc || hay.includes(loc));
    });

    if (!filtered.length) {
      talentGrid && (talentGrid.innerHTML = '');
      talentEmpty?.classList.remove('hidden');
      return;
    }
    talentEmpty?.classList.add('hidden');
    if (talentGrid) talentGrid.innerHTML = filtered.map(w => this.renderCard(w, q)).join('');
  },
  getFallbackTalent() {
    return [
      { name: 'Sadiq Abdullahi', title: 'Master Plumber & Pipefitter', rate: 6500, skills: ['Plumbing', 'PPR Piping', 'Drainage'], bio: 'Borehole lines, bathroom fittings, and leak diagnostics across Abuja.' },
      { name: 'Gbenga Ajayi', title: 'Cabinetmaker & Carpenter', rate: 7500, skills: ['Carpentry', 'Wardrobes', 'Roofing'], bio: 'Custom doors, kitchen units, and timber framing in Lagos.' },
      { name: 'Ngozi Eze', title: 'Licensed Electrician', rate: 9000, skills: ['Electrical', 'Inverters', 'Rewiring'], bio: 'Distribution boards, solar/inverter changeovers, and fault tracing.' },
      { name: 'Haruna Danjuma', title: 'Welder & Metal Fabricator', rate: 8000, skills: ['Welding', 'Gates', 'Burglar Proof'], bio: 'Heavy steel gates, railings, and structural fabrication.' },
      { name: 'Kelechi Nwosu', title: 'AC & Refrigeration Technician', rate: 7000, skills: ['HVAC', 'Split AC', 'Gas Refill'], bio: 'Commercial and residential cooling installation and servicing.' },
      { name: 'Yusuf Garba', title: 'Mason & Tiler', rate: 6000, skills: ['Masonry', 'Tiling', 'Plastering'], bio: 'Floor/wall tiling, blockwork, and exterior rendering.' },
      { name: 'Femi Balogun', title: 'Interior & Exterior Painter', rate: 5500, skills: ['Painting', 'Screeding', 'Textured Coat'], bio: 'Surface prep, POP finishing, and weatherproof coatings.' },
      { name: 'Emeka Obi', title: 'Generator Mechanic', rate: 8500, skills: ['Generators', 'Alternators', 'Diagnostics'], bio: 'Diesel and petrol genset servicing, AVR repairs, and tune-ups.' }
    ];
  },
  renderCard(w, query) {
    const skills = Array.isArray(w.skills) ? w.skills : [];
    const queryParam = encodeURIComponent(query || skills[0] || '');
    return `
      <article class="card card-interactive talent-card stagger">
        <div class="talent-card-header">
          <h3 class="talent-name">${esc(w.name)}</h3>
          <span class="talent-rate">₦${Number(w.rate || 0).toLocaleString()}/hr</span>
        </div>
        <p class="talent-title">${esc(w.title || 'Tradesperson')}</p>
        <p class="talent-bio">${esc(w.bio || 'Local Go-Work tradesperson.')}</p>
        <div class="talent-skills">
          ${skills.slice(0, 4).map(s => `<span class="skill-tag">${esc(s)}</span>`).join('')}
        </div>
        <div class="talent-footer">
          <a href="app.html?skill=${queryParam}#login" class="btn btn-primary btn-block talent-btn">View Profile</a>
        </div>
      </article>
    `;
  }
};

// ============================================================
// TRACK TABS
// ============================================================
const TrackTabs = {
  init() {
    $('#toggle-clients')?.addEventListener('click', () => this.switch('clients'));
    $('#toggle-freelancers')?.addEventListener('click', () => this.switch('freelancers'));
  },
  switch(track) {
    const isClients = track === 'clients';
    $('#track-clients')?.classList.toggle('active', isClients);
    $('#track-freelancers')?.classList.toggle('active', !isClients);
    $('#toggle-clients')!.className = isClients
      ? 'track-tab active'
      : 'track-tab';
    $('#toggle-freelancers')!.className = !isClients
      ? 'track-tab active'
      : 'track-tab';
  }
};

// ============================================================
// MOBILE NAV
// ============================================================
const MobileNav = {
  init() {
    $('#mobile-menu-btn')?.addEventListener('click', () => this.toggle());
    $$('.mobile-drawer-link').forEach(link => link.addEventListener('click', () => this.close()));
    $('#mobile-drawer-overlay')?.addEventListener('click', () => this.close());
  },
  toggle() {
    const drawer = $('#mobile-drawer');
    const overlay = $('#mobile-drawer-overlay');
    const isOpen = drawer?.classList.toggle('open');
    overlay?.classList.toggle('open', isOpen);
    document.body.style.overflow = isOpen ? 'hidden' : '';
  },
  close() {
    $('#mobile-drawer')?.classList.remove('open');
    $('#mobile-drawer-overlay')?.classList.remove('open');
    document.body.style.overflow = '';
  }
};

// ============================================================
// SCROLL REVEAL
// ============================================================
const ScrollReveal = {
  observer: null,
  init() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $$('.reveal-on-scroll').forEach(el => el.classList.add('revealed'));
      return;
    }
    this.observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          this.observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

    $$('.reveal-on-scroll').forEach(el => this.observer.observe(el));
  }
};

// ============================================================
// MAIN APP CONTROLLER
// ============================================================
const App = {
  init() {
    Theme.init();
    Toast.init();
    // Initialize globes
    window.Globe = { instances: [] };
    new GlobeEngine('world-globe');
    new GlobeEngine('auth-globe-canvas');
    new HeroMotion('motion-bg');
    Auth.init();
    Marketplace.init();
    TrackTabs.init();
    MobileNav.init();
    ScrollReveal.init();

    // Expose globals for inline handlers
    window.Auth = Auth;
    window.Modal = Modal;
    window.Toast = Toast;
    window.TrackTabs = TrackTabs;
    window.Marketplace = Marketplace;
    window.renderTalent = () => Marketplace.render();
    window.loadLiveTalent = () => Marketplace.loadLiveTalent();
    window.showScreen = (id) => Auth.showScreen(id);
    window.switchTab = (tab) => Auth.switchTab(tab);
    window.switchTrack = (track) => TrackTabs.switch(track);
    window.handleLogin = () => Auth.handleLogin();
    window.handleRegister = () => Auth.handleRegister();
    window.handleLogout = () => Auth.handleLogout();
    window.handleForgotPassword = () => Auth.handleForgotPassword();
    window.handleResetPassword = () => Auth.handleResetPassword();
    window.handleDeleteAccount = () => Auth.handleDeleteAccount();
    window.handleSaveProfile = () => Auth.handleSaveProfile();
    window.loadWorkerDashboardData = () => Auth.loadWorkerProfile();
    window.openForgotModal = () => Modal.open('forgot-modal');
    window.closeForgotModal = () => Modal.close('forgot-modal');
    window.showRouteToast = (msg) => Toast.info(msg);
  }
};

// Auto-init
document.addEventListener('DOMContentLoaded', () => App.init());