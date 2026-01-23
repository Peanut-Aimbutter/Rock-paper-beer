/**
 * Database module for SQLite game storage
 */

import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Database file path
const DB_PATH = join(__dirname, 'data', 'games.db');

// Ensure data directory exists
const dataDir = join(__dirname, 'data');
if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true });
}

let db = null;

/**
 * Initialize database connection and create tables
 * @returns {Promise<void>}
 */
export function initDatabase() {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        reject(err);
        return;
      }
      
      // Create games table
      db.run(`
        CREATE TABLE IF NOT EXISTS games (
          id TEXT PRIMARY KEY,
          playerA_choice TEXT,
          playerB_choice TEXT,
          playerA_nickname TEXT DEFAULT 'Player A',
          playerB_nickname TEXT DEFAULT 'Player B',
          status TEXT NOT NULL,
          winner TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  });
}

/**
 * Promisified database methods
 */
function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

/**
 * Create a new game with Player A's choice
 * @param {string} gameId - UUID game identifier
 * @param {string} choice - Player A's choice ('rock', 'paper', or 'beer')
 * @returns {Promise<void>}
 */
export async function createGame(gameId, choice, nickname) {
  await dbRun(
    `INSERT INTO games (id, playerA_choice, playerA_nickname, status) VALUES (?, ?, ?, 'waiting_B')`,
    [gameId, choice, nickname || 'Player A']
  );
}

/**
 * Get game state filtered by player role
 * @param {string} gameId - Game identifier
 * @param {string} playerRole - 'A' or 'B'
 * @returns {Promise<Object|null>} - Game state object or null if not found
 */
export async function getGame(gameId, playerRole) {
  const game = await dbGet(
    `SELECT * FROM games WHERE id = ?`,
    [gameId]
  );
  
  if (!game) {
    return null;
  }
  
  // Filter game state based on player role and status
  const filtered = {
    id: game.id,
    status: game.status,
    winner: game.winner,
    playerA_nickname: game.playerA_nickname || 'Player A',
    playerB_nickname: game.playerB_nickname || 'Player B',
    created_at: game.created_at,
    updated_at: game.updated_at
  };
  
  // Only show choices if game is completed or draw
  if (game.status === 'completed' || game.status === 'draw') {
    filtered.playerA_choice = game.playerA_choice;
    filtered.playerB_choice = game.playerB_choice;
  } else {
    // Hide opponent's choice until both have submitted
    if (playerRole === 'A') {
      filtered.playerA_choice = game.playerA_choice;
      filtered.playerB_choice = null; // Hidden
    } else if (playerRole === 'B') {
      filtered.playerA_choice = null; // Hidden
      filtered.playerB_choice = game.playerB_choice;
    }
  }
  
  return filtered;
}

/**
 * Update a player's choice using a transaction to prevent race conditions
 * @param {string} gameId - Game identifier
 * @param {string} player - 'A' or 'B'
 * @param {string} choice - 'rock', 'paper', or 'beer'
 * @returns {Promise<Object>} - Updated game state
 */
export function updateGameChoice(gameId, player, choice, nickname) {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      // Check if choice already exists for this player
      const choiceColumn = player === 'A' ? 'playerA_choice' : 'playerB_choice';
      const nicknameColumn = player === 'A' ? 'playerA_nickname' : 'playerB_nickname';
      db.get(
        `SELECT ${choiceColumn} as choice FROM games WHERE id = ?`,
        [gameId],
        (err, row) => {
          if (err) {
            db.run('ROLLBACK');
            reject(err);
            return;
          }
          
          if (!row) {
            db.run('ROLLBACK');
            reject(new Error('Game not found'));
            return;
          }
          
          if (row.choice !== null) {
            db.run('ROLLBACK');
            reject(new Error('Choice already submitted'));
            return;
          }
          
          // Update the choice and nickname
          db.run(
            `UPDATE games SET ${choiceColumn} = ?, ${nicknameColumn} = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [choice, nickname || 'Player ' + player, gameId],
            (err) => {
              if (err) {
                db.run('ROLLBACK');
                reject(err);
                return;
              }
              
              // Update status based on which player submitted
              // If Player A submits, status becomes waiting_B
              // If Player B submits, we'll check if both are done after commit
              const statusUpdate = player === 'A' ? 'waiting_B' : 'waiting_A';
              
              db.run(
                `UPDATE games SET status = ? WHERE id = ?`,
                [statusUpdate, gameId],
                (err) => {
                  if (err) {
                    db.run('ROLLBACK');
                    reject(err);
                    return;
                  }
                  
                  db.run('COMMIT', (err) => {
                    if (err) {
                      reject(err);
                      return;
                    }
                    
                    // Check and update game status (determine winner)
                    // This will update status to 'completed' or 'draw' if both choices are set
                    checkAndUpdateGameStatus(gameId)
                      .then(() => getGame(gameId, player))
                      .then(updatedGame => resolve(updatedGame))
                      .catch(error => reject(error));
                  });
                }
              );
            }
          );
        }
      );
    });
  });
}

/**
 * Handle player forfeit (run away)
 * @param {string} gameId - Game identifier
 * @param {string} forfeiter - 'A' or 'B' (player who ran away)
 * @returns {Promise<Object>} - Updated game state
 */
export async function forfeitGame(gameId, forfeiter, nickname) {
  const game = await dbGet(
    `SELECT playerA_choice, playerB_choice FROM games WHERE id = ?`,
    [gameId]
  );
  
  if (!game) {
    throw new Error('Game not found');
  }
  
  // Store nickname if provided
  if (nickname) {
    const nicknameColumn = forfeiter === 'A' ? 'playerA_nickname' : 'playerB_nickname';
    await dbRun(
      `UPDATE games SET ${nicknameColumn} = ? WHERE id = ?`,
      [nickname, gameId]
    );
  }
  
  // Forfeiter loses, other player wins
  const winner = forfeiter === 'A' ? 'B' : 'A';
  
  await dbRun(
    `UPDATE games SET status = ?, winner = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ['forfeit', winner, gameId]
  );
  
  return getGame(gameId, forfeiter);
}

/**
 * Check if both players have submitted and determine winner
 * Updates game status and winner field
 * @param {string} gameId - Game identifier
 * @returns {Promise<void>}
 */
export async function checkAndUpdateGameStatus(gameId) {
  const game = await dbGet(
    `SELECT playerA_choice, playerB_choice FROM games WHERE id = ?`,
    [gameId]
  );
  
  if (!game) {
    throw new Error('Game not found');
  }
  
  // If both choices are set, determine winner
  if (game.playerA_choice && game.playerB_choice) {
    const winner = determineWinner(game.playerA_choice, game.playerB_choice);
    
    await dbRun(
      `UPDATE games SET status = ?, winner = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [winner === 'draw' ? 'draw' : 'completed', winner, gameId]
    );
  }
}

/**
 * Determine winner based on rock-paper-beer rules
 * @param {string} choiceA - Player A's choice
 * @param {string} choiceB - Player B's choice
 * @returns {string} - 'A', 'B', or 'draw'
 */
function determineWinner(choiceA, choiceB) {
  if (choiceA === choiceB) {
    return 'draw';
  }
  
  const rules = {
    'rock': 'beer',
    'paper': 'rock',
    'beer': 'paper'
  };
  
  if (rules[choiceA] === choiceB) {
    return 'A';
  } else {
    return 'B';
  }
}

/**
 * Close database connection
 * @returns {Promise<void>}
 */
export function closeDatabase() {
  return new Promise((resolve, reject) => {
    if (db) {
      db.close((err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    } else {
      resolve();
    }
  });
}
