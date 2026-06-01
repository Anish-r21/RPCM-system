/**
 * ============================================================
 * RPCMS - Centralized API Client & Utilities
 * ============================================================
 * Provides a unified fetch wrapper, toast notifications,
 * authentication helpers, and common utility functions.
 */

// If the frontend is served from a different host (e.g. GitHub.dev preview),
// use an absolute backend URL so API calls reach the local server. When the
// app is served from the same origin as the backend, keep using the relative
// `/api` base.
const API_BASE = (function() {
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  return isLocal ? '/api' : 'http://localhost:3000/api';
})();

// ────────────────────────────────────────────────────────────
// Core API Request Function
// ────────────────────────────────────────────────────────────

/**
 * Makes an authenticated API request with JSON defaults.
 * Automatically handles 401 redirects and error parsing.
 *
 * @param {string} endpoint - API endpoint (e.g. '/auth/login')
 * @param {object} options  - Fetch options (method, body, headers, etc.)
 * @returns {Promise<object>} Parsed JSON response
 */
async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;

  // Detect if we're sending FormData (multipart)
  const isFormData = options.body instanceof FormData;

  // Default headers for JSON requests — skip Content-Type for FormData
  // so the browser auto-sets multipart/form-data with the correct boundary
  const defaultHeaders = isFormData ? {} : { 'Content-Type': 'application/json' };

  // Merge headers
  // Use 'same-origin' when calling a relative API on the same host. If the
  // API_BASE is absolute (cross-origin), use 'include' so cookies are sent.
  const isCrossOrigin = API_BASE.startsWith('http');
  const config = {
    credentials: isCrossOrigin ? 'include' : 'same-origin', // send session cookies
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  // If body is a plain object (not FormData), stringify it
  if (config.body && typeof config.body === 'object' && !isFormData) {
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(url, config);

    // 401 Unauthorized → redirect to login (but NOT if already on login/register page)
    if (response.status === 401) {
      const currentPage = window.location.pathname;
      const isAuthPage = currentPage === '/' || currentPage === '/index.html' || currentPage === '/register.html';
      if (!isAuthPage) {
        window.location.href = '/index.html';
        return;
      }
      // On auth pages, just throw so the caller can handle it
      throw new Error('Not authenticated');
    }

    // Try to parse JSON body (some responses may be empty)
    let data;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = {};
    }

    // Non-OK responses → throw with server message
    if (!response.ok) {
      const errorMsg = data.message || data.error || `Request failed with status ${response.status}`;
      throw new Error(errorMsg);
    }

    return data;
  } catch (error) {
    // Re-throw so callers can catch
    throw error;
  }
}

// ────────────────────────────────────────────────────────────
// Convenience Methods
// ────────────────────────────────────────────────────────────

const api = {
  /**
   * GET request
   */
  get(endpoint) {
    return apiRequest(endpoint, { method: 'GET' });
  },

  /**
   * POST request with JSON body
   */
  post(endpoint, data) {
    return apiRequest(endpoint, {
      method: 'POST',
      body: data,
    });
  },

  /**
   * PUT request with JSON body
   */
  put(endpoint, data) {
    return apiRequest(endpoint, {
      method: 'PUT',
      body: data,
    });
  },

  /**
   * PATCH request with JSON body
   */
  patch(endpoint, data) {
    return apiRequest(endpoint, {
      method: 'PATCH',
      body: data,
    });
  },

  /**
   * DELETE request
   */
  delete(endpoint) {
    return apiRequest(endpoint, { method: 'DELETE' });
  },

  /**
   * POST request with FormData (file uploads).
   * Content-Type is NOT set so the browser adds the multipart boundary.
   */
  postFormData(endpoint, formData) {
    return apiRequest(endpoint, {
      method: 'POST',
      body: formData,
      headers: {}, // clear default Content-Type
    });
  },
};

// ────────────────────────────────────────────────────────────
// Toast Notifications
// ────────────────────────────────────────────────────────────

/**
 * Displays a temporary toast notification.
 *
 * @param {string} message - Text to display
 * @param {string} type    - 'success' | 'error' | 'info' | 'warning'
 */
function showToast(message, type = 'info') {
  // Create or find toast container
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.style.cssText = `
      position: fixed;
      top: 24px;
      right: 24px;
      z-index: 10000;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: none;
    `;
    document.body.appendChild(container);
  }

  // Icon map
  const icons = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ',
  };

  // Create toast element
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.style.cssText = `
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 20px;
    border-radius: 10px;
    color: #fff;
    font-size: 14px;
    font-family: 'Inter', sans-serif;
    box-shadow: 0 8px 32px rgba(0,0,0,0.25);
    backdrop-filter: blur(12px);
    animation: toastSlideIn 0.35s cubic-bezier(0.21,1.02,0.73,1) forwards;
    opacity: 0;
    transform: translateX(40px);
    max-width: 380px;
    word-break: break-word;
  `;

  // Colors per type
  const bgColors = {
    success: 'linear-gradient(135deg, #10b981, #059669)',
    error: 'linear-gradient(135deg, #ef4444, #dc2626)',
    warning: 'linear-gradient(135deg, #f59e0b, #d97706)',
    info: 'linear-gradient(135deg, #3b82f6, #2563eb)',
  };
  toast.style.background = bgColors[type] || bgColors.info;

  toast.innerHTML = `
    <span style="font-size:18px;flex-shrink:0;">${icons[type] || icons.info}</span>
    <span>${message}</span>
  `;

  container.appendChild(toast);

  // Inject keyframes if not already present
  if (!document.getElementById('toast-keyframes')) {
    const style = document.createElement('style');
    style.id = 'toast-keyframes';
    style.textContent = `
      @keyframes toastSlideIn {
        to { opacity: 1; transform: translateX(0); }
      }
      @keyframes toastSlideOut {
        to { opacity: 0; transform: translateX(40px); }
      }
    `;
    document.head.appendChild(style);
  }

  // Auto-remove after 3 seconds
  setTimeout(() => {
    toast.style.animation = 'toastSlideOut 0.3s ease forwards';
    toast.addEventListener('animationend', () => toast.remove());
  }, 3000);
}

// ────────────────────────────────────────────────────────────
// Authentication Helpers
// ────────────────────────────────────────────────────────────

/**
 * Checks if the current user is authenticated.
 * Returns the user object or redirects to login.
 */
async function checkAuth() {
  try {
    const data = await api.get('/auth/me');
    return data.user || data;
  } catch (err) {
    // Only redirect if we're NOT already on the login/register page
    const currentPage = window.location.pathname;
    const isAuthPage = currentPage === '/' || currentPage === '/index.html' || currentPage === '/register.html';
    if (!isAuthPage) {
      window.location.href = '/index.html';
    }
    return null;
  }
}

/**
 * Logs the current user out and redirects to login page.
 */
async function logout() {
  try {
    await api.post('/auth/logout');
  } catch (e) {
    // Even if logout API fails, redirect anyway
  }
  window.location.href = '/index.html';
}

// ────────────────────────────────────────────────────────────
// Utility Functions
// ────────────────────────────────────────────────────────────

/**
 * Formats a date string into a human-readable format.
 * @param {string} dateString - ISO date string
 * @returns {string} Formatted date (e.g. "Jan 15, 2026")
 */
function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Returns a debounced version of the given function.
 * @param {Function} fn    - Function to debounce
 * @param {number}   delay - Delay in milliseconds
 * @returns {Function}
 */
function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * Shows a loading spinner inside a container element.
 */
function showLoading(container) {
  if (typeof container === 'string') {
    container = document.getElementById(container);
  }
  if (!container) return;
  container.innerHTML = `
    <div class="loading-spinner" style="display:flex;justify-content:center;align-items:center;padding:48px;">
      <div style="
        width: 40px; height: 40px;
        border: 4px solid rgba(99,102,241,0.2);
        border-top-color: #6366f1;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      "></div>
    </div>
  `;

  // Inject spin keyframes once
  if (!document.getElementById('spin-keyframes')) {
    const style = document.createElement('style');
    style.id = 'spin-keyframes';
    style.textContent = `@keyframes spin { to { transform: rotate(360deg); } }`;
    document.head.appendChild(style);
  }
}

/**
 * Returns a status badge HTML string.
 */
function statusBadge(status) {
  const colors = {
    open: '#10b981',
    closed: '#6b7280',
    pending: '#f59e0b',
    shortlisted: '#3b82f6',
    accepted: '#10b981',
    rejected: '#ef4444',
    completed: '#8b5cf6',
    overdue: '#ef4444',
    'in-progress': '#3b82f6',
    'not-started': '#6b7280',
  };
  const color = colors[(status || '').toLowerCase()] || '#6b7280';
  return `<span class="status-badge" style="
    display:inline-block;
    padding: 4px 12px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: 600;
    text-transform: capitalize;
    background: ${color}20;
    color: ${color};
    border: 1px solid ${color}40;
  ">${status || 'unknown'}</span>`;
}

/**
 * Escapes HTML special characters to prevent XSS.
 */
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
