// Auth utility functions - include this in pages that need authentication

const API_URL = 'http://localhost:3000/api';

// Get stored token
function getToken() {
    return localStorage.getItem('token');
}

// Get stored user
function getUser() {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
}

// Check if user is logged in
function isLoggedIn() {
    return !!getToken();
}

// Logout
function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login.html';
}

// Update navigation based on auth state
function updateNavAuth() {
    const authBtn = document.getElementById('auth-btn');
    if (!authBtn) return;

    if (isLoggedIn()) {
        const user = getUser();
        authBtn.innerHTML = `
            <div class="relative group">
                <button class="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition-colors">
                    <i class="fa-solid fa-user-circle text-neon"></i>
                    <span class="font-semibold">${user.username}</span>
                    <i class="fa-solid fa-chevron-down text-xs"></i>
                </button>
                <div class="absolute right-0 mt-2 w-48 bg-[#0a0a0a] border border-white/10 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                    <a href="/dashboard.html" class="block px-4 py-3 hover:bg-white/5 transition-colors border-b border-white/10">
                        <i class="fa-solid fa-chart-line mr-2 text-neon"></i>Dashboard
                    </a>
                    <a href="/settings.html" class="block px-4 py-3 hover:bg-white/5 transition-colors border-b border-white/10">
                        <i class="fa-solid fa-cog mr-2 text-neon"></i>Settings
                    </a>
                    <a href="/upload.html" class="block px-4 py-3 hover:bg-white/5 transition-colors border-b border-white/10">
                        <i class="fa-solid fa-upload mr-2 text-neon"></i>Upload Agent
                    </a>
                    <button onclick="logout()" class="w-full text-left px-4 py-3 hover:bg-white/5 transition-colors text-red-400">
                        <i class="fa-solid fa-sign-out-alt mr-2"></i>Logout
                    </button>
                </div>
            </div>
        `;
    } else {
        authBtn.innerHTML = `
            <a href="/login.html" class="px-4 py-2 bg-neon hover:bg-neonHover rounded-lg font-bold transition-colors">
                Login
            </a>
        `;
    }
}

// Make authenticated API request
async function authFetch(url, options = {}) {
    const token = getToken();

    if (!token) {
        throw new Error('Not authenticated');
    }

    const headers = {
        ...options.headers,
        'Authorization': `Bearer ${token}`
    };

    const response = await fetch(url, {
        ...options,
        headers
    });

    // If unauthorized, redirect to login
    if (response.status === 401 || response.status === 403) {
        logout();
        return;
    }

    return response;
}

// Require authentication (redirect if not logged in)
function requireAuth() {
    if (!isLoggedIn()) {
        window.location.href = '/login.html';
        return false;
    }
    return true;
}

// Update logo link based on auth state
function updateLogoLink() {
    const logoLinks = document.querySelectorAll('a[href="/"]');
    logoLinks.forEach(link => {
        if (isLoggedIn()) {
            link.href = '/marketplace.html';
        } else {
            link.href = '/';
        }
    });
}

// Initialize auth on page load
if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        updateNavAuth();
        updateLogoLink();
    });
}
