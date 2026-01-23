# Rock Paper Beer - Project State & Context

**Last Updated:** January 23, 2026  
**Version:** v2 (Complete - Gen 2 Pokemon, Dual Language, Nicknames)

---

## 🎯 PROJECT OVERVIEW

**What is this?**
- Async multiplayer Rock Paper Beer game (no scissors - beer instead)
- Dual language support (English/Dutch)
- Gen 2 Pokemon (Gold/Silver) themed UI with pixel art aesthetic
- Meme avatars with custom nicknames
- Run/Forfeit mechanics
- Confetti animations on win

**Stack:**
- Backend: Node.js + Express (port 3000)
- Frontend: Vanilla JavaScript + Vite (port 5173)
- Database: SQLite at `data/games.db`
- No frameworks, no login - UUID-based game IDs

---

## ✅ COMPLETED FEATURES (v2)

### Backend
- ✅ Rock/Paper/Beer game logic (no scissors)
- ✅ Run/Forfeit mechanics (4th button option)
- ✅ Database schema with games table (id, playerA_choice, playerB_choice, status, winner, timestamps)
- ✅ API endpoints: POST /api/games, GET /api/games/:id, POST /api/games/:id/choice
- ✅ Validation: accepts rock, paper, beer, run choices
- ✅ Status flow: waiting_A → waiting_B → completed/draw/forfeit

### Frontend UI
- ✅ Nickname modal lobby (appears before home page)
  - Max 15 characters
  - Persists in localStorage
  - Generates random if skipped
- ✅ Home page with 3 choice buttons (rock/paper/beer)
- ✅ Battle arena with player avatars (8 meme emojis: 😎🤡😭🤖😡🐱🤨🐸)
- ✅ Custom player nicknames displayed instead of "Challenger A/B"
- ✅ Choice buttons + Run button (4 total)
- ✅ Result display showing both choices + winner/draw/forfeit
- ✅ Share link with copy button
- ✅ Confetti animation on win

### Styling
- ✅ Gen 2 Pokemon (Gold/Silver) palette
  - Gold: #d4a574
  - Silver: #c0c0c0
  - Red: #ff6b6b (HP bar red)
  - Blue: #4a90e2 (Water-type blue)
  - Yellow: #ffd700 (Electric-type)
  - Green: #51cf66 (Grass-type)
- ✅ Pixel art borders (3-4px solid, 3D inset/outset effects, no rounded corners)
- ✅ Removed rounded corners for retro GameBoy feel
- ✅ Header with gold border and glitch animation on title
- ✅ Battle arena grid layout (4 rows: player A, battle title, choices/results, player B)
- ✅ Button hover effects with 3D pressed animation
- ✅ All sections styled with pixel borders and gold/silver accents

### Internationalization (i18n)
- ✅ English/Dutch toggle buttons in header
- ✅ 25+ translation keys in i18n object
- ✅ localStorage persists language choice
- ✅ Updates all [data-en][data-nl] attributes on language switch
- ✅ Placeholder text updates dynamically

### Bug Fixes (from user testing)
- ✅ Fixed Player B routing: Now properly shows choice section when joining
- ✅ Fixed locked message: Shows actual choice ("🍺 Beer locked in!" not generic)
- ✅ Added nickname system: Displays custom names in battle arena
- ✅ Enhanced Pokemon visuals: Gen 2 palette + pixel borders applied throughout

---

## 📁 FILE STRUCTURE

```
RockPaperScissors/
├── server.js                    # Express server, API endpoints
├── database.js                  # SQLite operations (createGame, updateChoice, forfeitGame)
├── validation.js                # Input validation (isValidUUID, isBannedWord)
├── package.json                 # Dependencies, scripts (npm run dev)
├── vite.config.js              # Vite configuration
├── data/
│   └── games.db                 # SQLite database
├── client/
│   ├── index.html              # HTML structure with nickname modal
│   ├── app.js                  # Client logic (765 lines)
│   ├── styles.css              # Gen 2 Pokemon styling (913 lines)
│   └── (auto-compiled by Vite)
└── (git repo with commit history)
```

---

## 🔧 KEY TECHNICAL DETAILS

### Database Schema
```sql
CREATE TABLE games (
  id TEXT PRIMARY KEY,
  playerA_choice TEXT,
  playerB_choice TEXT,
  status TEXT,           -- waiting_A, waiting_B, completed, draw, forfeit
  winner TEXT,           -- A, B, draw, or null
  created_at TIMESTAMP,
  updated_at TIMESTAMP
)
```

### Game Rules
- Rock beats Beer
- Paper beats Rock
- Beer beats Paper
- Run loses immediately (forfeit)
- Draw if both choose same

### app.js State Variables
```javascript
let currentGameId = null;           // UUID of current game
let playerRole = 'A' or 'B';        // Which player you are
let playerNickname = '';            // User's custom nickname
let playerANickname = '';           // Player A's nickname
let playerBNickname = '';           // Player B's nickname
let playerAAvatar = '😎';           // Random emoji
let playerBAvatar = '🤡';           // Random emoji
let currentLanguage = 'en';         // Language preference
let pollInterval = null;            // 2-second poll timer
```

### Key Functions
- `setupNicknameModal()` - Modal entry point
- `createGame(choice)` - Player A creates game with choice
- `loadGame(gameId)` - Player B joins via share link
- `updateGameState()` - Polls server for changes
- `renderGameState(game)` - Displays correct screen based on status
- `renderResults(game)` - Shows win/loss/draw/forfeit
- `submitChoice(choice)` - Player submits their choice
- `triggerConfetti()` - 100 falling particles with gravity
- `updateLanguage(lang)` - Switches EN/NL

### Polling Flow
1. Player A creates game → shows share link → starts polling every 2 seconds
2. Player B clicks link → joins as B → polls every 2 seconds
3. On update: `renderGameState()` displays correct view
4. Polling stops when game reaches terminal state (completed/draw/forfeit)

### localStorage Keys
```javascript
player_nickname          // User's chosen nickname (persists across refreshes)
language                 // 'en' or 'nl' (language preference)
rps_game                 // {gameId, role, avatarA, nicknameA, avatarB, nicknameB}
```

---

## 🎨 Styling Summary

### Colors (CSS Variables)
```css
--gold: #d4a574;           /* Primary - buttons, borders */
--silver: #c0c0c0;         /* Secondary - text */
--red: #ff6b6b;            /* Accent - VS text, forfeit */
--blue: #4a90e2;           /* Accent - draw section */
--yellow: #ffd700;         /* Accent - gold bright */
--green: #51cf66;          /* Accent - success states */
```

### 3D Effects
- Buttons: `box-shadow: -2px -2px 0 white, 2px 2px 0 black;` (beveled)
- Hover: `transform: translate(-1px, -1px)` (pressed effect)
- Active: `transform: translate(1px, 1px)` (deeper press)

### Pixel Art Elements
- No border-radius (all 0)
- 3-4px solid borders
- Inset box-shadows for depth
- Monospace font only (Courier New)
- Text-shadow for glow effects

---

## 🚀 HOW TO RUN

### Development
```bash
npm run dev              # Runs both servers concurrently
# Server: http://localhost:3000
# Client: http://localhost:5173
```

### Individual servers
```bash
npm run dev:server       # Node server only
npm run dev:client       # Vite client only
```

### Stop servers
```powershell
Get-Process node | Stop-Process -Force
```

---

## 🐛 KNOWN ISSUES / TESTING STATUS

**Last tested:** January 23, 2026
- ✅ Nickname modal shows before home page
- ✅ Home page buttons work (rock/paper/beer)
- ✅ Share link generates correctly
- ✅ Player B can join and see correct screen
- ✅ Choice buttons work for both players
- ✅ Results display with correct winner
- ✅ Language toggle works (EN/NL)
- ✅ Confetti animates on win
- ✅ Gen 2 styling visible

**Not yet tested thoroughly:**
- [ ] Full game flow end-to-end in real browsers
- [ ] Run/forfeit button behavior
- [ ] Draw condition
- [ ] Mobile responsiveness
- [ ] Cross-browser compatibility

---

## 📝 NEXT STEPS (For Future Sessions)

1. **Test end-to-end** - Run full game in two browser tabs/windows
   - Test all 3 choices (rock, paper, beer)
   - Test run/forfeit
   - Test draw condition
   - Verify nicknames display correctly

2. **Polish & QA**
   - Check mobile layout
   - Fix any visual bugs
   - Verify confetti works properly
   - Test language switching mid-game

3. **Optional Enhancements**
   - Add rematch button (quick restart without new URL)
   - Add game history/stats
   - Add sound effects
   - Add Pokemon sprite graphics (vs emojis)
   - Add HP bars with animation

4. **Deployment**
   - Build for production
   - Deploy to hosting (Vercel, Heroku, etc.)
   - Create public GitHub repo

---

## 🔄 TO CONTINUE IN NEW CHAT

Simply ask me:
> "Read PROJECT_STATE.md and brief me on Rock Paper Beer status. What should we work on?"

Or if you want specific functionality:
> "Check PROJECT_STATE.md - I want to add [feature]. How do we implement it?"

I'll immediately understand the full project state and can continue work efficiently.

---

## 📖 CODE NAVIGATION

**Quick lookup guide:**
- **Game creation logic:** [server.js](server.js) lines ~70-110
- **Choice submission:** [server.js](server.js) lines ~130-180
- **Win logic:** [database.js](database.js) function `determineWinner()`
- **UI routing:** [app.js](app.js) function `initRouting()`
- **Modal setup:** [app.js](app.js) function `setupNicknameModal()`
- **Battle display:** [app.js](app.js) function `renderGameState()`
- **Styling:** [styles.css](client/styles.css) - search for `:root` for color vars

---

**This file is the source of truth for project state. Update it if architecture or major features change.**
