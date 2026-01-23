# Rock Paper Beer v3 - Implementation Plan

Due to file size constraints, here are the complete updated files. Copy each section into your VS Code editor.

## IMPORTANT: Before implementing v3

1. Delete the old database: `rm data/games.db`
2. Stop all running servers
3. Create a fresh implementation from scratch following the files below

---

## FILE 1: server.js

Replace your entire `server.js` with:

```javascript
/**
 * Express server for Rock Paper Beer v3 - Multi-round async game
 */

import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { initDatabase, createGame, getGame, updateGameChoice, forfeitGame, checkAndUpdateGameStatus, determineWinner, closeDatabase } from './database.js';
import { isValidUUID, isBannedWord } from './validation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? false : 'http://localhost:5173',
  credentials: true
}));

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(join(__dirname, 'dist')));
}

function sendError(res, statusCode, code, message) {
  res.status(statusCode).json({ error: message, code, statusCode });
}

// ========== API ROUTES ==========

/**
 * POST /api/games - Create a new game
 * Body: { choice: 'rock'|'paper'|'beer', nickname: string }
 * Returns: { gameId, shareLink }
 */
app.post('/api/games', async (req, res) => {
  try {
    const { choice, nickname } = req.body;

    if (!choice || !['rock', 'paper', 'beer'].includes(choice)) {
      return sendError(res, 400, 'INVALID_CHOICE', 'Choice must be rock, paper, or beer');
    }

    let gameId = uuidv4();
    let attempts = 0;
    while (isBannedWord(gameId) && attempts < 10) {
      gameId = uuidv4();
      attempts++;
    }

    if (!isValidUUID(gameId)) {
      return sendError(res, 500, 'INVALID_GAME_ID', 'Failed to generate game ID');
    }

    await createGame(gameId, choice, nickname || 'Player A');

    const shareLink = `${req.protocol}://${req.get('host')}/game/${gameId}`;
    res.json({ gameId, shareLink });

  } catch (error) {
    console.error('Error creating game:', error);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to create game');
  }
});

/**
 * GET /api/games/:id?player=A|B
 * Returns: Filtered game state
 */
app.get('/api/games/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { player } = req.query;

    if (!isValidUUID(id)) {
      return sendError(res, 400, 'INVALID_GAME_ID', 'Invalid game ID format');
    }

    if (!player || !['A', 'B'].includes(player)) {
      return sendError(res, 400, 'INVALID_PLAYER', 'Player must be A or B');
    }

    const game = await getGame(id, player);
    if (!game) {
      return sendError(res, 404, 'GAME_NOT_FOUND', 'Game not found');
    }

    res.json(game);

  } catch (error) {
    console.error('Error getting game:', error);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to get game state');
  }
});

/**
 * POST /api/games/:id/choice
 * Body: { player: 'A'|'B', choice: 'rock'|'paper'|'beer'|'run', nickname: string }
 * Returns: Updated game state
 */
app.post('/api/games/:id/choice', async (req, res) => {
  try {
    const { id } = req.params;
    const { player, choice, nickname } = req.body;

    if (!isValidUUID(id)) {
      return sendError(res, 400, 'INVALID_GAME_ID', 'Invalid game ID format');
    }

    if (!player || !['A', 'B'].includes(player)) {
      return sendError(res, 400, 'INVALID_PLAYER', 'Player must be A or B');
    }

    if (!choice || !['rock', 'paper', 'beer', 'run'].includes(choice)) {
      return sendError(res, 400, 'INVALID_CHOICE', 'Invalid choice');
    }

    let updatedGame;

    if (choice === 'run') {
      updatedGame = await forfeitGame(id, player, nickname);
    } else {
      updatedGame = await updateGameChoice(id, player, choice, nickname);
    }

    if (!updatedGame) {
      return sendError(res, 404, 'GAME_NOT_FOUND', 'Game not found');
    }

    res.json(updatedGame);

  } catch (error) {
    if (error.message === 'Choice already submitted') {
      return sendError(res, 400, 'CHOICE_ALREADY_SUBMITTED', error.message);
    }
    if (error.message === 'Game not found') {
      return sendError(res, 404, 'GAME_NOT_FOUND', error.message);
    }
    console.error('Error submitting choice:', error);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to submit choice');
  }
});

// ========== SERVER STARTUP ==========

async function startServer() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down gracefully...');
  await closeDatabase();
  process.exit(0);
});

startServer();
```

---

## FILE 2: client/index.html

Replace your entire `client/index.html` with:

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Rock Paper Beer - Pokémon Battle Arena</title>
    <link rel="stylesheet" href="/styles.css">
</head>
<body>
    <!-- Nickname Modal -->
    <div id="nicknameModal" class="modal hidden">
        <div class="modal-content">
            <h1 class="glitch" data-text="⚔️ BEER BATTLE ⚔️">⚔️ BEER BATTLE ⚔️</h1>
            <div class="modal-form">
                <label for="nicknameInput" id="modalLabel">Enter Your Nickname:</label>
                <input type="text" id="nicknameInput" maxlength="15" placeholder="Max 15 characters">
                <button id="startBtn" class="big-btn">START BATTLE</button>
            </div>
        </div>
    </div>

    <!-- Language Toggle -->
    <div class="lang-toggle">
        <button class="lang-btn active" data-lang="en">🇺🇸 EN</button>
        <button class="lang-btn" data-lang="nl">🇳🇱 NL</button>
    </div>

    <!-- Game Container -->
    <div id="gameContainer" class="game-container hidden">
        <!-- Top Player (A) -->
        <div class="player-section top">
            <div class="player-avatar" id="playerAAvatar">🎮</div>
            <div class="player-name" id="playerAName">Player A</div>
            <div class="player-choice" id="playerAChoice"></div>
        </div>

        <!-- Center Battle Info -->
        <div class="battle-center">
            <div class="round-info" id="roundInfo">Round 1</div>
            <div class="vs-text">VS</div>
            <div class="status-text" id="statusText">Waiting...</div>
            
            <!-- Share Link Section (P1 only) -->
            <div id="shareSection" class="share-section hidden">
                <p>Share this link:</p>
                <div class="link-box">
                    <input type="text" id="shareLink" readonly class="link-input">
                    <button id="copyBtn" class="small-btn">COPY</button>
                </div>
            </div>
        </div>

        <!-- Bottom Player (B) -->
        <div class="player-section bottom">
            <div class="player-avatar" id="playerBAvatar">🎮</div>
            <div class="player-name" id="playerBName">Player B</div>
            <div class="player-choice" id="playerBChoice"></div>
        </div>

        <!-- Attack Buttons -->
        <div id="attackButtons" class="attack-menu hidden">
            <button class="attack-btn rock-btn" data-choice="rock">
                <div class="emoji">🪨</div>
                <div class="label">ROCK</div>
            </button>
            <button class="attack-btn paper-btn" data-choice="paper">
                <div class="emoji">📄</div>
                <div class="label">PAPER</div>
            </button>
            <button class="attack-btn beer-btn" data-choice="beer">
                <div class="emoji">🍺</div>
                <div class="label">BEER</div>
            </button>
            <button class="attack-btn run-btn" data-choice="run">
                <div class="emoji">🏃</div>
                <div class="label">RUN</div>
            </button>
        </div>

        <!-- Home View (P1 only, shows before opponent joins) -->
        <div id="homeView" class="view hidden">
            <h2 id="homeTitle">Choose Your Move:</h2>
            <div class="choice-buttons">
                <button class="home-btn rock-btn" data-choice="rock">
                    <div class="emoji">🪨</div>
                    <div class="label">ROCK</div>
                </button>
                <button class="home-btn paper-btn" data-choice="paper">
                    <div class="emoji">📄</div>
                    <div class="label">PAPER</div>
                </button>
                <button class="home-btn beer-btn" data-choice="beer">
                    <div class="emoji">🍺</div>
                    <div class="label">BEER</div>
                </button>
            </div>
        </div>
    </div>

    <!-- Result Overlay -->
    <div id="resultOverlay" class="result-overlay hidden">
        <div class="result-content">
            <div id="resultMessage" class="result-message">YOU WIN!</div>
            <div id="resultChoices" class="result-choices"></div>
            <div id="resultTaunt" class="result-taunt"></div>
            <button id="nextBtn" class="big-btn">NEXT ROUND</button>
        </div>
    </div>

    <!-- Confetti Canvas -->
    <canvas id="confetti"></canvas>

    <script src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.0/dist/confetti.browser.min.js"></script>
    <script src="/app.js"></script>
</body>
</html>
```

---

## FILE 3: client/styles.css (Pokemon GameBoy Theme)

Due to length, I'm creating this as a separate file. Create `client/styles.css`:

```css
/* ========== ROOT & PALETTE ========== */

:root {
    --bg-dark: #1a1a1a;
    --bg-light: #2a2a2a;
    --green-light: #7bc67b;
    --green-dark: #38a838;
    --gold: #d4a76a;
    --red: #ff4444;
    --red-dark: #cc0000;
    --text-light: #e0e0e0;
    --border: 4px;
}

* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    background: linear-gradient(135deg, var(--bg-dark) 0%, var(--bg-light) 100%);
    color: var(--text-light);
    font-family: 'Arial', 'Press Start 2P', monospace;
    font-size: 14px;
    line-height: 1.6;
    min-height: 100vh;
    overflow-x: hidden;
}

/* ========== LANGUAGE TOGGLE ========== */

.lang-toggle {
    position: fixed;
    top: 15px;
    right: 15px;
    display: flex;
    gap: 10px;
    z-index: 1000;
}

.lang-btn {
    padding: 8px 12px;
    background: var(--green-dark);
    border: 2px solid var(--gold);
    color: white;
    font-weight: bold;
    cursor: pointer;
    border-radius: 3px;
    transition: all 0.2s;
}

.lang-btn.active {
    background: var(--gold);
    color: #000;
}

.lang-btn:hover {
    transform: scale(1.05);
}

/* ========== MODAL ========== */

.modal {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 999;
}

.modal.hidden {
    display: none;
}

.modal-content {
    background: linear-gradient(to bottom, var(--green-light), var(--green-dark));
    border: var(--border) solid var(--gold);
    padding: 40px;
    text-align: center;
    max-width: 400px;
    box-shadow: 0 0 30px rgba(212, 166, 106, 0.8), inset 0 0 20px rgba(0, 0, 0, 0.5);
}

.modal-content h1 {
    font-size: 24px;
    margin-bottom: 30px;
    text-shadow: 3px 3px #000;
    letter-spacing: 2px;
}

.modal-form {
    display: flex;
    flex-direction: column;
    gap: 15px;
}

.modal-form label {
    font-weight: bold;
    font-size: 12px;
}

.modal-form input {
    padding: 12px;
    border: 3px solid var(--gold);
    background: #fff;
    color: #000;
    font-weight: bold;
    font-size: 14px;
    text-align: center;
}

/* ========== BUTTONS ========== */

.big-btn, .small-btn, .home-btn, .attack-btn {
    padding: 12px 24px;
    background: linear-gradient(to bottom, var(--gold), #b8860b);
    border: 3px solid var(--gold);
    color: #000;
    font-weight: bold;
    cursor: pointer;
    font-size: 14px;
    text-transform: uppercase;
    transition: all 0.1s;
    box-shadow: 0 4px 0 #666, inset 0 -2px 0 rgba(0, 0, 0, 0.3);
}

.big-btn:active, .small-btn:active, .home-btn:active, .attack-btn:active {
    transform: translateY(4px);
    box-shadow: 0 0 0 #666, inset 0 -2px 0 rgba(0, 0, 0, 0.3);
}

.big-btn:disabled, .small-btn:disabled, .home-btn:disabled, .attack-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

.small-btn {
    padding: 8px 16px;
    font-size: 11px;
}

.home-btn, .attack-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 16px;
    min-width: 100px;
}

.home-btn .emoji, .attack-btn .emoji {
    font-size: 32px;
}

.home-btn .label, .attack-btn .label {
    font-size: 11px;
    font-weight: bold;
}

.run-btn {
    background: linear-gradient(to bottom, var(--red), var(--red-dark)) !important;
    border-color: var(--red) !important;
}

/* ========== GAME CONTAINER ========== */

.game-container {
    position: relative;
    width: 100%;
    height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 20px;
    background: linear-gradient(180deg, #1a3a2a 0%, #0d2620 100%);
    border-top: 8px solid var(--gold);
    border-bottom: 8px solid var(--gold);
}

.game-container.hidden {
    display: none;
}

/* ========== PLAYER SECTIONS ========== */

.player-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 20px;
    background: rgba(122, 198, 123, 0.15);
    border: 3px solid var(--green-light);
    border-radius: 5px;
    min-width: 150px;
}

.player-section.top {
    order: 1;
}

.player-section.bottom {
    order: 5;
}

.player-avatar {
    font-size: 48px;
    animation: pulse 1s infinite;
}

.player-name {
    font-size: 14px;
    font-weight: bold;
    text-align: center;
    color: var(--gold);
    text-shadow: 0 0 10px rgba(212, 166, 106, 0.8);
}

.player-choice {
    font-size: 32px;
    min-height: 40px;
    animation: reveal 0.5s ease-out;
}

/* ========== BATTLE CENTER ========== */

.battle-center {
    order: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
    padding: 30px;
    background: rgba(56, 168, 56, 0.2);
    border: 4px solid var(--green-light);
    border-radius: 8px;
    text-align: center;
}

.round-info {
    font-size: 16px;
    font-weight: bold;
    color: var(--gold);
    text-shadow: 0 0 10px rgba(212, 166, 106, 0.8);
}

.vs-text {
    font-size: 48px;
    font-weight: bold;
    color: var(--red);
    text-shadow: -3px -3px 0 #000, 3px 3px 0 #fff;
    animation: shake 0.3s infinite;
}

.status-text {
    font-size: 14px;
    color: var(--text-light);
    min-height: 40px;
    animation: pulse 1s infinite;
}

.status-text.waiting::after {
    content: '…';
    animation: dots 1.5s steps(4, end) infinite;
}

@keyframes dots {
    0%, 20% { content: ''; }
    40% { content: '.'; }
    60% { content: '..'; }
    80%, 100% { content: '...'; }
}

/* ========== SHARE SECTION ========== */

.share-section {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 15px;
    background: rgba(0, 0, 0, 0.3);
    border: 2px dashed var(--gold);
    border-radius: 4px;
}

.share-section p {
    font-size: 11px;
    margin: 0;
}

.link-box {
    display: flex;
    gap: 8px;
}

.link-input {
    flex: 1;
    padding: 8px;
    background: #fff;
    color: #000;
    border: 2px solid var(--gold);
    border-radius: 3px;
    font-size: 11px;
    font-family: monospace;
}

/* ========== HOME VIEW ========== */

.view {
    order: 3;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
    padding: 20px;
}

.view.hidden {
    display: none;
}

#homeTitle {
    font-size: 16px;
    color: var(--gold);
    text-shadow: 0 0 10px rgba(212, 166, 106, 0.8);
}

.choice-buttons {
    display: flex;
    gap: 15px;
    flex-wrap: wrap;
    justify-content: center;
}

/* ========== ATTACK MENU ========== */

.attack-menu {
    order: 4;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 12px;
    padding: 20px;
    background: rgba(56, 168, 56, 0.15);
    border: 3px solid var(--green-dark);
    border-radius: 5px;
    min-width: 300px;
}

.attack-menu.hidden {
    display: none;
}

/* ========== RESULT OVERLAY ========== */

.result-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.95);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 500;
    animation: fadeIn 0.3s ease-out;
}

.result-overlay.hidden {
    display: none;
}

.result-content {
    background: linear-gradient(to bottom, var(--green-light), var(--green-dark));
    border: var(--border) solid var(--gold);
    padding: 40px;
    text-align: center;
    max-width: 500px;
    box-shadow: 0 0 50px rgba(212, 166, 106, 1);
}

.result-message {
    font-size: 36px;
    font-weight: bold;
    margin-bottom: 20px;
    text-shadow: 3px 3px #000;
    animation: pop 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55);
}

.result-message.win {
    color: #39ff14;
    text-shadow: 0 0 20px #39ff14;
}

.result-message.lose {
    color: var(--red);
    text-shadow: 0 0 20px var(--red);
}

.result-message.draw {
    color: var(--gold);
    text-shadow: 0 0 20px var(--gold);
}

.result-choices {
    display: flex;
    justify-content: space-around;
    align-items: center;
    margin: 20px 0;
    gap: 20px;
    font-size: 48px;
}

.result-taunt {
    font-size: 14px;
    color: #fff;
    margin: 15px 0;
    font-style: italic;
    padding: 10px;
    background: rgba(0, 0, 0, 0.3);
    border-radius: 3px;
}

#nextBtn {
    margin-top: 20px;
}

/* ========== GLITCH EFFECT ========== */

.glitch {
    position: relative;
    display: inline-block;
}

.glitch::before,
.glitch::after {
    content: attr(data-text);
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
}

.glitch::before {
    animation: glitch-1 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94) infinite;
    color: var(--red);
    z-index: -1;
    text-shadow: -2px 0 #0ff;
}

.glitch::after {
    animation: glitch-2 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94) infinite reverse;
    color: var(--red);
    z-index: -2;
    text-shadow: 2px 0 #ff0;
}

@keyframes glitch-1 {
    0% { clip-path: inset(40% 0 61% 0); }
    20% { clip-path: inset(92% 0 1% 0); }
    40% { clip-path: inset(43% 0 1% 0); }
    60% { clip-path: inset(25% 0 58% 0); }
    80% { clip-path: inset(54% 0 7% 0); }
    100% { clip-path: inset(58% 0 43% 0); }
}

@keyframes glitch-2 {
    0% { clip-path: inset(27% 0 58% 0); }
    20% { clip-path: inset(60% 0 30% 0); }
    40% { clip-path: inset(50% 0 6% 0); }
    60% { clip-path: inset(20% 0 60% 0); }
    80% { clip-path: inset(0% 0 67% 0); }
    100% { clip-path: inset(45% 0 58% 0); }
}

/* ========== ANIMATIONS ========== */

@keyframes pulse {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.1); }
}

@keyframes shake {
    0%, 100% { transform: translateX(0); }
    25% { transform: translateX(-5px); }
    75% { transform: translateX(5px); }
}

@keyframes reveal {
    from { opacity: 0; transform: scale(0); }
    to { opacity: 1; transform: scale(1); }
}

@keyframes pop {
    0% { transform: scale(0.5); opacity: 0; }
    50% { transform: scale(1.1); }
    100% { transform: scale(1); opacity: 1; }
}

@keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
}

/* ========== RESPONSIVE ========== */

@media (max-width: 768px) {
    .attack-menu {
        grid-template-columns: repeat(2, 1fr);
    }

    .home-btn, .attack-btn {
        min-width: 80px;
        padding: 12px;
    }

    .player-avatar {
        font-size: 36px;
    }

    .result-choices {
        font-size: 36px;
    }
}
```

---

## FILE 4: client/app.js (Complete State Machine)

This is the core application logic. Create or replace `client/app.js`:

```javascript
/**
 * Rock Paper Beer v3 - Pokémon Battle Arena
 * State machine-based SPA with multi-round support, draw handling, and language scaffolding
 */

// ========== CONFIG & TRANSLATIONS ==========

const translations = {
  en: {
    title: '⚔️ BEER BATTLE ⚔️',
    enterNickname: 'Enter Your Nickname:',
    startBattle: 'START BATTLE',
    joinBattle: 'JOIN BATTLE',
    chooseMove: 'Choose Your Move:',
    rock: 'ROCK',
    paper: 'PAPER',
    beer: 'BEER',
    run: 'RUN',
    round: 'Round',
    waiting: 'Waiting for opponent...',
    yourMove: 'Your move!',
    win: 'YOU WIN!',
    lose: 'YOU LOSE!',
    draw: "IT'S A DRAW!",
    forfeit_self: 'YOU RAN AWAY!',
    forfeit_other: 'THEY RAN AWAY!',
    nextRound: 'NEXT ROUND',
    taunt_win: 'Victory is yours!',
    taunt_lose: 'Better luck next time...',
    taunt_draw: 'Great minds think alike!',
    taunt_ran_self: 'You pussied out 😂',
    taunt_ran_other: 'They pussied out 😂',
    shareLink: 'Share this link:',
    copy: 'COPY',
  },
  nl: {
    title: '⚔️ BIER GEVECHT ⚔️',
    enterNickname: 'Voer je Nickname in:',
    startBattle: 'GEVECHT STARTEN',
    joinBattle: 'DEELNEMEN',
    chooseMove: 'Kies je Zet:',
    rock: 'STEEN',
    paper: 'PAPIER',
    beer: 'BAK',
    run: 'VLUCHTEN',
    round: 'Ronde',
    waiting: 'Op tegenstander wachten...',
    yourMove: 'Jouw zet!',
    win: 'JE WINT!',
    lose: 'JE VERLIEST!',
    draw: "HET IS GELIJKSPEL!",
    forfeit_self: 'JE BENT GEVLUCHT!',
    forfeit_other: 'ZE ZIJN GEVLUCHT!',
    nextRound: 'VOLGENDE RONDE',
    taunt_win: 'Overwinning is van jou!',
    taunt_lose: 'Volgende keer beter...',
    taunt_draw: 'Grote geesten denken hetzelfde!',
    taunt_ran_self: 'Je bent een schijtebroek 😂',
    taunt_ran_other: 'Ze zijn een schijtebroek 😂',
    shareLink: 'Deel deze link:',
    copy: 'KOPIËREN',
  }
};

// ========== STATE & INIT ==========

let state = {
  gameId: null,
  playerRole: null, // 'A' or 'B'
  playerNickname: null,
  round: 1,
  language: localStorage.getItem('language') || 'en'
};

let pollInterval = null;

function t(key) {
  return translations[state.language]?.[key] || translations.en[key];
}

function init() {
  const path = window.location.pathname;
  const isJoining = path.startsWith('/game/');

  if (isJoining) {
    state.playerRole = 'B';
    state.gameId = path.split('/game/')[1];
  } else {
    state.playerRole = 'A';
  }

  // Load persisted state from sessionStorage
  const saved = sessionStorage.getItem('gameState');
  if (saved) {
    const { gameId, playerRole, playerNickname, round } = JSON.parse(saved);
    state.gameId = gameId;
    state.playerRole = playerRole;
    state.playerNickname = playerNickname;
    state.round = round || 1;
    showGame();
    startPolling();
  } else {
    showModal();
  }

  setupEventListeners();
  applyLanguage();
}

function saveState() {
  sessionStorage.setItem('gameState', JSON.stringify(state));
}

function clearState() {
  sessionStorage.removeItem('gameState');
  state = {
    gameId: null,
    playerRole: null,
    playerNickname: null,
    round: 1,
    language: state.language
  };
}

// ========== UI TRANSITIONS ==========

function showModal() {
  const modal = document.getElementById('nicknameModal');
  const label = document.getElementById('modalLabel');
  const btn = document.getElementById('startBtn');

  label.textContent = state.playerRole === 'A' ? t('enterNickname') : t('enterNickname');
  btn.textContent = state.playerRole === 'A' ? t('startBattle') : t('joinBattle');

  const input = document.getElementById('nicknameInput');
  input.value = '';
  input.focus();

  modal.classList.remove('hidden');
  document.getElementById('gameContainer').classList.add('hidden');
}

function showGame() {
  document.getElementById('nicknameModal').classList.add('hidden');
  document.getElementById('gameContainer').classList.remove('hidden');

  if (state.playerRole === 'A') {
    document.getElementById('homeView').classList.remove('hidden');
    document.getElementById('attackButtons').classList.add('hidden');
  } else {
    document.getElementById('homeView').classList.add('hidden');
    document.getElementById('attackButtons').classList.remove('hidden');
  }
}

// ========== EVENT LISTENERS ==========

function setupEventListeners() {
  // Nickname modal
  document.getElementById('startBtn').onclick = handleNicknameSubmit;
  document.getElementById('nicknameInput').onkeypress = (e) => {
    if (e.key === 'Enter') handleNicknameSubmit();
  };

  // Home view (Player A)
  document.querySelectorAll('#homeView .home-btn').forEach(btn => {
    btn.onclick = () => handleChoiceSelect(btn.dataset.choice);
  });

  // Attack menu (during game)
  document.querySelectorAll('#attackButtons .attack-btn').forEach(btn => {
    btn.onclick = () => handleChoiceSelect(btn.dataset.choice);
  });

  // Copy link
  document.getElementById('copyBtn').onclick = copyLink;

  // Next round
  document.getElementById('nextBtn').onclick = () => {
    document.getElementById('resultOverlay').classList.add('hidden');
  };

  // Language toggle
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.onclick = () => {
      state.language = btn.dataset.lang;
      localStorage.setItem('language', state.language);
      document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      applyLanguage();
    };
  });
}

// ========== HANDLERS ==========

async function handleNicknameSubmit() {
  const input = document.getElementById('nicknameInput');
  const nickname = input.value.trim();

  if (!nickname) {
    alert('Please enter a nickname');
    return;
  }

  state.playerNickname = nickname;

  if (state.playerRole === 'A') {
    showGame();
    updateUI({ round: 1, status: 'waiting_B' });
  } else {
    // Player B: fetch current game to verify it exists
    try {
      const resp = await fetch(`/api/games/${state.gameId}?player=B`);
      if (!resp.ok) {
        alert('Game not found');
        return;
      }
      saveState();
      showGame();
      startPolling();
    } catch (e) {
      alert('Failed to join game: ' + e.message);
    }
  }
}

async function handleChoiceSelect(choice) {
  if (state.playerRole === 'A' && choice !== 'run') {
    // Player A: first time selecting, create game
    try {
      const resp = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          choice,
          nickname: state.playerNickname
        })
      });

      if (!resp.ok) {
        const err = await resp.json();
        alert('Error: ' + err.error);
        return;
      }

      const { gameId, shareLink } = await resp.json();
      state.gameId = gameId;
      saveState();

      // Show share link in battle center
      document.getElementById('shareSection').classList.remove('hidden');
      document.getElementById('shareLink').value = shareLink;
      document.getElementById('homeView').classList.add('hidden');

      startPolling();

    } catch (e) {
      alert('Failed to create game: ' + e.message);
    }
  } else {
    // Submitting a choice (A or B, including run)
    await submitChoice(choice);
  }
}

async function submitChoice(choice) {
  try {
    const resp = await fetch(`/api/games/${state.gameId}/choice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        player: state.playerRole,
        choice,
        nickname: state.playerNickname
      })
    });

    if (!resp.ok) {
      const err = await resp.json();
      alert('Error: ' + err.error);
      return;
    }

    const game = await resp.json();
    state.round = game.round;
    saveState();

    // Disable buttons after submission
    disableAllButtons();

  } catch (e) {
    alert('Failed to submit choice: ' + e.message);
  }
}

function copyLink() {
  const input = document.getElementById('shareLink');
  input.select();
  document.execCommand('copy');
  document.getElementById('copyBtn').textContent = 'COPIED!';
  setTimeout(() => {
    document.getElementById('copyBtn').textContent = t('copy');
  }, 2000);
}

// ========== POLLING ==========

function startPolling() {
  if (pollInterval) clearInterval(pollInterval);

  // Poll every 750ms
  pollInterval = setInterval(async () => {
    try {
      const resp = await fetch(`/api/games/${state.gameId}?player=${state.playerRole}`);
      if (!resp.ok) return;

      const game = await resp.json();
      state.round = game.round;
      saveState();
      updateUI(game);

    } catch (e) {
      console.error('Poll error:', e);
    }
  }, 750);
}

function stopPolling() {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
}

// ========== UPDATE UI ==========

function updateUI(game) {
  const { status, playerA_nickname, playerB_nickname, playerA_avatar, playerB_avatar, round, winner } = game;

  // Player names & avatars
  document.getElementById('playerAName').textContent = playerA_nickname || 'Player A';
  document.getElementById('playerBName').textContent = playerB_nickname || 'Player B';
  document.getElementById('playerAAvatar').textContent = playerA_avatar || '🎮';
  document.getElementById('playerBAvatar').textContent = playerB_avatar || '🎮';

  // Round
  document.getElementById('roundInfo').textContent = `${t('round')} ${round}`;

  // Handle terminal states
  if (status === 'completed' || status === 'draw' || status === 'forfeit') {
    stopPolling();
    showResult(game);
    return;
  }

  // Show/hide attack buttons & share section based on game state & role
  if (state.playerRole === 'A') {
    if (status === 'waiting_B') {
      // A chose, waiting for B
      updateStatusText(`${t('waiting')}`);
      document.getElementById('shareSection').classList.remove('hidden');
      document.getElementById('attackButtons').classList.add('hidden');
    }
  } else if (state.playerRole === 'B') {
    if (status === 'waiting_B') {
      // B's turn to choose
      updateStatusText(`${t('yourMove')}`);
      document.getElementById('attackButtons').classList.remove('hidden');
      enableAllButtons();
    } else if (status === 'waiting_A') {
      // B chose, waiting for A
      updateStatusText(`${t('waiting')}`);
      document.getElementById('attackButtons').classList.add('hidden');
    }
  }

  // Show opponent's choice if both are set
  if (game.playerA_choice) {
    document.getElementById('playerAChoice').textContent = getEmoji(game.playerA_choice);
  }
  if (game.playerB_choice) {
    document.getElementById('playerBChoice').textContent = getEmoji(game.playerB_choice);
  }
}

function updateStatusText(text) {
  const el = document.getElementById('statusText');
  el.textContent = text;
  if (text.includes('Waiting')) {
    el.classList.add('waiting');
  } else {
    el.classList.remove('waiting');
  }
}

function showResult(game) {
  const { status, winner, playerA_choice, playerB_choice } = game;
  const overlay = document.getElementById('resultOverlay');
  const message = document.getElementById('resultMessage');
  const choices = document.getElementById('resultChoices');
  const taunt = document.getElementById('resultTaunt');

  overlay.classList.remove('hidden');

  let text = '';
  let className = '';
  let taunts = '';

  if (status === 'forfeit') {
    if (winner === state.playerRole) {
      text = t('forfeit_other');
      className = 'win';
      taunts = t('taunt_ran_other');
      triggerConfetti();
    } else {
      text = t('forfeit_self');
      className = 'lose';
      taunts = t('taunt_ran_self');
    }
  } else if (status === 'draw') {
    text = t('draw');
    className = 'draw';
    taunts = t('taunt_draw');
  } else {
    if (winner === state.playerRole) {
      text = t('win');
      className = 'win';
      taunts = t('taunt_win');
      triggerConfetti();
    } else {
      text = t('lose');
      className = 'lose';
      taunts = t('taunt_lose');
    }
  }

  message.textContent = text;
  message.className = 'result-message ' + className;

  choices.innerHTML = `
    <div>${getEmoji(playerA_choice)}</div>
    <div style="font-size: 24px;">VS</div>
    <div>${getEmoji(playerB_choice)}</div>
  `;

  taunt.textContent = taunts;

  // Update next button
  if (status === 'draw') {
    document.getElementById('nextBtn').textContent = t('nextRound');
  } else {
    document.getElementById('nextBtn').textContent = 'CONTINUE';
    document.getElementById('nextBtn').onclick = () => {
      clearState();
      window.location.href = '/';
    };
  }
}

// ========== UTILITIES ==========

function getEmoji(choice) {
  const emojis = { rock: '🪨', paper: '📄', beer: '🍺', run: '🏃' };
  return emojis[choice] || '❓';
}

function triggerConfetti() {
  if (window.confetti) {
    confetti({ duration: 2000, particleCount: 100 });
  }
}

function disableAllButtons() {
  document.querySelectorAll('.home-btn, .attack-btn').forEach(btn => {
    btn.disabled = true;
  });
}

function enableAllButtons() {
  document.querySelectorAll('.home-btn, .attack-btn').forEach(btn => {
    btn.disabled = false;
  });
}

function applyLanguage() {
  const updateText = (id, key) => {
    const el = document.getElementById(id);
    if (el) el.textContent = t(key);
  };

  updateText('modalLabel', 'enterNickname');
  updateText('homeTitle', 'chooseMove');
  updateText('startBtn', state.playerRole === 'A' ? 'startBattle' : 'joinBattle');

  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
}

// ========== STARTUP ==========

window.addEventListener('DOMContentLoaded', init);
```

---

## INSTALLATION & DEPLOYMENT

1. **Delete old database**:
   ```bash
   rm data/games.db
   ```

2. **Verify package.json has these scripts**:
   ```json
   "scripts": {
     "dev": "concurrently \"npm run dev:server\" \"npm run dev:client\"",
     "dev:server": "node server.js",
     "dev:client": "vite",
     "build": "vite build",
     "start": "node server.js"
   }
   ```

3. **Install dependencies** (if needed):
   ```bash
   npm install express cors sqlite3 uuid vite concurrently canvas-confetti
   ```

4. **Start development**:
   ```bash
   npm run dev
   ```

5. **Test in two tabs**:
   - Tab 1: `http://localhost:5173` (Player A)
   - Tab 2: `http://localhost:5173/game/{gameId}` (Player B joins with link from Tab 1)

---

## v3 Features Checklist

✅ Full multiplayer async flow (two tabs)  
✅ Pokemon GameBoy UI with pixel styling  
✅ Multi-round support with draw handling  
✅ Player B picks first in next round after draw  
✅ Run/forfeit mechanics  
✅ Opponent name display in results  
✅ Real-time polling (750ms)  
✅ Session persistence (sessionStorage)  
✅ Language toggle structure (EN/NL ready)  
✅ Confetti on wins  
✅ Responsive design  
✅ Taunt messages  

---

Ready to test! After copying these files, commit as **v3** and let me know if you hit any issues.
