/**
 * Go-Work API Client
 * Handles all communication with the Go-Work backend
 */

const API_BASE = 'https://gowork-backend-jb8p.onrender.com/api';

// Helper to get auth header
function getAuthHeader() {
    const token = localStorage.getItem('token');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
}

// Generic fetch wrapper with error handling
async function fetchAPI(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const config = {
        headers: {
            'Content-Type': 'application/json',
            ...getAuthHeader(),
            ...options.headers
        },
        ...options
    };

    if (config.body && typeof config.body === 'object') {
        config.body = JSON.stringify(config.body);
    }

    try {
        const response = await fetch(url, config);
        const data = await response.json();

        if (!response.ok) {
            return { error: data.error || `Request failed with status ${response.status}` };
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        return { error: 'Network error. Please check your connection.' };
    }
}

/**
 * Authentication APIs
 */

// Register a new user
export async function registerUser(username, email, password, role) {
    return fetchAPI('/auth/register', {
        method: 'POST',
        body: { username, email, password, role }
    });
}

// Login user
export async function loginUser(username, password) {
    return fetchAPI('/auth/login', {
        method: 'POST',
        body: { username, password }
    });
}

// Forgot password - request reset email
export async function forgotPassword(email) {
    return fetchAPI('/auth/forgot-password', {
        method: 'POST',
        body: { email }
    });
}

// Reset password with token
export async function resetPassword(token, newPassword) {
    return fetchAPI('/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword }
    });
}

// Delete account permanently
export async function deleteAccountPermanently() {
    return fetchAPI('/auth/delete-account', {
        method: 'DELETE'
    });
}

/**
 * Worker Profile APIs
 */

// Get all workers (with optional filters)
export async function getWorkers(skill = '', maxRate = '') {
    const params = new URLSearchParams();
    if (skill) params.append('skill', skill);
    if (maxRate) params.append('maxRate', maxRate);

    const query = params.toString() ? `?${params.toString()}` : '';
    return fetchAPI(`/workers${query}`);
}

// Get current user's worker profile
export async function getMyProfile() {
    return fetchAPI('/workers/me');
}

// Save/update worker profile
export async function saveProfile(profile) {
    return fetchAPI('/workers', {
        method: 'POST',
        body: profile
    });
}