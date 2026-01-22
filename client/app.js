/**
 * Client-side application logic for Rock Paper Beer
 * Handles routing, game state, and API communication
 */

const API_BASE = '/api';

// DOM Elements
const homeView = document.getElementById('home-view');
const gameView = document.getElementById('game-view');
const gameCreated = document.getElementById('game-created');
const shareLinkInput = document.getElementById('share-link');
const copyBtn = document.getElementById('copy-btn');
const gameStatus = document.getElementById('game-status');
const choiceSection = document.getElementById('choice-section');
const resultSection = document.getElementById('result-section');
const drawSection = document.getElementById('draw-section');
const errorMessage = document.getElementById('error-message');
const homeLink = document.getElementById('home-link');

// State
let currentGameId = null;
let playerRole = null;
let pollInterval = null;

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    initRouting();
    initEventListeners();
});

/**
 * Initialize client-side routing
 */
function initRouting() {
    const path = window.location.pathname;
    
    if (path.startsWith('/game/')) {
        const gameId = path.split('/game/')[1];
        if (gameId) {
            loadGame(gameId);
        } else {
            showError('Invalid game link');
            showHome();
        }
    } else {
        showHome();
    }
}

/**
 * Initialize event listeners
 */
function initEventListeners() {
    // Home page choice buttons
    document.querySelectorAll('#home-view .choice-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const choice = e.target.dataset.choice;
            createGame(choice);
        });
    });
    
    // Game page choice buttons
    document.querySelectorAll('#game-view .choice-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const choice = e.target.dataset.choice;
            submitChoice(choice);
        });
    });
    
    // Copy link button
    copyBtn.addEventListener('click', copyLink);
    
    // New game button (after draw)
    const newGameBtn = document.getElementById('new-game-btn');
    if (newGameBtn) {
        newGameBtn.addEventListener('click', () => {
            clearGameState();
            showHome();
        });
    }
    
    // Home link
    homeLink.addEventListener('click', (e) => {
        e.preventDefault();
        clearGameState();
        window.history.pushState({}, '', '/');
        showHome();
    });
    
    // Handle browser back/forward
    window.addEventListener('popstate', () => {
        initRouting();
    });
}

/**
 * Show home view
 */
function showHome() {
    homeView.classList.remove('hidden');
    gameView.classList.add('hidden');
    stopPolling();
    // Don't clear game state if Player A has created a game
    // Only clear if explicitly resetting
    if (currentGameId && playerRole === 'A') {
        // Restart polling for Player A
        startPollingForPlayerA();
    } else {
        clearGameState();
    }
}

/**
 * Show game view
 */
function showGame() {
    homeView.classList.add('hidden');
    gameView.classList.remove('hidden');
}

/**
 * Create a new game
 */
async function createGame(choice) {
    try {
        showError('');
        
        // Disable all choice buttons and show selected state
        document.querySelectorAll('#home-view .choice-btn').forEach(btn => {
            btn.disabled = true;
            if (btn.dataset.choice === choice) {
                btn.style.opacity = '1';
                btn.style.border = '3px solid #4a90e2';
            } else {
                btn.style.opacity = '0.5';
            }
        });
        
        const response = await fetch(`${API_BASE}/games`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ choice })
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to create game');
        }
        
        const data = await response.json();
        currentGameId = data.gameId;
        playerRole = 'A';
        
        // Store in localStorage
        localStorage.setItem('rps_game', JSON.stringify({
            gameId: currentGameId,
            role: playerRole
        }));
        
        // Hide choice buttons, show share link and waiting message
        document.querySelector('.game-section').style.display = 'none';
        shareLinkInput.value = data.shareLink;
        gameCreated.classList.remove('hidden');
        
        // Update waiting message
        const infoText = gameCreated.querySelector('.info-text');
        infoText.textContent = '⏳ Waiting for opponent to join and make their choice...';
        
        // Start polling for game updates (Player A on home page)
        startPollingForPlayerA();
        
    } catch (error) {
        showError(error.message || 'Failed to create game. Please try again.');
        console.error('Error creating game:', error);
        
        // Re-enable buttons on error
        document.querySelectorAll('#home-view .choice-btn').forEach(btn => {
            btn.disabled = false;
            btn.style.opacity = '1';
            btn.style.border = 'none';
        });
    }
}

/**
 * Load game from URL
 */
async function loadGame(gameId) {
    try {
        showError('');
        showGame();
        
        currentGameId = gameId;
        
        // Check localStorage for player role
        const stored = localStorage.getItem('rps_game');
        if (stored) {
            const gameData = JSON.parse(stored);
            if (gameData.gameId === gameId && gameData.role === 'A') {
                // This is Player A's own game - show their waiting view
                playerRole = 'A';
            } else {
                // Different game OR same game but not Player A, assign as Player B
                // Also check URL parameter for testing: ?player=B
                const urlParams = new URLSearchParams(window.location.search);
                if (urlParams.get('player') === 'B' || gameData.gameId !== gameId) {
                    playerRole = 'B';
                    localStorage.setItem('rps_game', JSON.stringify({
                        gameId: gameId,
                        role: 'B'
                    }));
                } else {
                    playerRole = gameData.role;
                }
            }
        } else {
            // No stored game, check URL parameter, otherwise assign as Player B
            const urlParams = new URLSearchParams(window.location.search);
            playerRole = urlParams.get('player') === 'A' ? 'A' : 'B';
            localStorage.setItem('rps_game', JSON.stringify({
                gameId: gameId,
                role: playerRole
            }));
        }
        
        // Fetch game state
        await updateGameState();
        
        // Start polling
        startPolling();
        
    } catch (error) {
        showError(error.message || 'Failed to load game. Please check the link.');
        console.error('Error loading game:', error);
    }
}

/**
 * Update game state from server
 */
async function updateGameState() {
    if (!currentGameId || !playerRole) return;
    
    try {
        const response = await fetch(`${API_BASE}/games/${currentGameId}?player=${playerRole}`);
        
        if (!response.ok) {
            if (response.status === 404) {
                showError('Game not found. The link may be invalid or expired.');
                return;
            }
            const error = await response.json();
            throw new Error(error.error || 'Failed to load game state');
        }
        
        const game = await response.json();
        renderGameState(game);
        
    } catch (error) {
        showError(error.message || 'Failed to update game state.');
        console.error('Error updating game state:', error);
    }
}

/**
 * Render game state
 */
function renderGameState(game) {
    // Clear previous state
    choiceSection.classList.add('hidden');
    resultSection.classList.add('hidden');
    drawSection.classList.add('hidden');
    
    if (game.status === 'waiting_A' || game.status === 'waiting_B') {
        // Player A's perspective
        if (playerRole === 'A') {
            if (game.status === 'waiting_B') {
                // Player A has submitted, waiting for Player B
                gameStatus.innerHTML = '<p>✅ Your choice is locked in!<br>⏳ Waiting for opponent to make their choice...</p>';
            } else if (game.status === 'waiting_A') {
                // Player A hasn't submitted yet (shouldn't happen after creation, but handle it)
                gameStatus.innerHTML = '<p>Waiting for you to make your choice...</p>';
                choiceSection.classList.remove('hidden');
            }
        }
        // Player B's perspective
        else if (playerRole === 'B') {
            if (game.status === 'waiting_B') {
                // Player A has submitted, Player B needs to pick
                gameStatus.innerHTML = '<p>Your opponent has made their choice!<br>Pick your choice:</p>';
                choiceSection.classList.remove('hidden');
            } else if (game.status === 'waiting_A') {
                // Player B has submitted, waiting for Player A (shouldn't happen normally)
                gameStatus.innerHTML = '<p>⏳ Waiting for opponent to make their choice...</p>';
            }
        }
    } else if (game.status === 'completed' || game.status === 'draw') {
        // Show results
        gameStatus.innerHTML = '<p>Game Complete!</p>';
        renderResults(game);
    }
}

/**
 * Render game results
 */
function renderResults(game) {
    if (game.status === 'draw') {
        drawSection.classList.remove('hidden');
        return;
    }
    
    resultSection.classList.remove('hidden');
    
    const playerAChoice = game.playerA_choice;
    const playerBChoice = game.playerB_choice;
    const winner = game.winner;
    
    // Determine result message
    let resultClass = 'draw';
    let resultText = '';
    
    if (winner === playerRole) {
        resultClass = 'win';
        resultText = '🎉 You Win!';
    } else if (winner === 'draw') {
        resultClass = 'draw';
        resultText = '🤝 It\'s a Draw!';
    } else {
        resultClass = 'lose';
        resultText = '😔 You Lose';
    }
    
    const choiceEmojis = {
        'rock': '🪨',
        'paper': '📄',
        'beer': '🍺'
    };
    
    resultSection.innerHTML = `
        <h3>Results</h3>
        <div class="choices-display">
            <div class="choice-display">
                <span class="emoji">${choiceEmojis[playerAChoice]}</span>
                <div class="label">Player A</div>
                <div class="value">${playerAChoice}</div>
            </div>
            <div class="choice-display">
                <span class="emoji">${choiceEmojis[playerBChoice]}</span>
                <div class="label">Player B</div>
                <div class="value">${playerBChoice}</div>
            </div>
        </div>
        <div class="result-message ${resultClass}">${resultText}</div>
    `;
}

/**
 * Submit player choice
 */
async function submitChoice(choice) {
    if (!currentGameId || !playerRole) return;
    
    try {
        showError('');
        
        // Disable all buttons and show selected state
        document.querySelectorAll('#game-view .choice-btn').forEach(btn => {
            btn.disabled = true;
            if (btn.dataset.choice === choice) {
                btn.style.opacity = '1';
                btn.style.border = '3px solid #4a90e2';
            } else {
                btn.style.opacity = '0.5';
            }
        });
        
        const response = await fetch(`${API_BASE}/games/${currentGameId}/choice`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                player: playerRole,
                choice: choice
            })
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to submit choice');
        }
        
        const game = await response.json();
        renderGameState(game);
        
    } catch (error) {
        showError(error.message || 'Failed to submit choice. Please try again.');
        console.error('Error submitting choice:', error);
        
        // Re-enable buttons on error
        document.querySelectorAll('#game-view .choice-btn').forEach(btn => {
            btn.disabled = false;
            btn.style.opacity = '1';
            btn.style.border = 'none';
        });
    }
}

/**
 * Start polling for game updates (for Player A on home page)
 */
function startPollingForPlayerA() {
    stopPolling();
    pollInterval = setInterval(async () => {
        if (currentGameId && playerRole === 'A' && homeView.classList.contains('hidden') === false) {
            // Player A is on home page, check game status
            try {
                const response = await fetch(`${API_BASE}/games/${currentGameId}?player=A`);
                if (response.ok) {
                    const game = await response.json();
                    const infoText = gameCreated.querySelector('.info-text');
                    
                    if (game.status === 'waiting_B') {
                        infoText.textContent = '⏳ Waiting for opponent to join and make their choice...';
                    } else if (game.status === 'completed' || game.status === 'draw') {
                        // Game is complete, show results
                        infoText.textContent = '🎮 Game complete! Check the results.';
                        // Optionally redirect to game view to see results
                        window.location.href = `/game/${currentGameId}`;
                    }
                }
            } catch (error) {
                console.error('Error polling game state:', error);
            }
        }
    }, 2000); // Poll every 2 seconds
}

/**
 * Start polling for game updates (for game view)
 */
function startPolling() {
    stopPolling();
    pollInterval = setInterval(() => {
        if (gameView.classList.contains('hidden') === false) {
            updateGameState();
        }
    }, 2000); // Poll every 2 seconds
}

/**
 * Stop polling
 */
function stopPolling() {
    if (pollInterval) {
        clearInterval(pollInterval);
        pollInterval = null;
    }
}

/**
 * Copy share link to clipboard
 */
async function copyLink() {
    try {
        await navigator.clipboard.writeText(shareLinkInput.value);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => {
            copyBtn.textContent = 'Copy';
        }, 2000);
    } catch (error) {
        // Fallback for older browsers
        shareLinkInput.select();
        document.execCommand('copy');
        copyBtn.textContent = 'Copied!';
        setTimeout(() => {
            copyBtn.textContent = 'Copy';
        }, 2000);
    }
}

/**
 * Show error message
 */
function showError(message) {
    if (message) {
        errorMessage.textContent = message;
        errorMessage.classList.remove('hidden');
    } else {
        errorMessage.classList.add('hidden');
    }
}

/**
 * Clear game state
 */
function clearGameState() {
    currentGameId = null;
    playerRole = null;
    gameCreated.classList.add('hidden');
    shareLinkInput.value = '';
    
    // Reset choice buttons
    document.querySelectorAll('.choice-btn').forEach(btn => {
        btn.disabled = false;
        btn.style.opacity = '1';
        btn.style.border = 'none';
    });
    
    // Show game section again
    const gameSection = document.querySelector('.game-section');
    if (gameSection) {
        gameSection.style.display = 'block';
    }
    
    localStorage.removeItem('rps_game');
    stopPolling();
}
