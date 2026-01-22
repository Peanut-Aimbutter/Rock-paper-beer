# Pre-Implementation Analysis: Critical Issues & Improvements

## 🚨 Critical Issues That Must Be Fixed

### 1. **Player Identification Problem** (HIGH PRIORITY)
**Issue**: Current plan says "Track by turn (A submits first, B second)" but this is fragile:
- What if Player A hasn't submitted when Player B opens link?
- What if Player A refreshes and tries to submit again?
- What if someone opens the link before Player A has made their choice?

**Solution**: Use **localStorage** to store player role:
- When Player A creates game: Store `{gameId: 'xxx', role: 'A'}` in localStorage
- When Player B opens link: Detect no localStorage entry → assign role 'B', store it
- API validates: Player A can only submit to playerA_choice, Player B to playerB_choice
- **Restriction**: Once a choice is submitted, that player cannot change it

### 2. **Routing Architecture Issue** (HIGH PRIORITY)
**Issue**: Plan has separate `index.html` and `game.html`, but:
- Vite serves static files - can't handle `/game/:id` route dynamically
- Express needs to serve the frontend OR we need single-page app

**Solution**: **Single Page Application (SPA)** approach:
- One `index.html` file
- Client-side routing: Parse URL path to determine if on `/game/:id`
- Express serves `index.html` for all non-API routes (fallback)
- Vite dev server proxies API requests to Express backend

### 3. **Game State Visibility Security** (MEDIUM PRIORITY)
**Issue**: API returns full game state including `playerA_choice` and `playerB_choice`, but:
- Player B shouldn't see Player A's choice until both have submitted
- Need to filter responses based on player role

**Solution**: **Filter game state in API response**:
- If status is 'waiting_B': Hide playerA_choice from Player B
- If status is 'waiting_A': Hide playerB_choice from Player A  
- Only show both choices when status is 'completed' or 'draw'
- Return different views: `getGameStateForPlayer(gameId, playerRole)`

### 4. **Race Condition on Submissions** (MEDIUM PRIORITY)
**Issue**: What if both players submit at exact same time?
- Could cause database conflicts
- Need atomic operations

**Solution**: **Database transaction/locking**:
- Use SQLite transactions for choice updates
- Check current state before updating (prevent overwrites)
- Return error if choice already submitted for that player

### 5. **Missing Dev Server Coordination** (MEDIUM PRIORITY)
**Issue**: Need to run Vite (port 5173) and Express (port 3000) simultaneously
- Plan mentions "concurrently" but doesn't include package

**Solution**: Add `concurrently` as dev dependency:
- `npm install -D concurrently`
- Script: `"dev": "concurrently \"npm run dev:server\" \"npm run dev:client\""`
- Vite config: Proxy `/api/*` to `http://localhost:3000`

### 6. **UUID Validation Missing** (LOW PRIORITY)
**Issue**: No validation that game ID is actually a valid UUID format
- Could allow injection or invalid IDs

**Solution**: Add UUID format validation in API routes:
- Use regex or uuid.validate() to check format
- Return 400 Bad Request for invalid format

## 🔧 Important Improvements to Add Now

### 7. **Database Schema Enhancements**
**Add fields**:
- `playerA_token` (TEXT): Optional token to verify Player A identity (UUID)
- `playerB_token` (TEXT): Optional token to verify Player B identity (UUID)
- **Why**: Extra security layer, prevents unauthorized submissions
- **For now**: Can use localStorage-based approach (simpler), but schema ready for tokens

### 8. **Status Flow Clarification**
**Current statuses**: 'waiting_A' | 'waiting_B' | 'completed' | 'draw'
**Issue**: Ambiguous - what if Player A hasn't submitted yet?

**Better flow**:
- `created` - Game created, waiting for Player A to submit
- `waiting_B` - Player A submitted, waiting for Player B
- `waiting_A` - Player B submitted first (edge case), waiting for Player A
- `completed` - Both submitted, winner determined
- `draw` - Both submitted, it's a draw

**OR simpler** (recommended for MVP):
- `waiting_A` - Waiting for Player A's choice
- `waiting_B` - Waiting for Player B's choice  
- `completed` - Game finished (winner exists)
- `draw` - Game finished with draw

### 9. **Error Response Standardization**
**Add consistent error format**:
```json
{
  "error": "Game not found",
  "code": "GAME_NOT_FOUND",
  "statusCode": 404
}
```

### 10. **Vite Configuration for API Proxying**
**Need explicit Vite config**:
```js
export default {
  server: {
    proxy: {
      '/api': 'http://localhost:3000'
    }
  }
}
```

## 🎯 Restrictions to Set Now (Keep It Simple)

### 11. **No Game Expiration (For Now)**
- Don't implement game expiration/cleanup yet
- Keep it simple - games persist indefinitely
- Can add expiration later if needed

### 12. **No Game History/Chaining**
- When draw happens, Player B creates completely new game
- Don't track game chains or history
- Simple: "Draw! Create new game" button

### 13. **No Rate Limiting (For Now)**
- Don't implement rate limiting on API
- Keep it simple for MVP
- Can add later if abuse occurs

### 14. **Single Game Per Browser Session**
- Use localStorage to track current game
- If user creates new game, clear old one from localStorage
- Prevents confusion

## 📋 Additional Considerations

### 15. **Body Parser**
**Issue**: Express needs to parse JSON bodies
**Solution**: Use built-in `express.json()` middleware (Express 4.16+)
- No extra package needed

### 16. **CORS Configuration**
**Issue**: CORS needed, but should be specific
**Solution**: Configure CORS properly:
```js
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? 'https://yourdomain.com' 
    : 'http://localhost:5173',
  credentials: true
}))
```

### 17. **Database File Location**
**Issue**: Where to store SQLite DB file?
**Solution**: Create `data/` directory, store `games.db` there
- Add `data/` to `.gitignore`

### 18. **Environment Variables**
**Add**: `.env` file support (optional for now, but good practice):
- `PORT=3000`
- `NODE_ENV=development`
- Can use `dotenv` package later if needed

## ✅ Summary of Changes Needed

1. **Change to SPA architecture** (single index.html, client-side routing)
2. **Add localStorage-based player identification**
3. **Filter game state responses by player role**
4. **Add concurrently package for dev scripts**
5. **Configure Vite proxy for API**
6. **Add UUID format validation**
7. **Add database transactions for choice updates**
8. **Clarify status flow**
9. **Standardize error responses**
10. **Add data/ directory for database**

## 🚫 What We're NOT Adding (Keep Simple)

- Game expiration/cleanup
- Game history/chaining
- Rate limiting
- Player tokens (using localStorage instead)
- Environment variables (hardcode for now)
- Authentication/login
- Game statistics
- Multiple games per user
