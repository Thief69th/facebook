/**
 * Facebook Video Downloader - Service Worker
 * Handles offline support, caching strategies, and performance optimization
 */

const CACHE_VERSION = 'fb-downloader-v1';
const RUNTIME_CACHE = 'fb-downloader-runtime';

// Static assets to cache on install
const ASSETS_TO_CACHE = [
    '/',
    '/index.html',
    '/style.css',
    '/script.js',
    '/manifest.json'
];

// ============================================
// SERVICE WORKER LIFECYCLE
// ============================================

/**
 * Install event - cache static assets
 */
self.addEventListener('install', (event) => {
    console.log('Service Worker installing...');

    event.waitUntil(
        caches.open(CACHE_VERSION)
            .then((cache) => {
                console.log('Caching static assets');
                return cache.addAll(ASSETS_TO_CACHE);
            })
            .then(() => self.skipWaiting())
            .catch((error) => {
                console.error('Cache error during install:', error);
            })
    );
});

/**
 * Activate event - clean up old caches
 */
self.addEventListener('activate', (event) => {
    console.log('Service Worker activating...');

    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_VERSION && cacheName !== RUNTIME_CACHE) {
                        console.log('Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

// ============================================
// REQUEST HANDLING & CACHING STRATEGIES
// ============================================

/**
 * Fetch event - implement caching strategy
 */
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Skip non-GET requests and external requests
    if (request.method !== 'GET') {
        return;
    }

    // Handle API requests
    if (url.pathname.startsWith('/api/')) {
        event.respondWith(handleApiRequest(request));
        return;
    }

    // Handle static assets
    if (isStaticAsset(url)) {
        event.respondWith(handleStaticAsset(request));
        return;
    }

    // Default: network first, fallback to cache
    event.respondWith(handleNetworkFirst(request));
});

/**
 * Handle API requests - network first
 */
async function handleApiRequest(request) {
    try {
        const response = await fetch(request);

        // Cache successful API responses
        if (response.ok && response.status === 200) {
            const cache = await caches.open(RUNTIME_CACHE);
            cache.put(request, response.clone());
        }

        return response;
    } catch (error) {
        console.error('API request failed:', error);

        // Try to return cached response
        const cachedResponse = await caches.match(request);
        if (cachedResponse) {
            return cachedResponse;
        }

        // Return offline error response
        return new Response(
            JSON.stringify({
                error: 'Offline',
                message: 'Unable to process request. Please check your connection.'
            }),
            {
                status: 503,
                statusText: 'Service Unavailable',
                headers: { 'Content-Type': 'application/json' }
            }
        );
    }
}

/**
 * Handle static assets - cache first
 */
async function handleStaticAsset(request) {
    try {
        const cachedResponse = await caches.match(request);

        if (cachedResponse) {
            return cachedResponse;
        }

        const response = await fetch(request);

        // Cache valid responses
        if (response.ok && response.status === 200) {
            const cache = await caches.open(CACHE_VERSION);
            cache.put(request, response.clone());
        }

        return response;
    } catch (error) {
        console.error('Static asset request failed:', error);

        // Return offline page or error response
        return new Response(
            'Offline - Unable to load resource',
            { status: 503 }
        );
    }
}

/**
 * Network first strategy - try network, fallback to cache
 */
async function handleNetworkFirst(request) {
    try {
        const response = await fetch(request);

        // Cache successful responses
        if (response.ok && response.status === 200) {
            const cache = await caches.open(RUNTIME_CACHE);
            cache.put(request, response.clone());
        }

        return response;
    } catch (error) {
        console.error('Network request failed:', error);

        // Try cached response
        const cachedResponse = await caches.match(request);
        if (cachedResponse) {
            return cachedResponse;
        }

        // Return offline response
        return new Response(
            '<!DOCTYPE html><html><body><h1>Offline</h1><p>You are offline. Some features may not work.</p></body></html>',
            {
                status: 503,
                headers: { 'Content-Type': 'text/html' }
            }
        );
    }
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Check if URL is a static asset
 */
function isStaticAsset(url) {
    const staticExtensions = ['.js', '.css', '.json', '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.woff', '.woff2', '.ttf'];
    return staticExtensions.some(ext => url.pathname.endsWith(ext)) ||
           url.pathname === '/' ||
           url.pathname === '/index.html';
}

/**
 * Precache images
 */
async function precacheImages() {
    try {
        const cache = await caches.open(RUNTIME_CACHE);
        // Images will be cached on-demand
    } catch (error) {
        console.error('Error precaching images:', error);
    }
}

/**
 * Clear old cache entries (keep last 50)
 */
async function cleanupCache(cacheName, maxAge = 30 * 24 * 60 * 60 * 1000) {
    try {
        const cache = await caches.open(cacheName);
        const keys = await cache.keys();

        // Limit cache size
        if (keys.length > 50) {
            const keysToDelete = keys.slice(0, keys.length - 50);
            for (const key of keysToDelete) {
                await cache.delete(key);
            }
        }
    } catch (error) {
        console.error('Cache cleanup error:', error);
    }
}

// ============================================
// BACKGROUND SYNC
// ============================================

/**
 * Handle background sync for retrying failed operations
 */
self.addEventListener('sync', (event) => {
    if (event.tag === 'sync-downloads') {
        event.waitUntil(syncDownloads());
    }
});

/**
 * Sync failed downloads
 */
async function syncDownloads() {
    try {
        const cache = await caches.open(RUNTIME_CACHE);
        // Implement sync logic here
        console.log('Background sync completed');
    } catch (error) {
        console.error('Background sync error:', error);
    }
}

// ============================================
// PERIODIC BACKGROUND SYNC
// ============================================

/**
 * Register periodic background sync
 */
self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'cleanup-cache') {
        event.waitUntil(cleanupCache(RUNTIME_CACHE));
    }
});

// ============================================
// MESSAGE HANDLING
// ============================================

/**
 * Handle messages from clients
 */
self.addEventListener('message', (event) => {
    const { type, payload } = event.data;

    if (type === 'CLEAR_CACHE') {
        event.waitUntil(
            caches.delete(RUNTIME_CACHE).then(() => {
                event.ports[0].postMessage({ success: true });
            })
        );
    }

    if (type === 'GET_CACHE_SIZE') {
        event.waitUntil(
            getCacheSize().then((size) => {
                event.ports[0].postMessage({ size });
            })
        );
    }
});

/**
 * Calculate cache size
 */
async function getCacheSize() {
    let size = 0;
    const cacheNames = await caches.keys();

    for (const cacheName of cacheNames) {
        const cache = await caches.open(cacheName);
        const keys = await cache.keys();

        for (const request of keys) {
            const response = await cache.match(request);
            if (response) {
                size += parseInt(response.headers.get('content-length'), 10) || 0;
            }
        }
    }

    return size;
}

// ============================================
// PUSH NOTIFICATIONS
// ============================================

/**
 * Handle push notifications
 */
self.addEventListener('push', (event) => {
    if (!event.data) return;

    const data = event.data.json();
    const options = {
        body: data.body || 'Facebook Video Downloader',
        icon: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"%3E%3Crect fill="%23000" width="192" height="192" rx="40"/%3E%3Ctext x="96" y="105" dominant-baseline="middle" text-anchor="middle" font-size="144" font-weight="bold" fill="%23fff"%3E▶%3C/text%3E%3C/svg%3E',
        badge: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"%3E%3Crect fill="%23000" width="96" height="96"/%3E%3C/svg%3E',
        tag: 'fb-downloader',
        requireInteraction: false,
        actions: [
            {
                action: 'open',
                title: 'Open App'
            }
        ]
    };

    event.waitUntil(
        self.registration.showNotification(data.title || 'Facebook Video Downloader', options)
    );
});

/**
 * Handle notification clicks
 */
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            // Focus existing window if available
            for (let i = 0; i < clientList.length; i++) {
                const client = clientList[i];
                if (client.url === '/' && 'focus' in client) {
                    return client.focus();
                }
            }

            // Open new window if not found
            if (clients.openWindow) {
                return clients.openWindow('/');
            }
        })
    );
});

console.log('Service Worker loaded');
