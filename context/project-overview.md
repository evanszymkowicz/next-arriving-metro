# next-arriving-metro

## Project Overview

A small app that shows the next arriving Metro rail and bus predictions for a configured
station/stop. The backend fetches live data from the Metro developer API and exposes a
single endpoint; the frontend polls it and renders arrivals, alerts, and weather.

## Architecture

1. **Backend**: Node.js + Express. Reads `.env` for the Metro API key. Polls Metro endpoints on a schedule and caches the latest response in memory. SQLite database stores user accounts, station configurations, and alert preferences.
2. **Frontend**: Static HTML/CSS/JS in `public/`. Requires authentication. Polls `/api/arrivals` (with auth token) and renders arrivals, alerts, and weather for the user's configured station/stop.

## User System

- **Accounts**: Users register with username/password. Passwords hashed with bcrypt.
- **Station config**: Each user configures their station code, lines, and optional bus stops (radius, routes, location).
- **Alert preferences**: Each user sets minimum alert severity (minor, moderate, severe).
- **Authentication**: JWT tokens or session cookies protect `/api/arrivals` and config endpoints.

## Metro API

- Rail predictions: `https://api.wmata.com/StationPrediction.svc/json/GetPrediction/{codes}`
- Bus predictions: `https://api.wmata.com/NextBusService.svc/json/jPredictions?StopID={stopId}`
- Alerts and weather endpoints are planned but not implemented yet.

## Current State

Phase 1 (core dashboard) is complete and hardened through a full code audit. The repo contains an Express server (`server.js`) and a starter frontend (`public/index.html`, `public/app.js`, `public/styles.css`). The backend core is implemented:

- Rail predictions are fetched and cached for the configured station (polls every 20s).
- Bus stops are discovered via Metro `jStops` using the configured `bus.radius`, then filtered to the desired routes; predictions are polled for each discovered stop (polls every 30s).
- Rail and bus alerts are fetched and filtered by configured lines/routes (polls every 60s).
- Bus route colors are loaded from Metro GTFS `routes.txt` and attached to predictions (refreshes daily).
- Route colors use process-specific temp directory (`os.tmpdir()`) and atomic swap to avoid race conditions.
- Error recovery: tracks consecutive failures per endpoint, logs warnings after 3 failures, logs recovery when endpoint succeeds again.
- `public/app.js` polls `/api/arrivals` and renders the dashboard with theme support (light/dark).
- `npm test` runs 18 tests (Node's built-in test runner) covering frontend normalization/sorting and backend route-colors parsing.
- Weather is not implemented.
- User authentication and per-user configuration are not implemented (planned for Phase 2).

### Audit Fixes Applied

Security & Correctness:
- Hardcoded temp path replaced with `os.tmpdir()` + process-specific subdirectory
- Race condition in `routeColors` fixed (atomic swap instead of delete+assign)
- Null `Minutes` from WMATA no longer becomes 0 (shows "No data" instead of "ARR")
- `innerHTML` replaced with `textContent` in alert display to prevent XSS
- Error recovery added with failure tracking and warnings after 3 consecutive failures

Performance:
- Blocking `fs.writeFileSync` replaced with async `fs.promises.writeFile`
- Sequential bus API delays reduced from 250ms to 100ms

Code Quality:
- `updateRailAlerts` and `updateBusAlerts` consolidated into single `updateAlerts(type)` helper
- `buildRailRows` and `buildBusRows` share common `buildArrivalRow` helper
- Dead code removed from `config.js` (`name`, `directions` fields unused)
- Theme toggle SVGs consolidated from two `<svg>` elements to one with CSS visibility

Testing:
- Added `test/server.test.js` with 6 tests for `parseRouteColors` edge cases
- All 18 tests passing

## Tech Stack

- Node.js
- Express
- SQLite via `better-sqlite3` (synchronous API, prebuilt binaries, stable)
- Authentication: JWT tokens or session cookies, bcrypt for password hashing
- Vanilla HTML/CSS/JS frontend

## Backend Proxy Route — `/api/arrivals`

Single endpoint, requires authentication. Security contract:

- **WMATA key stays server-side.** Read from `process.env.WMATA_KEY`. Never returned in a response, never logged.
- **Frontend never calls WMATA directly.** It polls `/api/arrivals` (with auth token) and receives only prediction data.
- **Cache lives in memory only.** No persistence for Metro data. Stale data is fine — predictions refresh on the next poll cycle.
- **User config loaded from database.** Endpoint reads user's station config (station code, lines, bus settings) from SQLite and fetches data for that configuration.
- **Response shape is the app's contract, not WMATA's.** The route filters and transforms WMATA responses into exactly what the frontend needs. If WMATA changes its format, only this route breaks.
- **Alerts filtered by user preferences.** Severity classifier runs server-side, then alerts are filtered by user's `min_severity` preference before being returned.

## Alert System

- **Server-side severity classifier.** WMATA incidents are classified by keyword matching (suspended/emergency/closed → severe, delay/single-tracking → moderate, maintenance/advisory → minor). No persistence — classification happens in memory on each poll.
- **Alert data flows through `/api/arrivals`.** The response includes alert counts by severity and the list of new (unseen) alerts, filtered by user's minimum severity preference. No separate alert endpoints.
- **Frontend shows auto-dismissing toasts.** When new alerts arrive, a toast appears for ~10 seconds with severity badge and description, then disappears. No user interaction required.
- **No alert acknowledgment or dashboard page.** Alerts are informational only. The user sees them and they go away. No persistent alert state per user.

## Risks & Watch Items

- Metro API rate limits — polling cadence should stay conservative.
- The API key must stay in `.env` and never be committed.
- Weather is not implemented.
- Database (SQLite) needs migration strategy and backup plan. Data loss = users lose config.
- Auth security: passwords must be hashed (bcrypt), tokens/sessions must be secure. No plaintext passwords.
- Per-user config: what happens if user has no config yet? Need graceful fallback or forced setup flow.
