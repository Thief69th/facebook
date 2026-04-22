import axios from 'axios';

// ============================================
// RATE LIMITING
// ============================================

const requestCounts = new Map();

function getRateLimitKey(req) {
    return req.headers['x-forwarded-for'] ||
        req.headers['cf-connecting-ip'] ||
        req.connection?.remoteAddress ||
        'unknown';
}

function checkRateLimit(ip) {
    const now = Date.now();
    const windowMs = 60 * 1000;
    const max = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '10');
    if (!requestCounts.has(ip)) requestCounts.set(ip, []);
    const recent = requestCounts.get(ip).filter(t => t > now - windowMs);
    if (recent.length >= max) return false;
    recent.push(now);
    requestCounts.set(ip, recent);
    return true;
}

// ============================================
// VALIDATION
// ============================================

function isValidFacebookUrl(url) {
    try {
        const { hostname } = new URL(url);
        const isFbDomain =
            hostname.includes('facebook.com') ||
            hostname.includes('fb.watch') ||
            hostname.includes('fb.com');
        const isVideoPath =
            url.includes('/video') ||
            url.includes('/watch') ||
            url.includes('/reel') ||
            url.includes('fb.watch');
        return isFbDomain && isVideoPath;
    } catch {
        return false;
    }
}

function setCorsHeaders(res) {
    const origin = process.env.ORIGIN ||
        process.env.ALLOWED_ORIGINS?.split(',')[0] || '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

// ============================================
// BROWSER HEADERS
// ============================================

const BROWSER_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Cache-Control': 'max-age=0'
};

const MOBILE_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
    'Connection': 'keep-alive',
};

async function fetchPage(url, headers) {
    const response = await axios.get(url, {
        headers,
        timeout: parseInt(process.env.API_TIMEOUT || '30000'),
        maxRedirects: 5,
        responseType: 'text'
    });
    return response.data;
}

// ============================================
// VIDEO URL EXTRACTION
// ============================================

function decodeUrl(rawUrl) {
    try {
        let url = rawUrl.replace(/\\\//g, '/');
        url = url.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) =>
            String.fromCharCode(parseInt(hex, 16))
        );
        return url;
    } catch {
        return null;
    }
}

function extractFromHtml(html) {
    const downloads = [];

    // Pattern 1: HD video URL
    const hdPatterns = [
        /"playable_url_quality_hd":"([^"]+)"/,
        /"browser_native_hd_url":"([^"]+)"/,
        /playable_url_quality_hd\\?":\\?"([^"\\]+)/
    ];
    for (const pattern of hdPatterns) {
        const match = html.match(pattern);
        if (match) {
            const url = decodeUrl(match[1]);
            if (url) { downloads.push({ quality: 'HD', url }); break; }
        }
    }

    // Pattern 2: SD video URL
    const sdPatterns = [
        /"playable_url":"([^"]+)"/,
        /"browser_native_sd_url":"([^"]+)"/,
        /playable_url\\?":\\?"([^"\\]+)/
    ];
    for (const pattern of sdPatterns) {
        const match = html.match(pattern);
        if (match) {
            const url = decodeUrl(match[1]);
            if (url && !downloads.find(d => d.url === url)) {
                downloads.push({ quality: 'SD', url }); break;
            }
        }
    }

    // Pattern 3: Direct mp4 links fallback
    if (downloads.length === 0) {
        const mp4Pattern = /"src":"(https:[^"]*\.mp4[^"]*)"/g;
        let match;
        while ((match = mp4Pattern.exec(html)) !== null) {
            const url = decodeUrl(match[1]);
            if (url && !downloads.find(d => d.url === url)) {
                downloads.push({ quality: downloads.length === 0 ? 'HD' : 'SD', url });
                if (downloads.length >= 2) break;
            }
        }
    }

    return downloads;
}

function extractTitle(html) {
    const patterns = [
        /<meta property="og:title" content="([^"]*)"/,
        /<title>([^<]*)<\/title>/,
        /"video_title":"([^"]*)"/
    ];
    for (const p of patterns) {
        const m = html.match(p);
        if (m) return m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();
    }
    return 'Facebook Video';
}

function extractThumbnail(html) {
    const patterns = [
        /<meta property="og:image" content="([^"]*)"/,
        /<meta name="twitter:image" content="([^"]*)"/,
        /"preferred_thumbnail":\{"image":\{"uri":"([^"]*)"/
    ];
    for (const p of patterns) {
        const m = html.match(p);
        if (m) return decodeUrl(m[1]);
    }
    return '';
}

// ============================================
// MAIN EXTRACTION LOGIC
// ============================================

async function extractVideoData(originalUrl) {
    const errors = [];

    // Step 1: Mobile URL try karo
    try {
        const mobileUrl = originalUrl
            .replace('www.facebook.com', 'm.facebook.com')
            .replace(/^https?:\/\/facebook\.com/, 'https://m.facebook.com');

        const html = await fetchPage(mobileUrl, MOBILE_HEADERS);
        const downloads = extractFromHtml(html);

        if (downloads.length > 0) {
            return { title: extractTitle(html), thumbnail: extractThumbnail(html), downloads };
        }
        errors.push('Mobile: video URLs nahi mile');
    } catch (e) {
        errors.push(`Mobile fetch failed: ${e.message}`);
    }

    // Step 2: Desktop URL try karo
    try {
        const html = await fetchPage(originalUrl, BROWSER_HEADERS);
        const downloads = extractFromHtml(html);

        if (downloads.length > 0) {
            return { title: extractTitle(html), thumbnail: extractThumbnail(html), downloads };
        }
        errors.push('Desktop: video URLs nahi mile');
    } catch (e) {
        errors.push(`Desktop fetch failed: ${e.message}`);
    }

    // Step 3: fb.watch shortlink resolve karo
    if (originalUrl.includes('fb.watch')) {
        try {
            const resolved = await axios.get(originalUrl, {
                maxRedirects: 10,
                headers: BROWSER_HEADERS,
                timeout: 15000
            });
            const finalUrl = resolved.request?.res?.responseUrl || originalUrl;

            if (finalUrl !== originalUrl) {
                const html = await fetchPage(finalUrl, MOBILE_HEADERS);
                const downloads = extractFromHtml(html);

                if (downloads.length > 0) {
                    return { title: extractTitle(html), thumbnail: extractThumbnail(html), downloads };
                }
            }
            errors.push('Shortlink: video URLs nahi mile');
        } catch (e) {
            errors.push(`Shortlink failed: ${e.message}`);
        }
    }

    console.error('Saare methods fail ho gaye:', errors);
    throw new Error('Video extract nahi ho saka. Video public hona chahiye.');
}

// ============================================
// VERCEL HANDLER
// ============================================

export default async function handler(req, res) {
    setCorsHeaders(res);

    if (req.method === 'OPTIONS') return res.status(200).end();

    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method not allowed. Use POST.' });
    }

    const ip = getRateLimitKey(req);
    if (!checkRateLimit(ip)) {
        return res.status(429).json({ success: false, error: 'Too many requests. Thodi der baad try karo.' });
    }

    const { url } = req.body || {};

    if (!url || typeof url !== 'string') {
        return res.status(400).json({ success: false, error: 'URL parameter missing hai.' });
    }

    if (!isValidFacebookUrl(url)) {
        return res.status(400).json({ success: false, error: 'Valid Facebook video URL do.' });
    }

    try {
        const videoData = await extractVideoData(url.trim());

        return res.status(200).json({
            success: true,
            title: videoData.title,
            thumbnail: videoData.thumbnail,
            downloads: videoData.downloads
        });

    } catch (error) {
        console.error('Handler error:', error.message);

        if (error.message.includes('timeout')) {
            return res.status(504).json({ success: false, error: 'Timeout. Dobara try karo.' });
        }

        return res.status(500).json({
            success: false,
            error: error.message || 'Kuch gadbad ho gayi. Public video ka link do.'
        });
    }
}
