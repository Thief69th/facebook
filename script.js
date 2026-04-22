/**
 * Facebook Video Downloader - Main Script
 * Handles UI interactions, API communication, and PWA features
 */

// ============================================
// STATE MANAGEMENT
// ============================================

const state = {
    isDarkMode: localStorage.getItem('theme') === 'dark' || 
                (window.matchMedia('(prefers-color-scheme: dark)').matches),
    deferredPrompt: null,
    isProcessing: false,
    currentVideo: null
};

// ============================================
// DOM ELEMENTS
// ============================================

const elements = {
    app: document.getElementById('app'),
    videoUrl: document.getElementById('videoUrl'),
    pasteBtn: document.getElementById('pasteBtn'),
    downloadBtn: document.getElementById('downloadBtn'),
    themeToggle: document.getElementById('themeToggle'),
    loading: document.getElementById('loading'),
    error: document.getElementById('error'),
    errorMessage: document.getElementById('errorMessage'),
    errorClose: document.querySelector('.error-close'),
    result: document.getElementById('result'),
    previewSection: document.getElementById('previewSection'),
    thumbnail: document.getElementById('thumbnail'),
    videoTitle: document.getElementById('videoTitle'),
    downloadsList: document.getElementById('downloadsList'),
    clearBtn: document.getElementById('clearBtn'),
    installPrompt: document.getElementById('installPrompt'),
    installBtn: document.getElementById('installBtn'),
    installClose: document.getElementById('installClose')
};

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    attachEventListeners();
    setupPWA();
});

/**
 * Initialize theme from localStorage or system preference
 */
function initTheme() {
    if (state.isDarkMode) {
        document.body.classList.add('dark-mode');
        updateThemeIcon();
    }
}

/**
 * Attach all event listeners
 */
function attachEventListeners() {
    // Form controls
    elements.downloadBtn.addEventListener('click', handleDownload);
    elements.pasteBtn.addEventListener('click', handlePaste);
    elements.videoUrl.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleDownload();
    });

    // Theme toggle
    elements.themeToggle.addEventListener('click', toggleTheme);

    // Error handling
    elements.errorClose.addEventListener('click', hideError);

    // Result controls
    elements.clearBtn.addEventListener('click', clearResults);

    // Install prompt
    elements.installBtn.addEventListener('click', installApp);
    elements.installClose.addEventListener('click', dismissInstallPrompt);

    // Input validation
    elements.videoUrl.addEventListener('input', () => {
        elements.downloadBtn.disabled = !isValidFacebookUrl(elements.videoUrl.value);
    });
}

// ============================================
// THEME MANAGEMENT
// ============================================

/**
 * Toggle between light and dark mode
 */
function toggleTheme() {
    state.isDarkMode = !state.isDarkMode;
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('theme', state.isDarkMode ? 'dark' : 'light');
    updateThemeIcon();
}

/**
 * Update theme toggle icon
 */
function updateThemeIcon() {
    const icon = elements.themeToggle.querySelector('.theme-icon');
    icon.textContent = state.isDarkMode ? '🌙' : '☀️';
}

// ============================================
// INPUT VALIDATION & SANITIZATION
// ============================================

/**
 * Validate if URL is a Facebook video URL
 */
function isValidFacebookUrl(url) {
    if (!url) return false;
    try {
        const urlObj = new URL(url);
        return (
            urlObj.hostname.includes('facebook.com') ||
            urlObj.hostname.includes('fb.watch')
        ) && (
            url.includes('/video/') ||
            url.includes('/watch/') ||
            url.includes('/reel/')
        );
    } catch {
        return false;
    }
}

/**
 * Sanitize URL by removing tracking parameters
 */
function sanitizeUrl(url) {
    try {
        const urlObj = new URL(url);
        // Remove tracking parameters
        urlObj.search = '';
        return urlObj.toString();
    } catch {
        return url;
    }
}

// ============================================
// API COMMUNICATION
// ============================================

/**
 * Fetch video data from API
 */
async function fetchVideoData(url) {
    try {
        const response = await fetch('/api/download', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                url: sanitizeUrl(url)
            })
        });

        // Handle network errors
        if (!response.ok) {
            throw new Error(`API Error: ${response.status}`);
        }

        const data = await response.json();

        // Validate response structure
        if (!data.downloads || !Array.isArray(data.downloads)) {
            throw new Error('Invalid video data received');
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw new Error(
            error.message === 'Failed to fetch'
                ? 'Network error. Check your connection and try again.'
                : error.message
        );
    }
}

// ============================================
// EVENT HANDLERS
// ============================================

/**
 * Handle download button click
 */
async function handleDownload() {
    const url = elements.videoUrl.value.trim();

    if (!url) {
        showError('Please enter a Facebook video URL');
        return;
    }

    if (!isValidFacebookUrl(url)) {
        showError('Please enter a valid Facebook video URL (video, reel, or watch link)');
        return;
    }

    state.isProcessing = true;
    elements.downloadBtn.disabled = true;
    showLoading(true);
    hideError();

    try {
        const videoData = await fetchVideoData(url);
        state.currentVideo = videoData;
        displayResults(videoData);
    } catch (error) {
        console.error('Download Error:', error);
        showError(error.message || 'Failed to process video. Please try again.');
    } finally {
        state.isProcessing = false;
        elements.downloadBtn.disabled = false;
        showLoading(false);
    }
}

/**
 * Handle paste from clipboard
 */
async function handlePaste() {
    try {
        const text = await navigator.clipboard.readText();
        elements.videoUrl.value = text;
        elements.videoUrl.focus();

        // Validate and show feedback
        if (isValidFacebookUrl(text)) {
            showNotification('✓ Valid URL pasted');
        } else {
            showNotification('⚠️ Paste a Facebook video URL to continue', 3000);
        }
    } catch {
        showError('Unable to access clipboard. Please paste manually.');
    }
}

/**
 * Clear all results
 */
function clearResults() {
    elements.videoUrl.value = '';
    elements.result.classList.add('hidden');
    elements.downloadsList.innerHTML = '';
    state.currentVideo = null;
    elements.videoUrl.focus();
}

// ============================================
// UI UPDATE FUNCTIONS
// ============================================

/**
 * Display loading state
 */
function showLoading(show) {
    if (show) {
        elements.loading.classList.remove('hidden');
        elements.result.classList.add('hidden');
    } else {
        elements.loading.classList.add('hidden');
    }
}

/**
 * Show error message
 */
function showError(message) {
    elements.errorMessage.textContent = message;
    elements.error.classList.remove('hidden');
    elements.error.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/**
 * Hide error message
 */
function hideError() {
    elements.error.classList.add('hidden');
}

/**
 * Display results
 */
function displayResults(videoData) {
    // Set thumbnail
    if (videoData.thumbnail) {
        elements.thumbnail.src = videoData.thumbnail;
        elements.thumbnail.alt = videoData.title || 'Video thumbnail';
    }

    // Set title
    elements.videoTitle.textContent = videoData.title || 'Untitled Video';

    // Generate download buttons
    elements.downloadsList.innerHTML = videoData.downloads
        .map((item, index) => createDownloadItem(item, index))
        .join('');

    // Add click handlers
    document.querySelectorAll('.download-link').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const url = btn.getAttribute('data-url');
            downloadFile(url, videoData.title);
        });
    });

    document.querySelectorAll('.copy-link').forEach(btn => {
        btn.addEventListener('click', () => {
            const url = btn.getAttribute('data-url');
            copyToClipboard(url);
        });
    });

    // Show results section
    elements.result.classList.remove('hidden');
    elements.downloadsList.scrollIntoView({ behavior: 'smooth' });
}

/**
 * Create download item HTML
 */
function createDownloadItem(item, index) {
    const quality = sanitizeText(item.quality || 'Video');
    const url = sanitizeText(item.url);

    return `
        <div class="download-item">
            <span class="quality-badge">${quality}</span>
            <div class="download-item-actions">
                <a 
                    href="${url}" 
                    download 
                    target="_blank" 
                    rel="noopener noreferrer"
                    class="download-link"
                    data-url="${url}"
                    title="Download ${quality} quality video"
                >
                    ↓ Download
                </a>
                <button 
                    class="copy-link"
                    data-url="${url}"
                    title="Copy download link"
                    type="button"
                >
                    📋 Copy
                </button>
            </div>
        </div>
    `;
}

/**
 * Sanitize text for display (prevent XSS)
 */
function sanitizeText(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Download file
 */
function downloadFile(url, filename) {
    try {
        const link = document.createElement('a');
        link.href = url;
        link.download = filename || 'facebook-video.mp4';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showNotification('✓ Download started');
    } catch (error) {
        console.error('Download Error:', error);
        showError('Failed to start download. Try copying the link instead.');
    }
}

/**
 * Copy URL to clipboard
 */
async function copyToClipboard(url) {
    try {
        await navigator.clipboard.writeText(url);
        showNotification('✓ Link copied to clipboard');
    } catch {
        showError('Failed to copy link');
    }
}

/**
 * Show temporary notification
 */
function showNotification(message, duration = 2000) {
    // Create temporary notification element
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: var(--color-primary);
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        font-size: 14px;
        z-index: 999;
        animation: slideUp 0.3s ease-out;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    `;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'fadeOut 0.3s ease-out forwards';
        setTimeout(() => notification.remove(), 300);
    }, duration);
}

// ============================================
// PWA INSTALLATION
// ============================================

/**
 * Setup PWA installation prompt
 */
function setupPWA() {
    // Check if browser supports beforeinstallprompt
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        state.deferredPrompt = e;
        showInstallPrompt();
    });

    // Handle app installed
    window.addEventListener('appinstalled', () => {
        console.log('App installed');
        hideInstallPrompt();
        showNotification('✓ App installed successfully');
    });
}

/**
 * Show install prompt
 */
function showInstallPrompt() {
    if (state.deferredPrompt) {
        elements.installPrompt.classList.remove('hidden');
    }
}

/**
 * Hide install prompt
 */
function hideInstallPrompt() {
    elements.installPrompt.classList.add('hidden');
}

/**
 * Dismiss install prompt
 */
function dismissInstallPrompt() {
    hideInstallPrompt();
    // Remember dismissal for this session
    sessionStorage.setItem('installDismissed', 'true');
}

/**
 * Install app
 */
async function installApp() {
    if (!state.deferredPrompt) return;

    state.deferredPrompt.prompt();
    const { outcome } = await state.deferredPrompt.userChoice;
    console.log(`User response to install prompt: ${outcome}`);

    state.deferredPrompt = null;
    hideInstallPrompt();
}

// ============================================
// UTILITIES
// ============================================

/**
 * Check if app is running as PWA
 */
function isPWA() {
    return window.navigator.standalone === true ||
           document.referrer.includes('android-app://') ||
           window.matchMedia('(display-mode: standalone)').matches;
}

/**
 * Detect if online
 */
function isOnline() {
    return navigator.onLine;
}

// Add online/offline event listeners
window.addEventListener('online', () => {
    showNotification('✓ Back online');
});

window.addEventListener('offline', () => {
    showError('You are offline. Some features may not work.');
});
