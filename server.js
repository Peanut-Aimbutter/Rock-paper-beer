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
