/**
 * Facebook Video Downloader - Express Server
 * For local development or Node.js hosting
 * 
 * Install dependencies:
 * npm install express axios cors dotenv helmet express-rate-limit
 * 
 * Run:
 * node server.js
 * 
 * Build with:
 * npm run build (uses Vercel/Netlify)
 */

import express from 'express';
import axios from 'axios';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config();

// ============================================
// CONFIGURATION
// ============================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(',');

const API_CONFIG = {
    TIMEOUT: 30000,
    MAX_RETRIES: 3,
    MAX_REQUESTS_PER_MINUTE: 10
};

// ============================================
// EXPRESS APP
// ============================================

const app = express();

// ============================================
// MIDDLEWARE
// ============================================

// Security headers
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
            connectSrc: ["'self'", 'https://www.facebook.com'],
            mediaSrc: ["'self'", 'blob:']
        }
    }
}));

// CORS configuration
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || ALLOWED_ORIGINS.includes(origin) || NODE_ENV === 'development') {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    credentials: true,
    optionsSuccessStatus: 200
}));

// Body parser
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ limit: '1mb', extended: true }));

// Rate limiting
const limiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: API_CONFIG.MAX_REQUESTS_PER_MINUTE,
    message: 'Too many requests. Please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => NODE_ENV === 'development'
});

app.use('/api/', limiter);

// Request logging
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
});

// ============================================
// STATIC FILES
// ============================================

app.use(express.static(__dirname));

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Validate Facebook URL
 */
function isValidFacebookUrl(url) {
    try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname;

        const isFacebookDomain = hostname.includes('facebook.com') ||
                                 hostname.includes('fb.watch') ||
                                 hostname.includes('instagram.com');

        const isVideoPath = url.includes('/video/') ||
                           url.includes('/watch/') ||
                           url.includes('/reel/') ||
                           url.includes('/videos/');

        return isFacebookDomain && isVideoPath;
    } catch {
        return false;
    }
}

/**
 * Sanitize URL
 */
function sanitizeUrl(url) {
    try {
        const urlObj = new URL(url);
        urlObj.search = '';
        return urlObj.toString();
    } catch {
        return null;
    }
}

/**
 * Extract title from HTML
 */
function extractTitle(html) {
    try {
        const titleMatch = html.match(/<meta property="og:title" content="([^"]*)"/);
        if (titleMatch) return titleMatch[1];

        const h1Match = html.match(/<h1[^>]*>([^<]*)<\/h1>/);
        if (h1Match) return h1Match[1];

        return 'Facebook Video';
    } catch {
        return 'Facebook Video';
    }
}

/**
 * Extract thumbnail
 */
function extractThumbnail(html) {
    try {
        const ogImageMatch = html.match(/<meta property="og:image" content="([^"]*)"/);
        if (ogImageMatch) return ogImageMatch[1];

        return '';
    } catch {
        return '';
    }
}

/**
 * Parse HTML for video sources
 */
function parseHtmlForVideoSources(html, url) {
    try {
        const videoRegex = /"src":"([^"]*\.mp4[^"]*)"/g;
        const sources = [];
        let match;

        while ((match = videoRegex.exec(html)) !== null) {
            const videoUrl = match[1]
                .replace(/\\\//g, '/')
                .split('?')[0];

            if (videoUrl && !sources.find(s => s.url === videoUrl)) {
                sources.push({
                    url: videoUrl,
                    quality: 'HD'
                });
            }
        }

        if (sources.length > 0) {
            return {
                title: extractTitle(html),
                thumbnail: extractThumbnail(html),
                downloads: sources
            };
        }

        return null;
    } catch (error) {
        console.error('HTML parsing error:', error);
        return null;
    }
}

/**
 * Extract video data
 */
async function extractVideoData(url, retries = 0) {
    try {
        const response = await axios.get(url, {
            timeout: API_CONFIG.TIMEOUT,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });

        const videoData = parseHtmlForVideoSources(response.data, url);

        if (videoData && videoData.downloads.length > 0) {
            return videoData;
        }

        throw new Error('Unable to extract video');
    } catch (error) {
        if (retries < API_CONFIG.MAX_RETRIES) {
            await new Promise(resolve => setTimeout(resolve, 1000 * (retries + 1)));
            return extractVideoData(url, retries + 1);
        }
        throw error;
    }
}

// ============================================
// API ROUTES
// ============================================

/**
 * Health check endpoint
 */
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

/**
 * Main download endpoint
 */
app.post('/api/download', async (req, res) => {
    try {
        const { url } = req.body;

        // Validate input
        if (!url || typeof url !== 'string') {
            return res.status(400).json({
                success: false,
                error: 'Missing or invalid URL parameter'
            });
        }

        // Validate Facebook URL
        if (!isValidFacebookUrl(url)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid Facebook URL. Please provide a valid video link.'
            });
        }

        // Sanitize URL
        const sanitizedUrl = sanitizeUrl(url);
        if (!sanitizedUrl) {
            return res.status(400).json({
                success: false,
                error: 'Unable to process URL'
            });
        }

        // Extract video data
        const videoData = await extractVideoData(sanitizedUrl);

        if (!videoData || !videoData.downloads || videoData.downloads.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Unable to extract video. Make sure it\'s a public video.'
            });
        }

        // Return success
        return res.json({
            success: true,
            title: videoData.title || 'Facebook Video',
            thumbnail: videoData.thumbnail || '',
            downloads: videoData.downloads.map(dl => ({
                quality: dl.quality || 'Video',
                url: dl.url
            }))
        });

    } catch (error) {
        console.error('API Error:', error);

        if (error.code === 'ECONNREFUSED') {
            return res.status(503).json({
                success: false,
                error: 'Service temporarily unavailable'
            });
        }

        if (error.message.includes('timeout')) {
            return res.status(504).json({
                success: false,
                error: 'Request timeout. The video took too long to process.'
            });
        }

        return res.status(500).json({
            success: false,
            error: 'An error occurred while processing your request'
        });
    }
});

/**
 * Share target endpoint (PWA feature)
 */
app.post('/api/share', (req, res) => {
    const { url, title, text } = req.body;

    res.json({
        success: true,
        message: 'Shared URL received',
        url,
        title,
        text
    });
});

// ============================================
// INDEX ROUTE
// ============================================

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ============================================
// 404 HANDLER
// ============================================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Not found',
        path: req.path
    });
});

// ============================================
// ERROR HANDLER
// ============================================

app.use((err, req, res, next) => {
    console.error('Error:', err);

    if (err.message === 'Not allowed by CORS') {
        return res.status(403).json({
            success: false,
            error: 'CORS error: Origin not allowed'
        });
    }

    res.status(500).json({
        success: false,
        error: NODE_ENV === 'production'
            ? 'Internal server error'
            : err.message
    });
});

// ============================================
// SERVER START
// ============================================

app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════╗
║   Facebook Video Downloader Server        ║
║   http://localhost:${PORT}                     ║
║   Environment: ${NODE_ENV.toUpperCase()}                 ║
╚═══════════════════════════════════════════╝
    `);
});

export default app;
