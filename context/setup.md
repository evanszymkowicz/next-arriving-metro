# Quick Start Guide


### Prerequisites

- Node.js 20+ installed
- Metro API key from https://developer.wmata.com/
- A station code

### 1. Install

```bash
git clone https://github.com/evanszymkowicz/next-arriving-metro.git
cd next-arriving-metro
npm install
```

### 2. Configure API Key

```bash
echo "WMATA_KEY=your_api_key_here" > .env
```

### 3. Start Server

```bash
npm start
```

Server should be running at http://localhost:3000

### 4. First-Time Setup

**Option A: Auto-login (recommended for first user)**
- Server detects no users exist
- Creates default admin account automatically
- Skips login screen
- Takes you directly to station selection

**Option B: Manual registration**
- Visit/login.html
- Register with any email/password
- Select your station and bus routes
- Done

### 5. Pick Your Station

1. Search for your station
2. Select it
3. Choose which bus routes to track
4. Save

Dashboard loads with your station's live data.


### 1. Share the URL

```
http://your-laptop-ip:3000
```

(Or run on a Raspberry Pi for 24/7 uptime - see Phase 6 deployment guide)

### 2. Each Person Registers

- Visit the URL
- Click "Register"
- Pick their own station and bus routes
- Done

### 3. Everyone Has Separate Preferences

Each user sees their own station's arrivals. No interference.

---

## Password Reset (Manual)

If someone forgets their password:

```bash
# SSH into the Pi or open a terminal
cd ~/next-arriving-metro

# Open the database
sqlite3 data/metro.db

# List users
SELECT id, email FROM users;

# Update password (replace 'hashed_password' with bcrypt hash)
# Generate hash: node -e "console.log(require('bcrypt').hashSync('newpassword', 10))"
UPDATE users SET password_hash = 'hashed_password' WHERE email = 'friend@example.com';

.quit
```

Or just delete and re-register:

```sql
DELETE FROM users WHERE email = 'friend@example.com';
```

---

## Troubleshooting

**Server won't start:**
- Check `.env` has `WMATA_KEY`
- Check port 3000 isn't in use: `lsof -i :3000`

**No data showing:**
- Check Metro API key is valid
- Check internet connection
- Look at server logs for errors

**Can't access from other devices:**
- Make sure you're on the same network
- Use your laptop's IP address, not localhost
- Check firewall isn't blocking port 3000

---

## Next Steps

1. **Phase 5: Optimization** - Set up on Raspberry Pi for wall-mounted display
2. **Phase 7: Refine Theme** - Choose your favorite theme
