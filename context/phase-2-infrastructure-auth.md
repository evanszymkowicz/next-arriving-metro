# Phase 2: Infrastructure & Auth

## Goal

Add SQLite database and user authentication system. Users can register, log in, and have persistent sessions. Foundation for multi-user support and per-user preferences in Phase 3.

**For small private network (you + friends/family):** Simplified auth - no rate limiting, no email verification, no password reset flow. Just email/password with bcrypt hashing.

## Status

Not started

## Technical Decisions

- **Database:** SQLite via `better-sqlite3` (synchronous API, file-based, zero config)
- **Password hashing:** bcrypt
- **Session management:** express-session with SQLite store (connect-sqlite3)
- **Auth method:** Email/password

## Schema

```sql
-- Users table
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Sessions table (managed by connect-sqlite3)
-- Auto-created by the session store
```

**Out of Scope:** User preferences (station, bus routes, theme) added in Phase 3.

## Backend

### Dependencies
- `better-sqlite3` - SQLite driver
- `bcrypt` - password hashing
- `express-session` - session management
- `connect-sqlite3` - SQLite session store

### New Files
- `db.js` - database init
- `lib/auth.js` - authentication helpers
- `routes/auth.js` - auth endpoints (register, login, logout)

### Modified Files
- `server.js` - database, add session middleware, mount auth routes
- `package.json` - add dependencies

### API Endpoints

**POST /api/auth/register**
- Body: `{ email, password }`
- Validates email format, password strength (min 8 chars)
- Hashes password with bcrypt (cost factor 10)
- Creates user record
- Returns: `{ success: true, user: { id, email } }`
- Errors: 400 if email exists or validation fails

**POST /api/auth/login**
- Body: `{ email, password }`
- Verifies password against stored hash
- Creates session
- Returns: `{ success: true, user: { id, email } }`
- Errors: 401 if credentials invalid

**POST /api/auth/logout**
- Requires authentication
- Destroys session
- Returns: `{ success: true }`

**GET /api/auth/me**
- Requires authentication
- Returns current user: `{ user: { id, email } }`
- Errors: 401 if not authenticated

### Middleware
- `requireAuth` - checks `req.session.userId`, returns 401 if missing
- Attach to protected routes in Phase 3

## Frontend

### New Files
- `public/login.html` - login/register
- `public/login.js` - auth form logic
- `public/login.css` - auth page styles or extend styles.css

### Modified Files
- `public/app.js` - check auth on load, redirect to login if none
- `public/index.html` - no changes needed

### Login/Register UI

**Login Form**
- Email input
- Password input
- Submit button
- Link: "Register or Sign In"
- Error display for invalid credentials

**Register Form**
- Email input
- Password input
- Confirm password input
- Submit button
- Link: "Already have an account? Login"
- Validation: email format, password match, min 8 chars
- Error display for validation failures

### Auth Flow
1. User visits`/`(dashboard)
2. `app.js` calls `GET /api/auth/me`
3. If 401, redirect to `/login.html`
4. User logs in or registers
5. On success, redirect to `/` (dashboard)
6. Logout button in dashboard header (calls `/api/auth/logout`, redirects to login)

## Security Considerations

- Passwords hashed with bcrypt (cost 10) - slow to brute force
- Session cookies: httpOnly, secure (if HTTPS), sameSite=strict
- **Skip rate limiting** - private network, not a public API
- SQL injection prevented by using parameterized queries (better-sqlite3 default)
- XSS prevented by escaping user input in frontend (React-style, or manual)
- **Skip email verification** - if someone forgets password, you manually reset in database
- **Skip password reset flow** - not needed for small network, can add later if requested

## Testing

### Unit Tests
- `test/auth.test.js` - password hashing, verification
- `test/db.test.js` - database initialization, schema

### Integration Tests
- `test/auth-api.test.js` - register, login, logout, me endpoints
- Test session persistence across requests
- Test 401 responses for protected routes

### Manual Testing
- Register new user, verify database record created
- Login, verify session cookie set
- Access protected route, verify 200
- Logout, verify session destroyed
- Access protected route after logout, verify 401

## Acceptance Criteria

- [ ] SQLite database initializes on server start
- [ ] Users table created with correct schema
- [ ] Can register new user via `/api/auth/register`
- [ ] Password hashed with bcrypt before storage
- [ ] Can login via `/api/auth/login` with correct credentials
- [ ] Login creates session, sets session cookie
- [ ] Can logout via `/api/auth/logout`, destroys session
- [ ] `GET /api/auth/me` returns current user if authenticated
- [ ] `GET /api/auth/me` returns 401 if not authenticated
- [ ] Login page UI at `/login.html`
- [ ] Can register via login page UI
- [ ] Can login via login page UI
- [ ] Dashboard redirects to login if not authenticated
- [ ] Logout button in dashboard header
- [ ] All tests pass (unit + integration)
- [ ] No security vulnerabilities (no plaintext passwords, no SQL injection, no XSS)

## Out of Scope

- User preferences (Phase 3)
- Password reset flow (skip for private network - manually reset in database if needed)
- Email verification (skip for private network)
- SSO/OAuth (explicitly out of scope)
- Rate limiting (skip for private network)
- HTTPS setup (skip for private network)

## Quick Start Path

Simple setup flow for first user:
- On first server start, if no users exist, create a default admin account
- Or: skip auth entirely until you add friends (auto-login for first user)
- Add `setup.md` with "Quick Start" section: zero to dashboard in 5 minutes

**Recommendation:** Auto-login for first user, enforce auth when adding friends.

## Migration Path

Phase 3:
- Add `preferences` table with `user_id` foreign key
- Add endpoints for preferences CRUD
- Modify dashboard to load user preferences instead of hardcoded config
- No breaking changes to auth system
