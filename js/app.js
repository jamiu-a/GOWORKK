/* ============================================================
   GO-WORK APPLICATION CORE — Complete Feature Set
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
      return API.request(`/workers${q ? '?' + q : ''});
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
    window.Globe = { instances: [] };
    new GlobeEngine('world-globe');
    new GlobeEngine('auth-globe-canvas');
    new HeroMotion('motion-bg');
    Auth.init();
    Marketplace.init();
    TrackTabs.init();
    MobileNav.init();
    ScrollReveal.init();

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