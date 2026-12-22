/* ============================================================
   GO-WORK API CLIENT — Frontend wrapper for backend API
   Used by app.html for all server communication
   ============================================================ */

const API_BASE = 'https://gowork-backend-jb8p.onrender.com/api';

function getAuthHeaders() {
    const token = localStorage.getItem('token');
    return {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : ''
    };
}

async function handleResponse(res) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const err = new Error(data.error || `HTTP ${res.status}`);
        err.status = res.status;
        err.data = data;
        throw err;
    }
    return data;
}

// ─── AUTH ──────────────────────────────────────────────
async function registerUser(username, email, password, role) {
    const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password, role })
    });
    return handleResponse(res);
}

async function loginUser(username, password) {
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    return handleResponse(res);
}

async function forgotPassword(email) {
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
    });
    return handleResponse(res);
}

async function resetPassword(token, newPassword) {
    const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword })
    });
    return handleResponse(res);
}

async function deleteAccountPermanently() {
    const res = await fetch(`${API_BASE}/auth/delete-account`, {
        method: 'DELETE',
        headers: getAuthHeaders()
    });
    return handleResponse(res);
}

async function getCurrentUser() {
    const res = await fetch(`${API_BASE}/auth/me`, {
        method: 'GET',
        headers: getAuthHeaders()
    });
    return handleResponse(res);
}

// ─── WORKERS ───────────────────────────────────────────
async function getWorkers(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE}/workers${query ? '?' + query : ''}`, {
        method: 'GET',
        headers: getAuthHeaders()
    });
    return handleResponse(res);
}

async function getMyProfile() {
    const res = await fetch(`${API_BASE}/workers/me`, {
        method: 'GET',
        headers: getAuthHeaders()
    });
    return handleResponse(res);
}

async function getWorkerById(id) {
    const res = await fetch(`${API_BASE}/workers/${id}`, {
        method: 'GET',
        headers: getAuthHeaders()
    });
    return handleResponse(res);
}

async function saveProfile(profileData) {
    const res = await fetch(`${API_BASE}/workers`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(profileData)
    });
    return handleResponse(res);
}

async function updateProfile(id, profileData) {
    const res = await fetch(`${API_BASE}/workers/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(profileData)
    });
    return handleResponse(res);
}

async function deleteMyProfile() {
    const res = await fetch(`${API_BASE}/workers/me`, {
        method: 'DELETE',
        headers: getAuthHeaders()
    });
    return handleResponse(res);
}

// ─── HEALTH ────────────────────────────────────────────
async function checkHealth() {
    const res = await fetch(`${API_BASE}/health`);
    return handleResponse(res);
}

// Export for global use
window.API = {
    registerUser,
    loginUser,
    forgotPassword,
    resetPassword,
    deleteAccountPermanently,
    getCurrentUser,
    getWorkers,
    getMyProfile,
    getWorkerById,
    saveProfile,
    updateProfile,
    deleteMyProfile,
    checkHealth
};

// Backward compatibility for inline scripts
window.registerUser = registerUser;
window.loginUser = loginUser;
window.forgotPassword = forgotPassword;
window.resetPassword = resetPassword;
window.deleteAccountPermanently = deleteAccountPermanently;
window.getWorkers = getWorkers;
window.getMyProfile = getMyProfile;
window.saveProfile = saveProfile;