# Phase 4: Alert Management

## Goal

Replace single-alert banner with severity-aware alert system. Users have accounts, per-user station configurations, and alert preferences. Alerts appear as auto-dismissing toasts — no user interaction with the alerts themselves (set and forget).

## Status

Not started

## Schema Additions

```sql
-- User accounts
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Per-user station configuration
CREATE TABLE user_config (
  user_id INTEGER PRIMARY KEY,
  station_code TEXT NOT NULL,  -- e.g., 'A03'
  station_name TEXT NOT NULL,
  lines TEXT NOT NULL,  -- JSON array: ["GR", "YL"]
  bus_enabled INTEGER DEFAULT 0,  -- 0 = off, 1 = on
  bus_radius INTEGER DEFAULT 500,
  bus_routes TEXT,  -- JSON array: ["D50", "D60"]
  location_lat REAL,
  location_lon REAL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Per-user alert preferences
CREATE TABLE alert_preferences (
  user_id INTEGER PRIMARY KEY,
  min_severity TEXT DEFAULT 'minor',  -- minor, moderate, severe
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

## Alert Severity Classification

Metro doesn't provide severity levels, so we'll classify based on keywords:

**Severe**
- Keywords: "suspended", "major delay", "emergency", "closed"
- Color: red

**Moderate**
- Keywords: "delay", "single tracking", "shutdown"
- Color: orange

**Minor**
- Keywords: "maintenance", "minor delay", "advisory"
- Color: yellow

**Default:** minor

## Backend Implementation

### New Files
- `lib/alert-classifier.js` - classify Metro incidents by severity
- `lib/auth.js` - authentication helpers (password hashing, session management)
- `routes/auth.js` - login/logout endpoints
- `routes/config.js` - user configuration endpoints
- `db/database.js` - SQLite database connection and initialization (using `better-sqlite3`)

### Modified Files
- `server.js` - add database, auth middleware, alert classification, per-user config loading
- `public/app.js` - render toast notifications for new alerts
- `public/index.html` - add login form (if not authenticated)

### Alert Classification Logic

```javascript
function classifySeverity(description) {
  const desc = description.toLowerCase();
  
  if (desc.includes('suspended') || desc.includes('major delay') || 
      desc.includes('emergency') || desc.includes('closed')) {
    return 'severe';
  }
  
  if (desc.includes('delay') || desc.includes('single tracking') || 
      desc.includes('shutdown')) {
    return 'moderate';
  }
  
  return 'minor';
}
```

### Modified Cache Structure

```javascript
cache.railAlerts = {
  data: [
    {
      IncidentID: '123',
      Description: '...',
      LinesAffected: ['GR'],
      severity: 'moderate',  // added by classifier
      DateUpdated: '...'
    }
  ],
  updated: Date.now(),
  error: null
};
```

### API Endpoints

**Authentication**

`POST /api/auth/register`
- Body: `{ username, password }`
- Creates user account
- Returns: `{ success: true, userId }`

`POST /api/auth/login`
- Body: `{ username, password }`
- Returns: `{ success: true, token }` (JWT or session cookie)

`POST /api/auth/logout`
- Requires authentication
- Clears session
- Returns: `{ success: true }`

**User Configuration**

`GET /api/config`
- Requires authentication
- Returns user's station config and alert preferences

`POST /api/config`
- Requires authentication
- Body: `{ stationCode, stationName, lines, busEnabled, busRadius, busRoutes, locationLat, locationLon }`
- Saves user's station configuration
- Returns: `{ success: true, config }`

`GET /api/alert-preferences`
- Requires authentication
- Returns: `{ preferences: { minSeverity } }`

`POST /api/alert-preferences`
- Requires authentication
- Body: `{ minSeverity }`
- Saves user's alert preferences
- Returns: `{ success: true, preferences: {...} }`

**Arrivals & Alerts**

`GET /api/arrivals`
- Requires authentication
- Loads user's station config from database
- Fetches predictions and alerts for that station/stop
- Classifies alert severity
- Filters alerts by user's `min_severity` preference
- Response includes:
  ```javascript
  {
    rail: {...},
    bus: {...},
    alerts: {
      counts: { severe: 1, moderate: 2, minor: 3 },
      new: [
        {
          id: '123',
          description: '...',
          severity: 'moderate',
          linesAffected: ['GR'],
          routesAffected: ['D50']
        }
      ]
    },
    serverTime: ...
  }
  ```

The server tracks which alerts have been sent as "new" per user since their last poll. Once an alert has been shown, it's removed from `new` on the next response but stays in the cache until it expires from the Metro feed.

## Frontend Implementation

### New Files
- `public/login.html` - login/registration form
- `public/login.js` - authentication logic

### Modified Files
- `public/index.html` - replace alert banner with toast container, redirect to login if not authenticated
- `public/app.js` - track previous alert state, show toasts for new alerts
- `public/styles.css` - toast notification styles, login form styles

### Toast Notifications

**Appearance**
- Appears in top-right or bottom-right corner
- Shows severity badge (colored icon: red/orange/yellow) + truncated description
- Affected lines/routes shown as small colored badges
- Auto-dismisses after 10 seconds
- Multiple toasts stack vertically

**Behavior**
- Fires when `/api/arrivals` response contains alerts in `new` array
- Tracks which alerts have been shown (by ID) to avoid re-showing the same alert
- When Metro removes an alert from the feed (incident resolved), the toast is gone

### Header Alert Indicator (Optional)

**Visual Cue**
- Small colored dot in header if active alerts exist
- Red if any severe, orange if only moderate, yellow if only minor
- No count badge — toasts handle the notification

### Login/Configuration Flow

**First Visit**
- User redirected to `/login.html` if not authenticated
- Can register new account or log in

**After Login**
- If no station config exists, redirect to configuration form
- User enters station code, selects lines, configures bus stops
- User sets minimum alert severity preference
- Redirected to dashboard

**Dashboard**
- Polls `/api/arrivals` every 30s (with auth token)
- Shows arrivals for user's configured station/stop
- Shows auto-dismissing toasts for new alerts meeting user's severity threshold

## Polling Strategy

Current: Dashboard polls `/api/arrivals` every 30s.

New: Continue polling `/api/arrivals` for arrivals and alerts. The response includes alert data filtered by user's preferences, so no separate polling needed.

## Alert Lifecycle

1. Metro publishes incident
2. Server polls incidents, classifies severity, caches
3. User polls `/api/arrivals` (with auth token)
4. Server filters alerts by user's `min_severity` preference
5. Response includes alerts in `new` array (not yet shown to this user)
6. Frontend shows toast notification
7. Toast auto-dismisses after 10 seconds
8. On subsequent polls, alert is no longer in `new` for this user (already shown)
9. When incident expires (removed from Metro feed), it's gone from cache and future responses

## Testing

### Unit Tests
- `test/alert-classifier.test.js` - severity classification logic
- `test/auth.test.js` - authentication helpers

### Manual Testing
- Register new account, verify user created in database
- Log in, verify session created
- Configure station, verify config saved
- Set alert preferences, verify saved
- Trigger alert (or use test data), verify classification
- Verify toast appears on dashboard with correct severity badge
- Verify toast respects `min_severity` preference
- Verify toast auto-dismisses after ~10 seconds
- Verify multiple toasts stack
- Wait for alert to expire from Metro feed, verify it's gone
- Log out, verify session cleared

## Acceptance Criteria

- [ ] Database schema created (users, user_config, alert_preferences)
- [ ] User registration and login endpoints work
- [ ] Authentication middleware protects `/api/arrivals` and config endpoints
- [ ] User can configure station code, lines, bus settings
- [ ] User can set minimum alert severity preference
- [ ] Alert classifier correctly categorizes Metro incidents by severity
- [ ] Cached alerts include `severity` field
- [ ] `/api/arrivals` response includes `alerts.counts` and `alerts.new` filtered by user preferences
- [ ] Toast notification appears for new alerts
- [ ] Toast shows severity badge, description, affected lines/routes
- [ ] Toast auto-dismisses after ~10 seconds
- [ ] Multiple toasts stack vertically
- [ ] Expired alerts removed from responses
- [ ] All tests pass
- [ ] No breaking changes to core arrivals logic (just adds auth and per-user config)

## Out of Scope

- Push notifications (browser/OS level)
- Audio alerts
- Email/SMS notifications
- Alert history (keep only active alerts)
- Custom alert rules (e.g., "alert me only if my route is affected")
- Alert acknowledgment or persistence
- Separate alert dashboard page
- Touch/tap interaction with alerts
- Multi-station configurations per user
- Admin user roles or permissions
