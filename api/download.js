/**
 * Facebook Video Downloader API
 * Vercel Serverless Function (Node.js)
 * 
 * Deploy to Vercel:
 * 1. Create /api/download.js in your project
 * 2. Deploy with: vercel deploy
 */

import axios from 'axios';

// ============================================
// CONFIGURATION
// ============================================

const CONFIG = {
    API_TIMEOUT: 30000, // 30 seconds
    MAX_RETRIES: 3,
    RATE_LIMIT: {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 10 // 10 requests per minute
    },
    ALLOWED_ORIGINS: [
        'http://localhost:3000',
        'http://localhost:8000',
        'https://yourdomain.com', // Replace with your domain
        'https://www.yourdomain.com'
    ]
};

// Simple in-memory rate limiting (for production, use Redis)
const requestCounts = new Map();

// ============================================
// RATE LIMITING
// ============================================

/**
 * Simple rate limiter using IP address
 */
function getRateLimitKey(req) {
    return req.headers['x-forwarded-for'] || 
           req.headers['cf-connecting-ip'] ||
           req.connection.remoteAddress ||
           'unknown';
}

/**
 * Check rate limit
 */
function checkRateLimit(ip) {
    const now = Date.now();
    const windowStart = now - CONFIG.RATE_LIMIT.windowMs;

    if (!requestCounts.has(ip)) {
        requestCounts.set(ip, []);
    }

    const timestamps = requestCounts.get(ip);
    const recentRequests = timestamps.filter(t => t > windowStart);

    if (recentRequests.length >= CONFIG.RATE_LIMIT.maxRequests) {
        return false;
    }

    recentRequests.push(now);
    requestCounts.set(ip, recentRequests);
    return true;
}

/**
 * Clean up old rate limit entries
 */
setInterval(() => {
    const now = Date.now();
    const windowStart = now - CONFIG.RATE_LIMIT.windowMs;

    for (const [ip, timestamps] of requestCounts.entries()) {
        const recentRequests = timestamps.filter(t => t > windowStart);
        if (recentRequests.length === 0) {
            requestCounts.delete(ip);
        } else {
            requestCounts.set(ip, recentRequests);
        }
    }
}, 60000); // Cleanup every minute

// ============================================
// VALIDATION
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
        // Remove tracking parameters
        urlObj.search = '';
        return urlObj.toString();
    } catch {
        return null;
    }
}

// ============================================
// VIDEO EXTRACTION
// ============================================

/**
 * Extract video data using multiple methods
 */
async function extractVideoData(url, retries = 0) {
    try {
        // Method 1: Try direct oembed
        const videoData = await getVideoFromOembed(url);
        if (videoData && videoData.downloads && videoData.downloads.length > 0) {
            return videoData;
        }

        // Method 2: Try mobile redirect
        const mobileData = await getVideoFromMobileUrl(url);
        if (mobileData) {
            return mobileData;
        }

        // Method 3: Parse HTML
        const htmlData = await getVideoFromHtml(url);
        if (htmlData) {
            return htmlData;
        }

        throw new Error('Unable to extract video data');
    } catch (error) {
        if (retries < CONFIG.MAX_RETRIES) {
            // Wait before retry
            await new Promise(resolve => setTimeout(resolve, 1000 * (retries + 1)));
            return extractVideoData(url, retries + 1);
        }
        throw error;
    }
}

/**
 * Get video data from oEmbed endpoint
 */
async function getVideoFromOembed(url) {
    try {
        const oembedUrl = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&width=560`;

        const response = await axios.get(oembedUrl, {
            timeout: CONFIG.API_TIMEOUT,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });

        // Extract video info from response
        return parseVideoResponse(response.data, url);
    } catch (error) {
        console.error('oEmbed method failed:', error.message);
        return null;
    }
}

/**
 * Try mobile URL endpoint
 */
async function getVideoFromMobileUrl(url) {
    try {
        // Convert to mobile URL
        const mobileUrl = url
            .replace('www.facebook.com', 'm.facebook.com')
            .replace('facebook.com', 'm.facebook.com');

        const response = await axios.get(mobileUrl, {
            timeout: CONFIG.API_TIMEOUT,
            headers: {
                'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X)'
            },
            followRedirects: true
        });

        // Parse HTML for video sources
        return parseHtmlForVideoSources(response.data, url);
    } catch (error) {
        console.error('Mobile URL method failed:', error.message);
        return null;
    }
}

/**
 * Get video from HTML parsing
 */
async function getVideoFromHtml(url) {
    try {
        const response = await axios.get(url, {
            timeout: CONFIG.API_TIMEOUT,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });

        return parseHtmlForVideoSources(response.data, url);
    } catch (error) {
        console.error('HTML parsing method failed:', error.message);
        return null;
    }
}

/**
 * Parse HTML for video sources
 */
function parseHtmlForVideoSources(html, url) {
    try {
        // Look for video sources in HTML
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
        console.error('HTML parsing error:', error.message);
        return null;
    }
}

/**
 * Parse video response
 */
function parseVideoResponse(data, url) {
    try {
        // Extract from JSON embedded in HTML
        const jsonMatch = data.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
        if (jsonMatch) {
            const jsonData = JSON.parse(jsonMatch[1]);
            if (jsonData.contentUrl) {
                return {
                    title: jsonData.name || 'Video',
                    thumbnail: jsonData.thumbnailUrl?.[0] || '',
                    downloads: [
                        {
                            quality: 'HD',
                            url: jsonData.contentUrl
                        }
                    ]
                };
            }
        }

        return parseHtmlForVideoSources(data, url);
    } catch (error) {
        console.error('Response parsing error:', error.message);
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
 * Extract thumbnail from HTML
 */
function extractThumbnail(html) {
    try {
        const ogImageMatch = html.match(/<meta property="og:image" content="([^"]*)"/);
        if (ogImageMatch) return ogImageMatch[1];

        const twitterMatch = html.match(/<meta name="twitter:image" content="([^"]*)"/);
        if (twitterMatch) return twitterMatch[1];

        const imgMatch = html.match(/<img[^>]+src="([^"]*)"[^>]*>/);
        if (imgMatch) return imgMatch[1];

        return '';
    } catch {
        return '';
    }
}

// ============================================
// RESPONSE FORMATTING
// ============================================

/**
 * Format success response
 */
function successResponse(data) {
    return {
        success: true,
        data: {
            title: sanitizeText(data.title || 'Facebook Video'),
            thumbnail: data.thumbnail || '',
            downloads: (data.downloads || []).map(dl => ({
                quality: sanitizeText(dl.quality || 'Video'),
                url: dl.url
            }))
        }
    };
}

/**
 * Format error response
 */
function errorResponse(message, statusCode = 400) {
    return {
        success: false,
        error: message,
        statusCode
    };
}

/**
 * Sanitize text
 */
function sanitizeText(text) {
    return text
        .replace(/[<>]/g, '')
        .slice(0, 200);
}

/**
 * Set CORS headers
 */
function setCorsHeaders(res) {
    const origin = process.env.ORIGIN || process.env.ALLOWED_ORIGINS?.split(',')[0] || 'http://localhost:3000';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

// ============================================
// MAIN HANDLER
// ============================================

/**
 * Main API handler
 */
export default async function handler(req, res) {
    // Set CORS headers
    setCorsHeaders(res);

    // Handle OPTIONS
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    // Only accept POST
    if (req.method !== 'POST') {
        return res.status(405).json(
            errorResponse('Method not allowed. Use POST.', 405)
        );
    }

    try {
        // Check rate limit
        const ip = getRateLimitKey(req);
        if (!checkRateLimit(ip)) {
            return res.status(429).json(
                errorResponse('Too many requests. Please try again later.', 429)
            );
        }

        // Get URL from request
        const { url } = req.body;

        if (!url || typeof url !== 'string') {
            return res.status(400).json(
                errorResponse('Missing or invalid URL parameter')
            );
        }

        // Validate URL
        if (!isValidFacebookUrl(url)) {
            return res.status(400).json(
                errorResponse('Invalid Facebook URL. Please provide a valid video link.')
            );
        }

        // Sanitize URL
        const sanitizedUrl = sanitizeUrl(url);
        if (!sanitizedUrl) {
            return res.status(400).json(
                errorResponse('Unable to process URL')
            );
        }

        // Extract video data
        const videoData = await extractVideoData(sanitizedUrl);

        if (!videoData || !videoData.downloads || videoData.downloads.length === 0) {
            return res.status(404).json(
                errorResponse('Unable to extract video. Make sure it\'s a public video.')
            );
        }

        // Return success
        return res.status(200).json(successResponse(videoData));

    } catch (error) {
        console.error('API Error:', error);

        // Return appropriate error based on error type
        if (error.code === 'ECONNREFUSED') {
            return res.status(503).json(
                errorResponse('Service temporarily unavailable. Please try again.', 503)
            );
        }

        if (error.message.includes('timeout')) {
            return res.status(504).json(
                errorResponse('Request timeout. The video took too long to process.', 504)
            );
        }

        return res.status(500).json(
            errorResponse('An error occurred while processing your request.', 500)
        );
    }
}
