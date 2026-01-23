/**
 * Express server for Rock Paper Beer async game
 */

import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { initDatabase, createGame, getGame, updateGameChoice, forfeitGame, closeDatabase } from './database.js';
import { isValidUUID, isBannedWord } from './validation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? false 
    : 'http://localhost:5173',
  credentials: true
}));

// Standardized error response helper
function sendError(res, statusCode, code, message) {
  res.status(statusCode).json({
    error: message,
    code: code,
    statusCode: statusCode
  });
}

// API Routes

/**
 * POST /api/games - Create a new game
 * Body: { choice: 'rock' | 'paper' | 'beer', nickname?: 'Player Name' }
 * Returns: { gameId, shareLink }
 */
app.post('/api/games', async (req, res) => {
  try {
    const { choice, nickname } = req.body;
    
    // Validate choice
    if (!choice || !['rock', 'paper', 'beer'].includes(choice)) {
      return sendError(res, 400, 'INVALID_CHOICE', 'Choice must be rock, paper, or beer');
    }
    
    // Generate game ID
    let gameId;
    let attempts = 0;
    do {
      gameId = uuidv4();
      attempts++;
      if (attempts > 10) {
        return sendError(res, 500, 'GAME_ID_GENERATION_FAILED', 'Failed to generate unique game ID');
      }
    } while (isBannedWord(gameId)); // Extra safety check (unlikely with UUIDs)
    
    // Validate UUID format (should always pass, but safety check)
    if (!isValidUUID(gameId)) {
      return sendError(res, 500, 'INVALID_GAME_ID', 'Generated invalid game ID');
    }
    
    // Create game with nickname if provided
    await createGame(gameId, choice, nickname);
    
    const shareLink = `${req.protocol}://${req.get('host')}/game/${gameId}`;
    
    res.json({
      gameId,
      shareLink
    });
  } catch (error) {
    console.error('Error creating game:', error);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to create game');
  }
});

/**
 * GET /api/games/:id - Get game state
 * Query: ?player=A or ?player=B
 * Returns: Filtered game state
 */
app.get('/api/games/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { player } = req.query;
    
    // Validate game ID format
    if (!isValidUUID(id)) {
      return sendError(res, 400, 'INVALID_GAME_ID', 'Invalid game ID format');
    }
    
    // Validate player parameter
    if (!player || !['A', 'B'].includes(player)) {
      return sendError(res, 400, 'INVALID_PLAYER', 'Player must be A or B');
    }
    
    // Get game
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
 * POST /api/games/:id/choice - Submit player choice
 * Body: { player: 'A' | 'B', choice: 'rock' | 'paper' | 'beer' | 'run' }
 * Returns: Updated game state
 */
app.post('/api/games/:id/choice', async (req, res) => {
  try {
    const { id } = req.params;
    const { player, choice, nickname } = req.body;
    
    // Validate game ID format
    if (!isValidUUID(id)) {
      return sendError(res, 400, 'INVALID_GAME_ID', 'Invalid game ID format');
    }
    
    // Validate player
    if (!player || !['A', 'B'].includes(player)) {
      return sendError(res, 400, 'INVALID_PLAYER', 'Player must be A or B');
    }
    
    // Validate choice - now includes 'run'
    if (!choice || !['rock', 'paper', 'beer', 'run'].includes(choice)) {
      return sendError(res, 400, 'INVALID_CHOICE', 'Choice must be rock, paper, beer, or run');
    }
    
    // Handle run/forfeit separately
    if (choice === 'run') {
      try {
        const updatedGame = await forfeitGame(id, player, nickname);
        return res.json(updatedGame);
      } catch (error) {
        if (error.message === 'Game not found') {
          return sendError(res, 404, 'GAME_NOT_FOUND', 'Game not found');
        }
        throw error;
      }
    }
    
    // Update game choice (includes transaction and duplicate check)
    try {
      const updatedGame = await updateGameChoice(id, player, choice, nickname);
      res.json(updatedGame);
    } catch (error) {
      if (error.message === 'Game not found') {
        return sendError(res, 404, 'GAME_NOT_FOUND', 'Game not found');
      }
      if (error.message === 'Choice already submitted') {
        return sendError(res, 400, 'CHOICE_ALREADY_SUBMITTED', 'You have already submitted your choice');
      }
      throw error;
    }
  } catch (error) {
    console.error('Error updating game choice:', error);
    sendError(res, 500, 'INTERNAL_ERROR', 'Failed to submit choice');
  }
});

// Serve static files from client directory (for production)
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(join(__dirname, 'dist')));
}

// SPA fallback: serve index.html for all non-API routes
app.get('*', (req, res) => {
  // Don't serve HTML for API routes
  if (req.path.startsWith('/api')) {
    return sendError(res, 404, 'NOT_FOUND', 'API endpoint not found');
  }
  
  // In development, Vite handles this
  // In production, serve the built index.html
  if (process.env.NODE_ENV === 'production') {
    res.sendFile(join(__dirname, 'dist', 'index.html'));
  } else {
    // In dev, redirect to Vite dev server
    res.redirect(`http://localhost:5173${req.path}`);
  }
});

// Initialize database and start server
initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log(`Database initialized at data/games.db`);
    });
  })
  .catch(err => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down gracefully...');
  await closeDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\nShutting down gracefully...');
  await closeDatabase();
  process.exit(0);
});
