# Phase 3: Runtime Configuration

## Goal

Migrate from hardcoded station/bus config to per-user preferences. Preferences persist in database. Dashboard loads user's configured station on login.

## Status

Not started

## Schema Additions

```sql
-- User preferences
CREATE TABLE preferences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE NOT NULL,
  station_code TEXT NOT NULL, 
  station_name TEXT NOT NULL,  
  station_lines TEXT NOT NULL, -- '["GR","YL"]'
  bus_radius INTEGER DEFAULT 500,
  bus_routes TEXT NOT NULL, 
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE stations (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  lines TEXT NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## Backend Implementation

### New Files
- `lib/preferences.js`
- `routes/preferences.js` 
- `lib/metro-stations.js`

### Modified Files
- `server.js`
- `db.js` - create preferences and stations tables
- `public/app.js`

### Database Migration

Add migration logic in `db.js`:
```javascript
// Check if preferences table exists, create if not
const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='preferences'").get();
if (!tableExists) {
  db.exec(`CREATE TABLE preferences (...)`);
}
```

### API Endpoints

**GET /api/preferences**
- Requires authentication
- Returns user's preferences: `{ preferences: { stationCode, stationName, stationLines, busRadius, busRoutes } }`
- Returns 404 if no preferences set yet

**POST /api/preferences**
- Requires authentication
- Body: `{ stationCode, stationName, stationLines, busRadius, busRoutes }`
- Creates or updates preferences
- Returns: `{ success: true, preferences: {...} }`

**GET /api/stations**
- Requires authentication
- Returns list of all Metro rail stations: `{ stations: [{ code, name, lines, lat, lon }] }`
- Data from static file or cached API response

**GET /api/bus-routes?lat=...&lon=...&radius=...**
- Requires authentication
- Returns bus routes near a location: `{ routes: [{ routeId, routeName }] }`
- Calls Metro `jStops` endpoint, extracts unique routes

### Metro Polling Refactor

Current: `server.js` polls single hardcoded station on startup.

New:
- On server start, load all users' preferences
- Poll Metro for each unique station/bus set
- Cache results per station (not global)
- On `/api/arrivals`, return data for current user's station

**Option A: Per-user polling** (simpler, scales to ~10 users)
- Each user's preferences trigger their own polling
- Cache keyed by user_id

**Option B: Per-station polling** (more efficient, scales to ~100 users)
- Cache keyed by station_code
- Multiple users at same station share cache
- Only poll stations that have active users

**Recommendation:** Start with Option A, optimize to Option B if performance becomes an issue.

### Session-Aware `/api/arrivals`

Modify endpoint:
```javascript
app.get('/api/arrivals', requireAuth, (req, res) => {
  const userId = req.session.userId;
  const prefs = getPreferences(userId);
  
  // Use prefs.stationCode, prefs.busRoutes instead of hardcoded config
  const rail = cache.rail[prefs.stationCode];
  const bus = cache.bus[userId]; // or cache.bus[prefs.stationCode] for Option B
  
  // Filter alerts by prefs.stationLines, prefs.busRoutes
  const alerts = filterAlerts(prefs);
  
  res.json({ rail, bus, alerts, serverTime: Date.now() });
});
```

## Frontend Implementation

### New Files
- `public/settings.html` - station/route selector page
- `public/settings.js` - settings form logic
- `public/settings.css` - settings page styles

### Modified Files
- `public/index.html` - add "Settings" link in header
- `public/app.js` - check if preferences exist, redirect to settings if not

### Settings UI

**Station Selector**
- Searchable dropdown of Metro stations
- Show station name, lines (colored badges)
- On select, load nearby bus routes

**Bus Route Selector**
- List of bus routes near selected station
- Checkboxes to select which routes to track
- Default: all routes within radius

**Bus Radius Slider**
- Range: 100m - 1000m
- Default: 500m
- Updates bus routes list dynamically

**Save Button**
- Validates: station selected, at least one bus route selected
- Saves to `/api/preferences`
- Redirects to dashboard on success

### First-Login Flow
1. User registers/logs in
2. `app.js` checks `GET /api/preferences`
3. If 404, redirect to `/settings.html`
4. User selects station and routes
5. Saves preferences
6. Redirects to dashboard
7. Dashboard loads user's configured station

### Existing User Flow
1. User on dashboard
2. Clicks "Settings" in header
3. `/settings.html` loads current preferences
4. User changes station or routes
5. Saves
6. Dashboard refreshes with new data

## Data Migration for Existing Installs

**Problem:** Current hardcoded config lives in `config.js`. Existing users have no preferences.

**Solution:**
1. On server start, check if any users exist
2. If users exist but no preferences, create default preferences from `config.js`
3. Assign to first user (or prompt admin to configure)
4. Eventually deprecate `config.js` (keep as fallback for a few releases)

## Testing

### Unit Tests
- `test/preferences.test.js` - CRUD operations
- `test/metro-stations.test.js` - station data loading

### Integration Tests
- `test/preferences-api.test.js` - endpoints
- Test preferences persistence across sessions
- Test per-user data isolation

### Manual Testing
- Register new user, verify redirect to settings
- Select station, verify bus routes load
- Select bus routes, save, verify dashboard shows correct data
- Change station, verify dashboard updates
- Logout, login as different user, verify separate preferences

## Acceptance Criteria

- [ ] Preferences table created in database
- [ ] Stations table/cache populated with Metro station data
- [ ] `GET /api/preferences` returns user's preferences
- [ ] `POST /api/preferences` creates/updates preferences
- [ ] `GET /api/stations` returns list of Metro stations
- [ ] `GET /api/bus-routes` returns routes near a location
- [ ] Settings page UI at `/settings.html`
- [ ] Can search and select Metro station
- [ ] Can select bus routes for chosen station
- [ ] Preferences save to database
- [ ] Dashboard redirects to settings if no preferences
- [ ] Dashboard loads user's configured station
- [ ] `/api/arrivals` returns data for user's station
- [ ] Settings link in dashboard header
- [ ] Can change station/routes via settings
- [ ] Dashboard updates after changing preferences
- [ ] Multiple users have separate preferences
- [ ] All tests pass
- [ ] No breaking changes to existing auth system

## Out of Scope

- Alert preferences (Phase 4)
- Theme preferences (Phase 7)
- Multiple stations per user
- Sharing preferences between users
- Importing/exporting preferences

## Performance Considerations

- Metro station list: fetch once on startup, cache in database
- Bus routes: fetch on-demand when user changes station, cache in database
- Per-user polling: monitor memory/CPU usage, optimize to per-station polling if needed

## Migration Path to Phase 4

- Add alert preferences (which alerts to show, acknowledge state)
- Modify alert endpoints to respect user preferences
- No breaking changes to station/bus preferences
