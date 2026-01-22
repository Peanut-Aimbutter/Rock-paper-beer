# Rock Paper Beer - Async Webapp

A complete async rock-paper-beer webapp that allows two players to play asynchronously worldwide. Player A creates a game, shares a link, and Player B joins to play without seeing Player A's choice until both have submitted.

## Features

- 🎮 **Async Gameplay**: Play with friends worldwide, no need to be online at the same time
- 🔒 **Secure**: Choices stored server-side, hidden until both players submit
- 📱 **Mobile-Friendly**: Responsive design that works on all devices
- 🎯 **Simple**: No login required, just share a link and play
- ⚡ **Real-time Updates**: Automatic polling to check game status

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: SQLite
- **Frontend**: Vanilla JavaScript (no frameworks)
- **Dev Server**: Vite
- **Build Tool**: Vite

## Prerequisites

- Node.js (v14 or higher)
- npm (comes with Node.js)

## Installation

1. Clone or download this repository
2. Install dependencies:

```bash
npm install
```

## Running the Application

### Development Mode

Start both the Express server and Vite dev server:

```bash
npm run dev
```

This will start:
- Express server on `http://localhost:3000`
- Vite dev server on `http://localhost:5173`

Open your browser to `http://localhost:5173` to play!

### Individual Servers

You can also run servers individually:

```bash
# Express server only
npm run dev:server

# Vite dev server only
npm run dev:client
```

### Production Mode

```bash
npm run build
npm start
```

## How to Play

1. **Player A (Creator)**:
   - Visit the home page
   - Pick Rock, Paper, or Beer
   - Copy the shareable link
   - Share the link with Player B

2. **Player B (Joiner)**:
   - Open the shared link
   - Pick your choice (Player A's choice is hidden)
   - Submit your choice

3. **Results**:
   - Both choices are revealed
   - Winner is determined automatically
   - If it's a draw, Player B can create a new game

## Game Flow

```
Player A → Creates game → Shares link
Player B → Opens link → Submits choice
Both choices revealed → Winner determined
If draw → New game can be created
```

## API Endpoints

- `POST /api/games` - Create a new game
- `GET /api/games/:id?player=A` - Get game state (filtered by player)
- `POST /api/games/:id/choice` - Submit player choice

## Project Structure

```
RockPaperScissors/
├── client/           # Frontend files
│   ├── index.html    # Single-page app
│   ├── styles.css    # Styling
│   └── app.js        # Client logic
├── data/             # SQLite database
├── server.js         # Express server
├── database.js       # Database functions
├── validation.js     # UUID and banned words validation
└── package.json      # Dependencies
```

## Security Features

- UUID-based game IDs (not predictable)
- Server-side choice storage (not in URL)
- Player role validation
- Duplicate submission prevention
- Race condition protection (database transactions)
- Banned words filter (for future custom IDs)

## Error Handling

The app handles:
- Invalid game IDs
- Game not found
- Duplicate submissions
- Network errors
- Invalid choices

All errors return standardized JSON responses with error codes.

## Development Notes

- Database file is stored in `data/games.db` (gitignored)
- Games persist indefinitely (no expiration)
- Single game per browser session (localStorage)
- Polling interval: 2 seconds

## License

ISC

## Contributing

This is a simple MVP. Future enhancements could include:
- Game expiration/cleanup
- Game history
- Rate limiting
- Custom game IDs
- Player statistics
