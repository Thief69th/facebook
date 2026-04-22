# 🚀 QUICK DEPLOYMENT GUIDE

Complete step-by-step instructions for deploying Facebook Video Downloader to production.

---

## ⚡ VERCEL (RECOMMENDED - 5 minutes)

### Step 1: Create Vercel Account
1. Go to [vercel.com](https://vercel.com)
2. Click "Sign Up"
3. Choose "GitHub" or "Google"
4. Complete signup

### Step 2: Deploy Project
```bash
# Install Vercel CLI
npm install -g vercel

# Login to Vercel
vercel login

# Deploy
vercel deploy --prod
```

### Step 3: Configure Environment
1. Go to [vercel.com/dashboard](https://vercel.com/dashboard)
2. Select your project
3. Click "Settings" → "Environment Variables"
4. Add these variables:

| Key | Value |
|-----|-------|
| `NODE_ENV` | `production` |
| `ALLOWED_ORIGINS` | `https://yourdomain.com` |
| `API_TIMEOUT` | `30000` |

5. Redeploy: `vercel deploy --prod`

### Step 4: Connect Custom Domain
1. Go to Project Settings → "Domains"
2. Click "Add"
3. Enter your domain
4. Follow DNS instructions
5. Wait 5-10 minutes for DNS to propagate

### Step 5: Verify
- Visit `https://yourdomain.com`
- Install PWA on phone
- Test video download

✅ **Done! Your app is live!**

---

## ☁️ CLOUDFLARE WORKERS (FREE & FAST)

### Step 1: Create Cloudflare Account
1. Go to [dash.cloudflare.com](https://dash.cloudflare.com)
2. Sign up with email
3. Add your domain
4. Change nameservers (follow Cloudflare instructions)

### Step 2: Setup Wrangler
```bash
# Install Wrangler CLI
npm install -g wrangler

# Login
wrangler login

# Authorize in browser popup
```

### Step 3: Configure wrangler.toml
Update `wrangler.toml`:

```toml
name = "facebook-video-downloader"
main = "src/index.js"
compatibility_date = "2024-04-01"

[env.production]
name = "facebook-video-downloader-prod"
route = "https://yourdomain.com/*"
zone_id = "your_zone_id"

[env.production.vars]
ENVIRONMENT = "production"
ALLOWED_ORIGINS = "https://yourdomain.com"
```

**Get Zone ID:**
1. Cloudflare Dashboard
2. Select your domain
3. Copy "Zone ID" (right sidebar)

### Step 4: Deploy
```bash
# Deploy to production
wrangler publish --env production
```

### Step 5: Configure DNS
1. Cloudflare Dashboard
2. Your domain → DNS
3. Add CNAME record:
   - Name: `yourdomain.com`
   - Target: `workers.cloudflare.com`

4. Test: `https://yourdomain.com`

✅ **Done! Live on Cloudflare!**

---

## 🖥️ DIGITALOCEAN APP PLATFORM (Easy, Affordable)

### Step 1: Prepare GitHub
```bash
# Initialize git
git init
git add .
git commit -m "Initial commit"

# Push to GitHub
git push origin main
```

### Step 2: Create App Platform
1. Go to [digitalocean.com](https://digitalocean.com)
2. Login/Signup
3. Click "Create" → "Apps"
4. Select "GitHub" tab
5. Authorize GitHub
6. Select this repository

### Step 3: Configure App
1. Runtime: Select "Node.js"
2. Environment Variables:
   ```
   NODE_ENV=production
   ALLOWED_ORIGINS=https://yourdomain.com
   API_TIMEOUT=30000
   ```

3. Build Command: `npm install`
4. Run Command: `npm start`
5. HTTP Port: `3000`

### Step 4: Add Domain
1. App Platform → Settings → Domains
2. Click "Add Domain"
3. Enter: `yourdomain.com`
4. Update DNS at your registrar to point to DigitalOcean

### Step 5: Deploy
1. Click "Deploy"
2. Wait for build (2-3 minutes)
3. Visit your domain

✅ **Done! App is live!**

---

## 🏠 SELF-HOSTED (Linux Server)

### Step 1: Prepare Server
```bash
# SSH into server
ssh user@your.server.ip

# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2 (process manager)
sudo npm install -g pm2

# Install Nginx (reverse proxy)
sudo apt install -y nginx
```

### Step 2: Setup Application
```bash
# Clone repository
git clone https://github.com/yourusername/facebook-video-downloader.git
cd facebook-video-downloader

# Install dependencies
npm install

# Create .env file
cp .env.example .env
nano .env

# Update ALLOWED_ORIGINS to your domain
ALLOWED_ORIGINS=https://yourdomain.com
```

### Step 3: Start Application
```bash
# Start with PM2
pm2 start server.js --name "facebook-downloader"

# Save PM2 process list
pm2 save

# Setup PM2 startup
pm2 startup

# View logs
pm2 logs facebook-downloader
```

### Step 4: Configure Nginx
Create `/etc/nginx/sites-available/yourdomain.com`:

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    # SSL certificates (Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # Security headers
    add_header Strict-Transport-Security "max-age=31536000" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript;
    gzip_min_length 1000;

    # Proxy to Node.js
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # API endpoint (increase timeout)
    location /api/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Connection '';
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|svg|woff|woff2|ttf)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### Step 5: Enable Nginx Site
```bash
# Create symlink
sudo ln -s /etc/nginx/sites-available/yourdomain.com \
            /etc/nginx/sites-enabled/yourdomain.com

# Test Nginx config
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

### Step 6: Setup SSL (Let's Encrypt)
```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Get certificate
sudo certbot certonly --nginx -d yourdomain.com -d www.yourdomain.com

# Auto-renew
sudo systemctl enable certbot.timer
```

### Step 7: Verify
1. Visit `https://yourdomain.com`
2. Test download functionality
3. Check PM2 logs: `pm2 logs`

✅ **Done! Self-hosted and secure!**

---

## 🔐 SECURITY CHECKLIST

- [ ] Update `ALLOWED_ORIGINS` to your domain
- [ ] Set `NODE_ENV=production`
- [ ] Enable HTTPS/SSL
- [ ] Configure firewall rules
- [ ] Setup rate limiting
- [ ] Enable CORS properly
- [ ] Disable debug logging
- [ ] Setup monitoring/alerting
- [ ] Regular backups
- [ ] Update dependencies: `npm update`

---

## 📊 MONITORING & LOGS

### Vercel
```bash
# View logs
vercel logs --prod

# Real-time logs
vercel logs --prod --follow
```

### Cloudflare
- Dashboard → Your Domain → Analytics
- View requests, cache, performance

### DigitalOcean
- App Platform → App → Logs
- Real-time application logs

### Self-Hosted (PM2)
```bash
# View logs
pm2 logs facebook-downloader

# Clear logs
pm2 flush

# Restart app
pm2 restart facebook-downloader
```

---

## 🆘 TROUBLESHOOTING

### App won't start
```bash
# Check logs
pm2 logs facebook-downloader

# Check port 3000 is available
lsof -i :3000

# Kill process on port
kill -9 <PID>
```

### 502 Bad Gateway
- Check if Node app is running: `pm2 list`
- Check logs: `pm2 logs`
- Restart: `pm2 restart facebook-downloader`
- Check firewall rules

### CORS errors
- Verify `ALLOWED_ORIGINS` includes your domain
- Clear browser cache
- Test with curl:
```bash
curl -X POST https://yourdomain.com/api/download \
  -H "Content-Type: application/json" \
  -d '{"url":"https://www.facebook.com/watch/?v=123"}'
```

### Slow downloads
- Check server CPU/memory: `htop`
- Check network: `iftop`
- Check API logs
- Increase timeout in `.env`

---

## 📈 SCALING

As traffic grows:

### Vercel
- Automatically scales ✅
- Pay per execution

### Cloudflare
- Automatically scales ✅
- Free tier very generous

### Self-Hosted
1. Add more servers
2. Setup load balancer (Nginx, HAProxy)
3. Database replication (if needed)
4. Redis cache
5. CDN (Cloudflare, AWS CloudFront)

---

## 🎯 FINAL CHECKLIST

- [ ] Domain registered
- [ ] DNS configured
- [ ] SSL/HTTPS enabled
- [ ] App deployed
- [ ] Environment variables set
- [ ] Tested on mobile
- [ ] PWA installable
- [ ] Offline mode works
- [ ] Analytics enabled
- [ ] Monitoring setup
- [ ] Backups configured
- [ ] Team invited (if needed)

---

## 📞 SUPPORT

Having issues? Check:

1. Logs (server/platform specific)
2. This guide
3. Main README.md
4. GitHub Issues
5. Platform documentation

---

**Your app is now live! 🎉**

Share it, test it, improve it!
