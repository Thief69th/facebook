# ⚡ 5-MINUTE QUICK START GUIDE

Get Facebook Video Downloader running in 5 minutes. Choose your path below.

---

## 🎯 Quick Choose Your Path

### 🚀 Fastest: Deploy to Vercel (3 minutes)
Go straight to **Option 1: Vercel**

### 💻 Local Development (5 minutes)
Go straight to **Option 2: Local Setup**

### ☁️ Advanced: Cloudflare Workers (5 minutes)
Go straight to **Option 3: Cloudflare**

---

## Option 1: Vercel Deployment (FASTEST)

### Step 1: Create Account (1 min)
1. Go to [vercel.com](https://vercel.com)
2. Click "Sign Up"
3. Use GitHub/Google to signup

### Step 2: Deploy (1 min)
```bash
npm install -g vercel
vercel login
cd facebook-video-downloader
vercel deploy --prod
```

### Step 3: Set Variables (1 min)
1. Go to [vercel.com/dashboard](https://vercel.com/dashboard)
2. Click your project
3. Settings → Environment Variables
4. Add: `ALLOWED_ORIGINS=https://vercelxxxx.vercel.app`
5. Redeploy

### Done! ✅
Your app is live. Share the Vercel URL with friends!

---

## Option 2: Local Development

### Step 1: Setup (2 min)
```bash
# Clone or extract files
cd facebook-video-downloader

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
```

### Step 2: Start Server (1 min)
```bash
npm run dev
```

### Step 3: Open Browser (1 min)
```
Visit: http://localhost:3000
```

### Test:
1. Try pasting: `https://www.facebook.com/watch/?v=123456789`
2. Click "Download"
3. See results

### Done! ✅
App is running locally!

---

## Option 3: Cloudflare Workers

### Step 1: Setup (2 min)
```bash
npm install -g wrangler
wrangler login
# Authorize in browser
```

### Step 2: Deploy (1 min)
```bash
# Edit wrangler.toml
# Change "yourdomain.com" to your domain

wrangler publish
```

### Step 3: Configure DNS (2 min)
1. Go to [dash.cloudflare.com](https://dash.cloudflare.com)
2. Select your domain
3. DNS → Add CNAME
4. Wait 5-10 minutes

### Done! ✅
App is live on Cloudflare!

---

## 📱 Test on Mobile

### Android
1. Open the app in Chrome
2. Tap menu (three dots)
3. Tap "Install app"
4. Done! App on home screen

### iPhone
1. Open the app in Safari
2. Tap Share button
3. Select "Add to Home Screen"
4. Done! App on home screen

---

## ✅ Verify Everything Works

### Test Checklist
```
☑ App loads in browser
☑ Can paste URL in input
☑ Download button works
☑ Get video title
☑ Get thumbnail
☑ Download links appear
☑ Can copy link
☑ Works offline (after visiting once)
☑ PWA installs on mobile
☑ Dark mode toggle works
```

---

## 🆘 Quick Troubleshooting

### App won't load
```bash
# Check if server is running
npm run dev

# Check http://localhost:3000 in browser
# Check console for errors (F12)
```

### Download not working
```
1. Make sure URL is public Facebook video
2. Try different video
3. Check browser console for errors
4. Check API timeout (may need >10s)
```

### CORS error
```
Update .env:
ALLOWED_ORIGINS=http://localhost:3000

Restart: npm run dev
```

### Still stuck?
1. Check README.md
2. Check DEPLOYMENT.md
3. Open an issue on GitHub

---

## 🎓 Next Steps

### Learn the Code
1. Open `index.html` - See HTML structure
2. Open `style.css` - See design system
3. Open `script.js` - See JavaScript logic
4. Open `server.js` - See backend API
5. Open `service-worker.js` - See offline support

### Customize It
1. Change colors in `style.css`
2. Change title in `index.html`
3. Add new features in `script.js`
4. Deploy again!

### Deploy to Production
1. Follow full guide in DEPLOYMENT.md
2. Set custom domain
3. Setup SSL (automatic on Vercel/Cloudflare)
4. Share with world! 🚀

---

## 📞 Need Help?

### Files to Check
- **README.md** - Complete guide
- **DEPLOYMENT.md** - Detailed deployment steps
- **PROJECT_SUMMARY.md** - Architecture & features
- **Script comments** - Code explanations

### Common Questions

**Q: Can I use this commercially?**
A: Yes! MIT License - free for any use.

**Q: Is my data safe?**
A: Yes! No tracking, no analytics, no storage.

**Q: Can I modify the design?**
A: Yes! Customize colors, fonts, layout in CSS.

**Q: How do I add support for other platforms?**
A: Modify the URL validation and extraction logic in `server.js`.

**Q: Does it work offline?**
A: Partially - UI works offline, API calls need internet.

---

## 🎉 Congratulations!

You now have a fully functional **Facebook Video Downloader PWA** running!

### What You Have:
✅ Fast loading app
✅ Mobile responsive design
✅ Offline support
✅ PWA installable
✅ Dark mode
✅ Secure API
✅ Rate limiting
✅ Professional docs

### You're Ready To:
🚀 Deploy to production
📱 Install on mobile
🎨 Customize design
👥 Share with friends
📚 Learn web development
💰 Monetize (if desired)

---

## 🚀 One-Liner Deploy Commands

### Vercel
```bash
vercel deploy --prod
```

### Cloudflare
```bash
wrangler publish
```

### Local (for testing)
```bash
npm start
```

---

**That's it! You're done. Enjoy!** 🎉

Questions? Check the docs or open an issue.

Happy coding! 💻
