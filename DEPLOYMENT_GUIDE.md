# Deployment Planning - Rock Paper Beer

## 🎯 Your Question: Vercel vs Others?

**Vercel** is excellent for frontends, but **not ideal for full-stack Node.js apps** with persistent databases. Here's why:

### Vercel Limitations:
- ❌ **Ephemeral Filesystem**: SQLite database gets deleted when deployment updates
- ❌ **Serverless Only**: Can't run a continuous Express server
- ❌ **Cold Starts**: API responses slow after inactivity
- ⚠️ Edge Runtime limitations

### Better Options for Your Rock Paper Beer App:

#### 1. **Railway.app** ⭐ RECOMMENDED
- ✅ Full-stack Node.js support
- ✅ PostgreSQL/SQLite support
- ✅ Persistent storage for database
- ✅ Easy GitHub integration
- ✅ $5-20/month (very affordable)
- ✅ Perfect for your use case

**Setup**: 
```bash
# Push to GitHub, connect to Railway
# Railway auto-detects Node.js + builds
```

#### 2. **Render.com**
- ✅ Similar to Railway
- ✅ Free tier available
- ✅ Easy deployment
- ✅ Better for learning

#### 3. **Fly.io**
- ✅ Great performance
- ✅ Global deployment
- ✅ SQLite support with persistence
- ✅ More complex setup
- ✅ $5+/month

#### 4. **Heroku** (Was best, now deprecated)
- ❌ Removed free tier in Nov 2022
- Now costs $7+/month minimum

---

## 🏗️ Current Architecture Review

Your app is currently:
```
Frontend (Vite) ─── API Calls ──→ Backend (Express)
  Port 5173                         Port 3000
                                       ↓
                                  SQLite DB
                                  (data/games.db)
```

### To Deploy Successfully:

#### Option A: Deploy Frontend to Vercel + Backend to Railway (Recommended for Learning)
```
Vercel (Frontend)
  └─→ API calls to Railway (Backend + DB)
```

**Advantages**:
- Vercel for super-fast frontend CDN
- Railway for reliable backend
- Decoupled = easier to scale

**Setup Steps**:
1. Deploy backend to Railway first (get API URL)
2. Update frontend to use Railway API URL
3. Deploy frontend to Vercel

#### Option B: Deploy Everything to Railway (Simpler)
```
Railway
  ├─ Frontend (Vite build)
  └─ Backend (Express)
  └─ SQLite DB
```

**Advantages**:
- Single platform = simpler
- Everything in one place
- Easier to manage secrets

**Setup Steps**:
1. Create `Procfile` for Railway
2. Push to GitHub
3. Connect to Railway
4. Done!

---

## 📝 Required Changes for Deployment

### 1. **Remove Hard-Coded localhost**

**Current (Won't Work in Deployment):**
```javascript
const API_BASE = '/api';  // This is good! 
```

Your code already uses relative URLs - **good!**

### 2. **Environment Variables**

Create `.env` file (don't commit to git):
```
NODE_ENV=production
DATABASE_PATH=data/games.db
PORT=3000
```

Create `.env.example` (commit this):
```
NODE_ENV=production
DATABASE_PATH=data/games.db
PORT=3000
```

### 3. **Update server.js** (if needed)

```javascript
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DATABASE_PATH || 'data/games.db';

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
```

### 4. **Build for Production**

Your `package.json` already has:
```json
"build": "vite build"
```

This creates a `dist/` folder ready for serving.

---

## 🚀 Recommended Deployment Path

### Step 1: Prepare Repository
```bash
# 1. Create GitHub repo (if not already)
git init
git add .
git commit -m "Initial commit"
git push origin main

# 2. Create .gitignore
echo "node_modules/" > .gitignore
echo ".env" >> .gitignore
echo "dist/" >> .gitignore
echo "data/*.db" >> .gitignore
```

### Step 2: Deploy to Railway
```
1. Go to railway.app
2. Click "New Project" 
3. Select "Deploy from GitHub"
4. Choose your repository
5. Railway auto-detects Node.js
6. Add environment variables
7. Deploy!
```

Railway automatically:
- Runs `npm install`
- Builds with `npm run build`
- Runs with `npm start` or detected script

### Step 3: Test in Production
```
Railway gives you a public URL like:
https://rock-paper-beer-production.up.railway.app

Test the game flow exactly like locally
```

### Step 4: (Optional) Add Custom Domain
```
Railway → Project Settings → Domains
Add your domain (vercel.app, custom domain, etc.)
```

---

## 💾 Database Persistence

### Important: SQLite Limitations

**Problem**: SQLite files need persistent storage on disk.

**Railway Solution**: Built-in persistent volumes
```
Railway automatically provides /data directory
Your database survives deployments
```

**If using Vercel (Serverless)**: Not recommended for SQLite
- Games would disappear on deployment
- Use PostgreSQL instead

---

## 📊 Cost Comparison

| Platform | Min Cost | Best For |
|----------|----------|----------|
| Railway | $5/month | Full-stack Node.js ⭐ |
| Render | Free (limited) | Learning projects |
| Fly.io | $5/month | Global performance |
| Vercel | Free (frontend only) | Frontend only |
| Heroku | $7/month | Legacy projects |

---

## 🔐 Security Checklist

Before deploying:
- [ ] Remove `console.log()` statements
- [ ] Add input validation (you have this)
- [ ] Use HTTPS only (platforms auto-enable)
- [ ] Don't commit `.env` file
- [ ] Set strong database backups
- [ ] Add rate limiting (optional but good)

---

## 🎮 Testing in Production

After deployment to Railway:
1. Open the public URL
2. Player A creates game
3. Copy share link
4. Open incognito/different browser
5. Paste link and join
6. Verify both players see results
7. Test page refresh persistence

---

## Next Steps

### Immediate (Before Deployment):
- [x] Create test environment (done!)
- [ ] Test full game flow thoroughly
- [ ] Verify persistence works

### Soon (For Deployment):
- [ ] Create `.env` configuration
- [ ] Update `server.js` for production
- [ ] Create Procfile for Railway
- [ ] Set up GitHub repository
- [ ] Deploy to Railway

### Later (Polish):
- [ ] Pokemon battle UI layout
- [ ] Mobile responsive design
- [ ] Add animations
- [ ] Consider multiplayer features (chat, leaderboard)

---

## Questions?

This guide covers the basics. You're welcome to ask about:
- Specific Railway configuration
- Environment variables
- Database backups
- Custom domains
- Scaling considerations

Let me know when you're ready to deploy!
