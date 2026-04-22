/**
 * Facebook Video Downloader - Cloudflare Worker
 * Deploy to Cloudflare Workers
 * 
 * Installation:
 * 1. Install Wrangler: npm install -g wrangler
 * 2. Login: wrangler login
 * 3. Deploy: wrangler publish
 */

/**
 * Main request handler
 */
async function handleRequest(request) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // CORS preflight
    if (request.method === 'OPTIONS') {
        return new Response(null, {
            headers: corsHeaders()
        });
    }

    // Health check
    if (pathname === '/api/health') {
        return new Response(JSON.stringify({
            status: 'ok',
            timestamp: new Date().toISOString()
        }), {
            headers: {
                'Content-Type': 'application/json',
                ...corsHeaders().headers
            }
        });
    }

    // Download endpoint
    if (pathname === '/api/download' && request.method === 'POST') {
        return handleDownload(request);
    }

    // Serve static files from cache or return 404
    if (pathname !== '/') {
        return new Response('Not Found', { status: 404 });
    }

    // Serve index.html
    return new Response(HTML_CONTENT, {
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
            ...corsHeaders().headers
        }
    });
}

/**
 * Handle download request
 */
async function handleDownload(request) {
    try {
        const body = await request.json();
        const { url } = body;

        // Validate input
        if (!url || typeof url !== 'string') {
            return jsonResponse({
                success: false,
                error: 'Missing or invalid URL'
            }, 400);
        }

        // Validate Facebook URL
        if (!isValidFacebookUrl(url)) {
            return jsonResponse({
                success: false,
                error: 'Invalid Facebook URL'
            }, 400);
        }

        // Fetch video data
        const videoData = await extractVideoData(url);

        if (!videoData) {
            return jsonResponse({
                success: false,
                error: 'Unable to extract video'
            }, 404);
        }

        return jsonResponse({
            success: true,
            title: videoData.title,
            thumbnail: videoData.thumbnail,
            downloads: videoData.downloads
        }, 200);

    } catch (error) {
        console.error('Download Error:', error);
        return jsonResponse({
            success: false,
            error: 'An error occurred'
        }, 500);
    }
}

/**
 * Extract video data
 */
async function extractVideoData(url) {
    try {
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const html = await response.text();

        // Extract video sources
        const videoRegex = /"src":"([^"]*\.mp4[^"]*)"/g;
        const sources = [];
        let match;

        while ((match = videoRegex.exec(html)) !== null) {
            const videoUrl = match[1].replace(/\\\//g, '/').split('?')[0];
            if (videoUrl && !sources.find(s => s.url === videoUrl)) {
                sources.push({
                    url: videoUrl,
                    quality: 'HD'
                });
            }
        }

        if (sources.length === 0) {
            return null;
        }

        return {
            title: extractTitle(html) || 'Facebook Video',
            thumbnail: extractThumbnail(html) || '',
            downloads: sources
        };
    } catch (error) {
        console.error('Extract error:', error);
        return null;
    }
}

/**
 * Extract title from HTML
 */
function extractTitle(html) {
    const match = html.match(/<meta property="og:title" content="([^"]*)"/);
    return match ? match[1] : 'Video';
}

/**
 * Extract thumbnail from HTML
 */
function extractThumbnail(html) {
    const match = html.match(/<meta property="og:image" content="([^"]*)"/);
    return match ? match[1] : '';
}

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
                           url.includes('/reel/');

        return isFacebookDomain && isVideoPath;
    } catch {
        return false;
    }
}

/**
 * CORS headers
 */
function corsHeaders() {
    return {
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type'
        }
    };
}

/**
 * JSON response helper
 */
function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json',
            ...corsHeaders().headers
        }
    });
}

/**
 * Export handler for Cloudflare
 */
export default {
    fetch: handleRequest
};

/**
 * Scheduled handler for maintenance tasks
 */
export async function scheduled(event, env, ctx) {
    // Cleanup old cache entries
    console.log('Scheduled task executed');
}

// ============================================
// Static HTML Content (fallback)
// ============================================

const HTML_CONTENT = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Facebook Video Downloader</title>
</head>
<body>
    <p>Loading...</p>
    <script>
        // Redirect to main app or load from elsewhere
        console.log('Cloudflare Worker running');
    </script>
</body>
</html>`;
