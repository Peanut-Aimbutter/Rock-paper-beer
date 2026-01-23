# Testing Guide - Rock Paper Beer

## 🧪 Test Environment

We've created a dedicated **test environment** to safely test both Player A and Player B perspectives without affecting production code.

### Access the Test Environment:
1. Go to: **http://localhost:5173/test.html**
2. You'll see a split-screen with two game windows (Player A on left, Player B on right)

### How to Test Using Test Page:

#### Step 1: Create a New Game
- Click **"🆕 New Game"** button at the top
- This will reload both windows with a fresh test session

#### Step 2: Player A Side (Left Window)
- Enter a nickname (e.g., "Alice")
- Click "Start Game"
- Choose Rock, Paper, or Beer
- You'll see the share link appear
- The link looks like: `http://localhost:5173/game/{gameId}`
- **Wait** - you should now see the game view with your choice and a waiting message

#### Step 3: Player B Side (Right Window)
- The right window should still be fresh
- You can either:
  - **Option A**: Manually paste the share link in the browser address bar
  - **Option B**: Wait for the interface to guide you

- Enter a nickname for Player B (e.g., "Bob")
- Click "Start Game"
- You should see Player A's choice displayed
- Select your move (Rock, Paper, or Beer)

#### Step 4: See Results
- Both windows should automatically show the result
- Winner highlighted with 🎉
- Loser shown with 😔
- Draw shown with 🤝

#### Step 5: Test Persistence
- **Refresh Player A window** - should resume their game without re-entering nickname
- **Refresh Player B window** - should resume their game without re-entering nickname
- All game state should persist

---

## 🚀 Actual Testing (After Development)

When ready to test the real deployed version:

### Browser Setup:
1. **Window/Browser 1** (Player A):
   - Go to your deployed URL (e.g., `https://your-app.vercel.app`)
   - Enter your nickname
   - Choose Rock/Paper/Beer
   - Copy the share link

2. **Window/Browser 2** (Player B):
   - Paste the share link in address bar
   - Enter your nickname
   - See Player A's choice
   - Make your choice
   - See results

### Test Scenarios:
- ✅ Fresh game creation
- ✅ Game joining via link
- ✅ Page refresh during wait
- ✅ Page refresh after choosing
- ✅ Page refresh after results
- ✅ Multiple games in sequence
- ✅ Draw/rematch flow

---

## 📋 Known Issues Being Fixed:
- ~~Player A doesn't see results~~ ✅ Fixed
- ~~Page refresh shows login again~~ ✅ Fixed
- Player names display in some places (cosmetic)

---

## 🔧 Clear Test Data:

If you want to reset all test data:
1. Click **"🗑️ Clear All Data"** on the test page, OR
2. Open DevTools (F12)
3. Go to: **Application** → **Session Storage**
4. Delete the entry for `http://localhost:5173`
5. Refresh both windows

---

## 💻 Technical Stack:
- **Frontend**: Vanilla JS + Vite (port 5173)
- **Backend**: Node.js + Express (port 3000)
- **Database**: SQLite (`data/games.db`)
- **State Management**: sessionStorage (persists per browser session)

---

## 🌐 Deployment to Vercel:

### Pre-Deployment Checklist:
- [ ] Test passes through full game flow
- [ ] Page refresh works without losing state
- [ ] Both players see correct results
- [ ] Share link works for joining

### Vercel Configuration:
```json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "env": {
    "API_BASE": "/api"
  }
}
```

### Environment Variables Needed:
- `DATABASE_PATH`: Path to SQLite database (usually handled by Node.js)
- `NODE_ENV`: "production"

### Deployment Steps:
1. Create Vercel account (if not already)
2. Connect your GitHub repository
3. Configure build settings (see above)
4. Deploy backend separately or use Vercel Functions

**Note**: Vercel is better for frontend-only. For full-stack, consider:
- **Railway.app** (easier for full-stack)
- **Render.com** (free tier available)
- **Fly.io** (good Node.js support)

---

## 🎯 What's Next:

### After Testing:
1. ✅ Core game flow working
2. 🟡 UI Layout (Pokemon battle style) - not yet implemented
3. 🟡 Animations and visual polish
4. 🟡 Mobile responsiveness
5. 🟡 Deployment configuration

---

## 📞 Need Help?

Check your browser's **Developer Console** (F12) for debug logs:
- Game state changes
- API calls
- Polling updates
- Any errors
