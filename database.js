/**
 * Database module for Rock Paper Beer async game
 * Supports multi-round battles with draws, forfeits, and avatars
 */

import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DB_PATH = join(__dirname, 'data', 'games.db');

const dataDir = join(__dirname, 'data');
if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true });
}

let db = null;

export function initDatabase() {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        reject(err);
        return;
      }

      // Create games table with multi-round support
      db.run(`
        CREATE TABLE IF NOT EXISTS games (
          id TEXT PRIMARY KEY,
          playerA_choice TEXT,
          playerB_choice TEXT,
          playerA_nickname TEXT DEFAULT 'Player A',
          playerB_nickname TEXT DEFAULT 'Player B',
          playerA_avatar TEXT DEFAULT '🎮',
          playerB_avatar TEXT DEFAULT '🎮',
          round INTEGER DEFAULT 1,
          status TEXT NOT NULL,
          winner TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          console.log('Database initialized at', DB_PATH);
          resolve();
        }
      });
    });
  });
}


export function closeDatabase() {
  return new Promise((resolve, reject) => {
    if (db) {
      db.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    } else {
      resolve();
    }
  });
}

// ========== PROMISE WRAPPERS ==========

function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve(this);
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

// ========== GAME CREATION ==========

export async function createGame(gameId, playerAChoice, playerANickname) {
  const avatars = ['🎮', '🕹️', '⚔️', '🎯', '👾', '🎪'];
  const randomAvatar = avatars[Math.floor(Math.random() * avatars.length)];

  await dbRun(
    `INSERT INTO games (id, playerA_choice, playerA_nickname, playerA_avatar, status, round) 
     VALUES (?, ?, ?, ?, 'waiting_B', 1)`,
    [gameId, playerAChoice, playerANickname || 'Player A', randomAvatar]
  );
}

// ========== GET GAME STATE ==========

export async function getGame(gameId, playerRole) {
  const game = await dbGet(
    `SELECT * FROM games WHERE id = ?`,
    [gameId]
  );

  if (!game) {
    return null;
  }

  // Filter based on game state and player role
  const filtered = {
    id: game.id,
    round: game.round,
    status: game.status,
    winner: game.winner,
    playerA_nickname: game.playerA_nickname || 'Player A',
    playerB_nickname: game.playerB_nickname || 'Player B',
    playerA_avatar: game.playerA_avatar || '🎮',
    playerB_avatar: game.playerB_avatar || '🎮',
    created_at: game.created_at,
    updated_at: game.updated_at
  };

  // Only reveal choices in terminal states or to the player whose turn it isn't
  if (game.status === 'completed' || game.status === 'draw' || game.status === 'forfeit') {
    filtered.playerA_choice = game.playerA_choice;
    filtered.playerB_choice = game.playerB_choice;
  } else {
    // Hide opponent choice until game is finished
    if (playerRole === 'A') {
      filtered.playerA_choice = game.playerA_choice;
      filtered.playerB_choice = null;
    } else if (playerRole === 'B') {
      filtered.playerA_choice = null;
      filtered.playerB_choice = game.playerB_choice;
    }
  }

  return filtered;
}

// ========== WINNER DETERMINATION ==========

export function determineWinner(choiceA, choiceB) {
  if (choiceA === choiceB) return 'draw';
  
  // Rock beats Beer
  if (choiceA === 'rock' && choiceB === 'beer') return 'A';
  if (choiceA === 'beer' && choiceB === 'rock') return 'B';
  
  // Beer beats Paper
  if (choiceA === 'beer' && choiceB === 'paper') return 'A';
  if (choiceA === 'paper' && choiceB === 'beer') return 'B';
  
  // Paper beats Rock
  if (choiceA === 'paper' && choiceB === 'rock') return 'A';
  if (choiceA === 'rock' && choiceB === 'paper') return 'B';
  
  return null;
}

// ========== UPDATE GAME CHOICE ==========

export function updateGameChoice(gameId, player, choice, nickname) {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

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

          // Update choice and nickname
          db.run(
            `UPDATE games SET ${choiceColumn} = ?, ${nicknameColumn} = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [choice, nickname || 'Player ' + player, gameId],
            (err) => {
              if (err) {
                db.run('ROLLBACK');
                reject(err);
                return;
              }

              // Update status: if A chose, now waiting for B (and vice versa)
              const newStatus = player === 'A' ? 'waiting_B' : 'waiting_A';
              db.run(
                `UPDATE games SET status = ? WHERE id = ?`,
                [newStatus, gameId],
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

                    // Check and update game status (determine winner, handle draw, etc.)
                    checkAndUpdateGameStatus(gameId)
                      .then(() => getGame(gameId, player))
                      .then(resolve)
                      .catch(reject);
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

// ========== CHECK AND UPDATE GAME STATUS ==========

export async function checkAndUpdateGameStatus(gameId) {
  const game = await dbGet(
    `SELECT playerA_choice, playerB_choice, round FROM games WHERE id = ?`,
    [gameId]
  );

  if (!game) {
    throw new Error('Game not found');
  }

  // If both choices are set, determine outcome
  if (game.playerA_choice && game.playerB_choice) {
    const result = determineWinner(game.playerA_choice, game.playerB_choice);

    if (result === 'draw') {
      // Draw: increment round, reset choices, set B to go first next round
      await dbRun(
        `UPDATE games SET status = ?, round = round + 1, playerA_choice = NULL, playerB_choice = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        ['waiting_B', gameId]
      );
    } else {
      // Decisive: A or B wins
      await dbRun(
        `UPDATE games SET status = ?, winner = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        ['completed', result, gameId]
      );
    }
  }
}

// ========== FORFEIT GAME ==========

export async function forfeitGame(gameId, forfeiter, nickname) {
  const game = await dbGet(
    `SELECT * FROM games WHERE id = ?`,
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

  // Store run as the forfeit choice
  const choiceColumn = forfeiter === 'A' ? 'playerA_choice' : 'playerB_choice';
  
  // Winner is the opposite player
  const winner = forfeiter === 'A' ? 'B' : 'A';

  await dbRun(
    `UPDATE games SET ${choiceColumn} = ?, status = ?, winner = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ['run', 'forfeit', winner, gameId]
  );

  return getGame(gameId, forfeiter);
}
