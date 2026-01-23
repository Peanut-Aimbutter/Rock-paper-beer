/**
 * Rock Paper Beer - Live Battle Version
 */

const API_BASE = '/api';

// Global state
let gameState = {
    gameId: null,
    playerRole: null,
    playerNickname: null,
    playerANickname: null,
    playerBNickname: null,
};

// GLOBAL BUTTON HANDLER - Direct onclick from HTML
function startGameFromButton() {
    console.log('startGameFromButton called');
    const input = document.getElementById('nickname-input');
    const modal = document.getElementById('nickname-modal');
    
    const nickname = (input.value || '').trim();
    console.log('Nickname:', nickname);
    
    if (!nickname) {
        alert('Please enter a nickname');
        return;
    }
    
    gameState.playerNickname = nickname;
    gameState.playerANickname = nickname;
    gameState.playerRole = 'A';
    saveGameState();
    console.log('Game state saved:', gameState);
    
    if (modal) modal.style.display = 'none';
    showHome();
}

// Start waiting for opponent (Player A after sharing link)
function startWaiting() {
    console.log('startWaiting called');
    showGame();
    loadLiveGame();
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Page loaded');
    
    // Load saved game state from sessionStorage
    loadGameState();
    console.log('Loaded game state:', gameState);
    
    // Check if we're in an active game
    if (gameState.gameId && gameState.playerRole) {
        console.log('Resuming game:', gameState.gameId, 'as Player', gameState.playerRole);
        showGame();
        await loadLiveGame();
    } else {
        // Check if joining from URL
        const gameIdFromURL = getGameIdFromURL();
        if (gameIdFromURL) {
            console.log('Joining game from URL:', gameIdFromURL);
            gameState.gameId = gameIdFromURL;
            gameState.playerRole = 'B';
            showNicknamePromptForJoin();
        } else {
            // New game - show nickname form
            const modal = document.getElementById('nickname-modal');
            const input = document.getElementById('nickname-input');
            if (modal) modal.style.display = 'flex';
            if (input) input.value = '';
            setupModalClickHandler();
        }
    }
    
    setupGameButtons();
    setupLanguageToggle();
});

// ========== STATE MANAGEMENT ==========

function saveGameState() {
    sessionStorage.setItem('gameState', JSON.stringify(gameState));
    console.log('Game state saved:', gameState);
}

function loadGameState() {
    const saved = sessionStorage.getItem('gameState');
    if (saved) {
        gameState = JSON.parse(saved);
        console.log('Game state loaded:', gameState);
    }
}

function clearGameState() {
    sessionStorage.removeItem('gameState');
    gameState = {
        gameId: null,
        playerRole: null,
        playerNickname: null,
        playerANickname: null,
        playerBNickname: null,
    };
    console.log('Game state cleared');
}

function getGameIdFromURL() {
    const path = window.location.pathname;
    if (path.startsWith('/game/')) {
        return path.split('/game/')[1];
    }
    return null;
}

// ========== MODAL SETUP FOR NEW GAME ==========

function setupModalClickHandler() {
    const input = document.getElementById('nickname-input');
    const modal = document.getElementById('nickname-modal');
    
    // Show modal
    if (modal) modal.style.display = 'flex';
    if (input) input.focus();
    
    // Handle Enter key
    if (input) {
        input.onkeypress = function(e) {
            if (e.key === 'Enter') {
                startGameFromButton();
            }
        };
    }
}

// ========== MODAL SETUP FOR JOINING GAME ==========

function showNicknamePromptForJoin() {
    const modal = document.getElementById('nickname-modal');
    const input = document.getElementById('nickname-input');
    const button = document.getElementById('start-game-btn');
    
    if (!button || !modal || !input) {
        console.error('Modal elements not found!');
        return;
    }
    
    // Show modal for joining
    modal.style.display = 'flex';
    input.value = '';
    input.focus();
    
    button.onclick = function() {
        const nickname = (input.value || '').trim();
        
        if (!nickname) {
            alert('Please enter a nickname');
            return;
        }
        
        gameState.playerNickname = nickname;
        gameState.playerBNickname = nickname;
        gameState.playerRole = 'B';
        saveGameState();
        
        // Hide modal
        modal.style.display = 'none';
        
        // Load the game
        showGame();
        loadLiveGame();
    };
    
    input.onkeypress = function(e) {
        if (e.key === 'Enter') {
            button.onclick();
        }
    };
}

// ========== VIEW FUNCTIONS ==========

function showHome() {
    const homeView = document.getElementById('home-view');
    const gameView = document.getElementById('game-view');
    
    if (homeView) homeView.classList.remove('hidden');
    if (gameView) gameView.classList.add('hidden');
}

function showGame() {
    const homeView = document.getElementById('home-view');
    const gameView = document.getElementById('game-view');
    
    if (homeView) homeView.classList.add('hidden');
    if (gameView) gameView.classList.remove('hidden');
}

// ========== LIVE GAME ==========

async function loadLiveGame() {
    console.log('loadLiveGame - gameId:', gameState.gameId, 'role:', gameState.playerRole);
    
    try {
        const response = await fetch(`${API_BASE}/games/${gameState.gameId}?player=${gameState.playerRole}`);
        
        if (!response.ok) {
            alert('Game not found');
            clearGameState();
            window.location.href = '/';
            return;
        }
        
        const game = await response.json();
        console.log('Game loaded:', game);
        
        // Store nicknames from server response
        if (game.playerA_nickname) {
            gameState.playerANickname = game.playerA_nickname;
        }
        if (game.playerB_nickname) {
            gameState.playerBNickname = game.playerB_nickname;
        }
        saveGameState();
        
        // Update UI with player names
        updatePlayerNames();
        
        // Show the battle
        updateBattleUI(game);
        
        // Start polling for updates
        pollForGameUpdates();
        
    } catch (error) {
        console.error('Error loading game:', error);
        alert('Error: ' + error.message);
    }
}

function updatePlayerNames() {
    const playerANameEl = document.getElementById('player-a-name');
    const playerBNameEl = document.getElementById('player-b-name');
    
    if (playerANameEl) playerANameEl.textContent = gameState.playerANickname || 'Player A';
    if (playerBNameEl) playerBNameEl.textContent = gameState.playerBNickname || 'Player B';
}

function updateBattleUI(game) {
    const gameStatus = document.getElementById('game-status');
    const choiceSection = document.getElementById('choice-section');
    const resultSection = document.getElementById('result-section');
    const drawSection = document.getElementById('draw-section');
    const waitingSection = document.getElementById('waiting-section');
    
    // Hide all sections first
    if (choiceSection) choiceSection.classList.add('hidden');
    if (resultSection) resultSection.classList.add('hidden');
    if (drawSection) drawSection.classList.add('hidden');
    if (waitingSection) waitingSection.classList.add('hidden');
    
    // Game is finished
    if (game.status === 'completed' || game.status === 'draw' || game.status === 'forfeit') {
        showGameResult(game);
        return;
    }
    
    // Waiting for this player to choose
    if ((gameState.playerRole === 'A' && game.status === 'waiting_A') ||
        (gameState.playerRole === 'B' && game.status === 'waiting_B')) {
        
        if (gameStatus) {
            if (game.status === 'waiting_A' && !game.playerB_choice) {
                // Player A is waiting for Player B
                gameStatus.innerHTML = '<p>⏳ Waiting for opponent to join and choose...</p>';
                
                // Show waiting section with share link for Player A
                if (waitingSection && gameState.playerRole === 'A') {
                    waitingSection.classList.remove('hidden');
                    const shareLinkInput = document.getElementById('game-share-link');
                    if (shareLinkInput && game.shareLink) {
                        shareLinkInput.value = game.shareLink;
                    }
                }
            } else if (game.status === 'waiting_B' && game.playerA_choice) {
                // Player B sees Player A's choice
                const choiceDisplay = getChoiceDisplay(game.playerA_choice);
                gameStatus.innerHTML = `<p>Opponent chose: ${choiceDisplay}<br>Choose your move:</p>`;
                if (choiceSection) choiceSection.classList.remove('hidden');
            } else {
                gameStatus.innerHTML = '<p>Choose your move:</p>';
                if (choiceSection) choiceSection.classList.remove('hidden');
            }
        }
        return;
    }
    
    // Waiting for opponent
    if (gameStatus) {
        gameStatus.innerHTML = '<p>⏳ Waiting for opponent...</p>';
    }
}

function getChoiceDisplay(choice) {
    const emojis = {
        'rock': '🪨 Rock',
        'paper': '📄 Paper',
        'beer': '🍺 Beer',
        'run': '🏃‍♂️ Run'
    };
    return emojis[choice] || choice;
}

function showGameResult(game) {
    const gameStatus = document.getElementById('game-status');
    const resultSection = document.getElementById('result-section');
    const drawSection = document.getElementById('draw-section');
    const choiceSection = document.getElementById('choice-section');
    
    if (choiceSection) choiceSection.classList.add('hidden');
    
    if (game.status === 'draw') {
        if (drawSection) {
            drawSection.classList.remove('hidden');
            if (gameStatus) gameStatus.innerHTML = '';
        }
        return;
    }
    
    if (resultSection) {
        resultSection.classList.remove('hidden');
        
        const resultMsg = document.getElementById('result-message');
        if (resultMsg) {
            if (game.winner === gameState.playerRole) {
                resultMsg.textContent = '🎉 YOU WIN! 🎉';
                resultMsg.style.color = '#39ff14';
            } else {
                resultMsg.textContent = '😔 YOU LOSE! 😔';
                resultMsg.style.color = '#ff006e';
            }
        }
        
        const resultEmojiA = document.getElementById('result-emoji-a');
        const resultLabelA = document.getElementById('result-label-a');
        const resultPlayerA = document.getElementById('result-player-a');
        const resultEmojiB = document.getElementById('result-emoji-b');
        const resultLabelB = document.getElementById('result-label-b');
        const resultPlayerB = document.getElementById('result-player-b');
        
        const emojis = {
            'rock': '🪨',
            'paper': '📄',
            'beer': '🍺',
            'run': '🏃‍♂️'
        };
        
        if (resultEmojiA) resultEmojiA.textContent = emojis[game.playerA_choice] || '❓';
        if (resultLabelA) resultLabelA.textContent = game.playerA_choice;
        if (resultPlayerA) resultPlayerA.textContent = gameState.playerANickname || 'Player A';
        
        if (resultEmojiB) resultEmojiB.textContent = emojis[game.playerB_choice] || '❓';
        if (resultLabelB) resultLabelB.textContent = game.playerB_choice;
        if (resultPlayerB) resultPlayerB.textContent = gameState.playerBNickname || 'Player B';
    }
}

function pollForGameUpdates() {
    const pollInterval = setInterval(async () => {
        if (!gameState.gameId) {
            clearInterval(pollInterval);
            return;
        }
        
        try {
            const response = await fetch(`${API_BASE}/games/${gameState.gameId}?player=${gameState.playerRole}`);
            if (!response.ok) return;
            
            const game = await response.json();
            updateBattleUI(game);
            
        } catch (error) {
            console.error('Poll error:', error);
        }
    }, 500); // Poll more frequently for live feel
}

// ========== GAME BUTTONS ==========

function setupGameButtons() {
    // Home page choice buttons (Rock, Paper, Beer)
    const homeChoiceButtons = document.querySelectorAll('#home-view .choice-btn');
    homeChoiceButtons.forEach(btn => {
        btn.onclick = function(e) {
            e.preventDefault();
            const choice = this.dataset.choice;
            console.log('Home choice selected:', choice);
            createGame(choice);
        };
    });
    
    // Game page choice buttons
    const gameChoiceButtons = document.querySelectorAll('#game-view .choice-btn');
    gameChoiceButtons.forEach(btn => {
        btn.onclick = function(e) {
            e.preventDefault();
            const choice = this.dataset.choice;
            console.log('Game choice selected:', choice);
            submitChoice(choice);
        };
    });
    
    // New game / Rematch buttons
    const newGameBtn = document.getElementById('new-game-btn');
    const rematchBtn = document.getElementById('rematch-btn');
    const endGameBtn = document.getElementById('end-game-btn');
    
    const resetAndHome = function() {
        clearGameState();
        window.location.href = '/';
    };
    
    if (newGameBtn) newGameBtn.onclick = resetAndHome;
    if (rematchBtn) rematchBtn.onclick = resetAndHome;
    if (endGameBtn) endGameBtn.onclick = resetAndHome;
    
    // Copy button (home view)
    const copyBtn = document.getElementById('copy-btn');
    if (copyBtn) {
        copyBtn.onclick = function() {
            const link = document.getElementById('share-link');
            if (link) {
                link.select();
                document.execCommand('copy');
                copyBtn.textContent = 'Copied!';
                setTimeout(() => {
                    copyBtn.textContent = 'Copy';
                }, 2000);
            }
        };
    }
    
    // Copy button (game view)
    const gameCopyBtn = document.getElementById('game-copy-btn');
    if (gameCopyBtn) {
        gameCopyBtn.onclick = function() {
            const link = document.getElementById('game-share-link');
            if (link) {
                link.select();
                document.execCommand('copy');
                gameCopyBtn.textContent = 'Copied!';
                setTimeout(() => {
                    gameCopyBtn.textContent = 'Copy';
                }, 2000);
            }
        };
    }
}

// ========== GAME FLOW ==========

async function createGame(choice) {
    console.log('createGame with choice:', choice);
    
    try {
        const response = await fetch(`${API_BASE}/games`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                choice,
                nickname: gameState.playerNickname
            })
        });
        
        if (!response.ok) {
            const error = await response.json();
            alert('Error: ' + (error.error || 'Failed to create game'));
            return;
        }
        
        const data = await response.json();
        console.log('Game created:', data);
        
        gameState.gameId = data.gameId;
        gameState.playerRole = 'A';
        saveGameState();
        
        // Show the share link on home view
        const shareLinkInput = document.getElementById('share-link');
        const gameCreated = document.getElementById('game-created');
        const challengeCard = document.querySelector('.challenge-card');
        
        if (shareLinkInput) shareLinkInput.value = data.shareLink;
        if (gameCreated) gameCreated.classList.remove('hidden');
        if (challengeCard) challengeCard.style.display = 'none';
        
    } catch (error) {
        console.error('Error creating game:', error);
        alert('Error: ' + error.message);
    }
}

async function submitChoice(choice) {
    console.log('submitChoice:', choice);
    
    if (!gameState.gameId || !gameState.playerRole) {
        alert('No game in progress');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/games/${gameState.gameId}/choice`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                player: gameState.playerRole,
                choice: choice,
                nickname: gameState.playerNickname
            })
        });
        
        if (!response.ok) {
            const error = await response.json();
            alert('Error: ' + (error.error || 'Failed to submit choice'));
            return;
        }
        
        const game = await response.json();
        console.log('Choice submitted, game status:', game.status);
        
        // Store nicknames from response
        if (game.playerA_nickname) gameState.playerANickname = game.playerA_nickname;
        if (game.playerB_nickname) gameState.playerBNickname = game.playerB_nickname;
        saveGameState();
        
        // Disable buttons
        const choiceSection = document.getElementById('choice-section');
        if (choiceSection) {
            const buttons = choiceSection.querySelectorAll('.choice-btn');
            buttons.forEach(btn => btn.disabled = true);
        }
        
        // Update UI
        updateBattleUI(game);
        
    } catch (error) {
        console.error('Error submitting choice:', error);
        alert('Error: ' + error.message);
    }
}

// ========== LANGUAGE TOGGLE ==========

function setupLanguageToggle() {
    const langButtons = document.querySelectorAll('.lang-btn');
    langButtons.forEach(btn => {
        btn.onclick = function() {
            const lang = this.dataset.lang;
            
            // Update button active state
            langButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            // Update text content
            document.querySelectorAll('[data-en][data-nl]').forEach(el => {
                el.textContent = lang === 'en' ? el.dataset.en : el.dataset.nl;
            });
            
            // Update placeholder
            const input = document.getElementById('nickname-input');
            if (input) {
                input.placeholder = lang === 'en' ? 'Max 15 characters' : 'Max 15 tekens';
            }
        };
    });
}

