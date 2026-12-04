# Project Roadmap

## Scope: Small Private Network

This project will be used by you at home, then expanded to friends and family. All specs are designed for this use case:
- **SQLite** for database (perfect for single-device, <20 users)
- **Email/password auth** (no SSO complexity)
- **Simplified auth** (no rate limiting, no email verification, no password reset flow)
- **Simplified deployment** (no firewall, no HTTPS, no auto-updates)
- **Manual maintenance** (git pull when you want updates, systemctl status for troubleshooting)

## Current State (Phase 1 - Complete)

Single-station dashboard showing rail and bus arrivals for Columbia Heights (E04). Backend polls Metro API, caches in memory, serves `/api/arrivals`. Frontend displays two-column layout with alert banner. Light/dark theme toggle. No authentication, no database, hardcoded station config.

## Quick Start

See `setup.md` to get from zero to dashboard in 5 minutes.

## Phases

### Phase 2: Infrastructure & Auth
Add SQLite database, user accounts (email/password), session management, login/register UI. Foundation for multi-user support.

**Simplified for private network:** No rate limiting, no email verification, no password reset. Auto-login for first user.

**Status:** Not started

### Phase 3: Runtime Configuration
Station selector, bus route selector, migrate from hardcoded config to per-user preferences. Users can pick their station and routes via UI.

**Status:** Not started

### Phase 4: Alert Management
Full alert list view, severity filtering, acknowledge/dismiss, visual notifications. Replace single-alert banner with comprehensive alert dashboard.

**Status:** Not started

### Phase 5: Kiosk Optimization
Full-screen mode, auto-rotate views, error recovery, Raspberry Pi performance tuning, touch-friendly UI.

**Status:** Not started

### Phase 6: Testing & Deployment
Integration tests, E2E tests with Playwright, Raspberry Pi deployment guide, auto-start on boot.

**Simplified for private network:** No firewall, no HTTPS, no auto-updates, no monitoring with email alerts. Just manual maintenance.

**Status:** Not started

### Phase 7: Theme Refinement
Extract branding from wmata.com and Metro 50 materials using Playwright. Build two complete themes: Metro (official branding), Flipboard (Metro 50 aesthetic with center-aligned clock). Theme selector + time-based auto-switch.

**Simplified for private network:** Skip manual theme override preference, just use time-based auto-switch (day/night).

**Status:** Not started

## Out of Scope

- Multi-device sync
- Mobile app
- Transit modes beyond Metro rail and bus
- Real-time vehicle tracking (GPS)
- Service status history/analytics
