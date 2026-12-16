// Frontend API Service for Supabase Backend with Persistent JWT Auth & Expiry Handling

// Dynamically detect local vs production (Vercel) environment
const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const isFileProtocol = window.location.protocol === 'file:';
const API_BASE_URL = (isFileProtocol || (isLocalHost && window.location.port && window.location.port !== '5000'))
  ? 'http://localhost:5000/api'
  : '/api';

// Centralized Token & Session Manager (supports Remember Me persistence until JWT expires)
const authSession = {
  parseJwtPayload(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      return JSON.parse(atob(padded));
    } catch (e) {
      return null;
    }
  },

  isTokenExpired(token) {
    if (!token) return true;
    const payload = this.parseJwtPayload(token);
    if (payload && typeof payload.exp === 'number') {
      return payload.exp * 1000 <= Date.now();
    }
    const storedExpiry = localStorage.getItem('tokenExpiresAt') || sessionStorage.getItem('tokenExpiresAt');
    if (storedExpiry) {
      return Number(storedExpiry) <= Date.now();
    }
    // Reject malformed non-JWT tokens unless explicitly local fallback
    return !token.startsWith('local-token-');
  },

  getStorage() {
    if (localStorage.getItem('token')) return localStorage;
    if (sessionStorage.getItem('token')) return sessionStorage;
    return localStorage;
  },

  getToken() {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    if (!token) return null;
    if (this.isTokenExpired(token)) {
      this.clearSession();
      return null;
    }
    return token;
  },

  getUser() {
    const raw = localStorage.getItem('currentUser') || sessionStorage.getItem('currentUser');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  },

  saveSession(token, user, remember = true, expiresAt = null) {
    this.clearSession();
    const target = remember ? localStorage : sessionStorage;
    target.setItem('token', token);
    if (user) {
      target.setItem('currentUser', JSON.stringify(user));
    }
    const payload = this.parseJwtPayload(token);
    const expMs = expiresAt || (payload && payload.exp ? payload.exp * 1000 : null);
    if (expMs) {
      target.setItem('tokenExpiresAt', String(expMs));
    }
  },

  clearSession() {
    ['token', 'currentUser', 'tokenExpiresAt'].forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
  },

  handleUnauthorized() {
    this.clearSession();
    if (!window.location.pathname.endsWith('login.html')) {
      window.location.replace('login.html?expired=1');
    }
  },

  async verifySession() {
    const token = this.getToken();
    if (!token) return false;
    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        headers: getAuthHeaders(false)
      });
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.user) {
          const storage = this.getStorage();
          storage.setItem('currentUser', JSON.stringify(result.user));
          if (result.expiresAt) {
            storage.setItem('tokenExpiresAt', String(result.expiresAt));
          }
        }
        return true;
      }
      if (response.status === 401) {
        this.handleUnauthorized();
        return false;
      }
      return true;
    } catch (err) {
      // Keep valid non-expired token if server is temporarily unreachable
      return true;
    }
  }
};

// Helper to get authorization headers with JWT Bearer token
function getAuthHeaders(includeContentType = true) {
  const token = authSession.getToken();
  const headers = {};
  if (includeContentType) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// Helper to get user-specific storage key to prevent data mixing between accounts
function getTasksStorageKey() {
  const user = authSession.getUser();
  if (user) {
    const userId = user.id || user._id;
    if (userId) return `today_seeds_tasks_${userId}`;
  }
  return 'today_seeds_tasks';
}

const api = {
  // Fetch all tasks for logged in user
  async getTasks() {
    const storageKey = getTasksStorageKey();
    try {
      const response = await fetch(`${API_BASE_URL}/tasks`, {
        headers: getAuthHeaders(false)
      });
      if (response.ok) {
        const result = await response.json();
        if (Array.isArray(result.data)) {
          localStorage.setItem(storageKey, JSON.stringify(result.data));
          return result.data;
        }
      } else if (response.status === 401) {
        authSession.handleUnauthorized();
        return [];
      }
    } catch (err) {
      console.warn('Backend API offline, using localStorage fallback');
    }
    const stored = localStorage.getItem(storageKey);
    return stored ? JSON.parse(stored) : [];
  },

  // Create new task
  async createTask(taskData) {
    const storageKey = getTasksStorageKey();
    let createdTask = null;
    try {
      const response = await fetch(`${API_BASE_URL}/tasks`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify(taskData)
      });
      if (response.ok) {
        const result = await response.json();
        createdTask = result.data;
      } else if (response.status === 401) {
        authSession.handleUnauthorized();
        return null;
      }
    } catch (err) {
      console.warn('Backend API offline, saving locally');
    }

    const stored = localStorage.getItem(storageKey);
    const tasks = stored ? JSON.parse(stored) : [];
    const item = createdTask || { id: Date.now(), ...taskData, completed: false };
    tasks.push(item);
    localStorage.setItem(storageKey, JSON.stringify(tasks));
    return item;
  },

  // Update task status or details
  async updateTask(id, updateData) {
    const storageKey = getTasksStorageKey();
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify(updateData)
      });
      if (response.status === 401) {
        authSession.handleUnauthorized();
        return;
      }
    } catch (err) {
      console.warn('Backend API offline, updating locally');
    }

    const stored = localStorage.getItem(storageKey);
    let tasks = stored ? JSON.parse(stored) : [];
    tasks = tasks.map(t => ((t._id === id || t.id === id) ? { ...t, ...updateData } : t));
    localStorage.setItem(storageKey, JSON.stringify(tasks));
  },

  // Delete task
  async deleteTask(id) {
    const storageKey = getTasksStorageKey();
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(false)
      });
      if (response.status === 401) {
        authSession.handleUnauthorized();
        return;
      }
    } catch (err) {
      console.warn('Backend API offline, deleting locally');
    }

    const stored = localStorage.getItem(storageKey);
    let tasks = stored ? JSON.parse(stored) : [];
    tasks = tasks.filter(t => t._id !== id && t.id !== id);
    localStorage.setItem(storageKey, JSON.stringify(tasks));
  },

  // Register user
  async register(name, email, password) {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });
      const text = await response.text();
      try {
        return JSON.parse(text);
      } catch {
        return { success: false, error: `Server error (${response.status})` };
      }
    } catch (err) {
      return { success: false, error: 'Cannot connect to auth server' };
    }
  },

  // Login user
  async login(email, password, rememberMe = true) {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, rememberMe })
      });
      const text = await response.text();
      try {
        return JSON.parse(text);
      } catch {
        return { success: false, error: `Server error (${response.status})` };
      }
    } catch (err) {
      return { success: false, error: 'Cannot connect to auth server' };
    }
  }
};

window.authSession = authSession;
window.api = api;
