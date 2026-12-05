# Phase 6: Testing & Deployment

## Goal

Production-ready deployment on Raspberry Pi with auto-start on boot and comprehensive test coverage.
## Status

Not started

## Testing Strategy

### Test Pyramid

```
        /\
       /  \      E2E (Playwright)
      /----\     - 10% of tests
     /      \    - Critical user flows
    /________\
   /          \
  /            \  Integration (Supertest)
 /--------------\- 30% of tests
/                \- API endpoints, DB operations
/________________\
/                  \
/                    \  Unit (Node test runner)
/----------------------\- 60% of tests
/                        \- Pure functions, logic
/________________________\
```

### Unit Tests (60%)

**Coverage:**
- `lib/auth.js` - password hashing, verification
- `lib/preferences.js` - preferences CRUD
- `lib/alert-classifier.js` - severity classification
- `lib/route-colors.js` - CSV parsing (already done)
- `public/app.js` - normalize functions, sort logic (already done)

**Tools:**
- Node.js built-in test runner (`node --test`)
- No mocking library needed (pure functions)

**Command:** `npm test`

### Integration Tests (30%)

**Coverage:**
- Auth endpoints (register, login, logout, me)
- Preferences endpoints (GET, POST)
- Alert endpoints (list, acknowledge, unacknowledge)
- Database operations (CRUD, migrations)
- API error handling (401, 404, 500)

**Tools:**
- `supertest` - HTTP assertions
- `better-sqlite3` - test database (separate from dev)
- Node.js built-in test runner

**Setup:**
```javascript
const request = require('supertest');
const app = require('../server');  // Express app
const db = require('../db');       // Test database

beforeEach(() => {
  // Clear test database
  db.exec('DELETE FROM users');
  db.exec('DELETE FROM preferences');
});

test('POST /api/auth/register creates user', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email: 'test@example.com', password: 'password123' });
  
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
});
```

**Command:** `npm run test:integration`

### E2E Tests (10%)

**Coverage:**
- Login/register flow
- Station/route selection
- Dashboard rendering with real data
- Alert acknowledgment
- Theme switching
- Kiosk mode

**Tools:**
- Playwright - browser automation
- Test against running server (dev mode)

**Setup:**
```javascript
const { test, expect } = require('@playwright/test');

test('user can login and see dashboard', async ({ page }) => {
  await page.goto('http://localhost:3000/login.html');
  await page.fill('[name="email"]', 'test@example.com');
  await page.fill('[name="password"]', 'password123');
  await page.click('button[type="submit"]');
  
  await expect(page.locator('#station-name')).toBeVisible();
});
```

**Command:** `npm run test:e2e`

### Test Coverage Goals

- **Unit tests:** 90%+ coverage of `lib/`
- **Integration tests:** 100% of API endpoints
- **E2E tests:** Critical user flows only (5-10 tests)

### Continuous Integration

**GitHub Actions** (or self-hosted runner on Pi)

```yaml
name: Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
      - run: npm ci
      - run: npm test
      - run: npm run test:integration
      - run: npm run test:e2e
```

**Note:** E2E tests need a running server. Use `playwright.config.js` to start/stop server.

## Deployment

### Raspberry Pi Setup Guide

**Hardware Requirements**
- Raspberry Pi 4 (4GB RAM) or newer
- MicroSD card (32GB+, Class 10)
- Power supply (5V, 3A USB-C)
- HDMI cable
- Optional: case with cooling, touchscreen

**1. Install Raspberry Pi OS**

Download Raspberry Pi OS (64-bit, desktop):
```bash
# Use Raspberry Pi Imager or:
wget https://downloads.raspberrypi.org/raspios_arm64/images/...
```

Flash to SD card, enable SSH:
```bash
# On boot partition:
touch ssh
```

**2. Initial Setup**

Boot Pi, connect to network, SSH in:
```bash
ssh pi@raspberrypi.local  # default password: raspberry
```

Update system:
```bash
sudo apt update && sudo apt upgrade -y
```

Configure:
```bash
sudo raspi-config
# - Change password
# - Set hostname
# - Enable auto-login (if kiosk)
# - Set screen resolution
```

**3. Install Node.js**

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

Verify:
```bash
node --version  # v20.x
npm --version
```

**4. Install Application**

Clone repo:
```bash
git clone https://github.com/evanszymkowicz/next-arriving-metro.git
cd next-arriving-metro
```

Install dependencies:
```bash
npm ci --production
```

Configure environment:
```bash
nano .env
# WMATA_KEY=your_key_here
# PORT=3000
```

Test:
```bash
npm start
# Visit http://raspberrypi.local:3000
```

**5. Setup systemd Service**

Create service file:
```bash
sudo nano /etc/systemd/system/next-arriving-metro.service
```

```ini
[Unit]
Description=Next Arriving Metro
After=network.target

[Service]
Type=simple
User=pi
WorkingDirectory=/home/pi/next-arriving-metro
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

Enable and start:
```bash
sudo systemctl daemon-reload
sudo systemctl enable next-arriving-metro
sudo systemctl start next-arriving-metro
```

Check status:
```bash
sudo systemctl status next-arriving-metro
```

**6. Setup Kiosk Browser (Optional)**

Install Chromium:
```bash
sudo apt install -y chromium-browser
```

Create autostart directory:
```bash
mkdir -p ~/.config/autostart
```

Create desktop entry:
```bash
nano ~/.config/autostart/next-arriving-metro.desktop
```

```ini
[Desktop Entry]
Type=Application
Name=Next Arriving Metro
Exec=chromium-browser --kiosk --disable-infobars --start-maximized --disable-session-crashed-blah http://localhost:3000?kiosk=true
```

Reboot to test:
```bash
sudo reboot
```

**7. Maintenance**

**View logs:**
```bash
sudo journalctl -u next-arriving-metro -f
```

**Restart service:**
```bash
sudo systemctl restart next-arriving-metro
```

**Update application:**
```bash
cd ~/next-arriving-metro
git pull
npm ci --production
sudo systemctl restart next-arriving-metro
```

**Backup SD card:**
```bash
# On your computer:
sudo dd if=/dev/sdX of=next-arriving-metro-backup.img bs=4M
```

### Production Checklist (simplified for private network)

- [ ] Change default Raspberry Pi password
- [ ] Set Metro API key (from Metro developer portal)
- [x] ~~Configure firewall~~ - skip, private network
- [x] ~~Enable automatic security updates~~ - skip, just `apt upgrade` manually
- [ ] Monitor CPU temperature occasionally: `vcgencmd measure_temp`
- [ ] Test recovery: pull power, verify auto-restart
- [ ] Test network drop: unplug Ethernet, verify reconnection
- [ ] Document admin credentials in secure location
- [x] ~~HTTPS setup~~ - skip unless paranoid about neighbors

### Maintenance (simplified)

**Update application:**
```bash
cd ~/next-arriving-metro
git pull
npm ci --production
sudo systemctl restart next-arriving-metro
```

**No auto-updates** - just pull manually when you want new features.

**Backup SD card:**
```bash
# On your computer, monthly or before major changes:
sudo dd if=/dev/sdX of=next-arriving-metro-backup.img bs=4M
```

### Basic monitoring script (optional for private network)

**Skip email alerts - you'll notice if the display goes dark.**

Simple temperature check:
```bash
#!/bin/bash
# monitor.sh - run via cron every 5 minutes (optional)

TEMP=$(vcgencmd measure_temp | cut -d= -f2 | cut -d"'" -f1)
if (( $(echo "$TEMP > 70" | bc -l) )); then
  echo "Warning: CPU temperature $TEMP°C"
  # Optional: log to file, no email needed
fi

if ! systemctl is-active --quiet next-arriving-metro; then
  echo "Warning: Service not running"
  # Just use: sudo systemctl status next-arriving-metro
fi
```

**Or just skip monitoring entirely** - use `systemctl status` when something's wrong.

**Cron job:**
```bash
crontab -e
# */5 * * * * /home/pi/next-arriving-metro/scripts/monitor.sh
```

## File Organization

```
next-arriving-metro/
├── server.js
├── config.js
├── db.js
├── package.json
├── .env
├── lib/
│   ├── auth.js
│   ├── preferences.js
│   ├── alert-classifier.js
│   ├── route-colors.js
│   ├── metro-stations.js
│   └── kiosk.js
├── routes/
│   ├── auth.js
│   ├── preferences.js
│   └── alerts.js
├── public/
│   ├── index.html
│   ├── app.js
│   ├── styles.css
│   ├── login.html
│   ├── login.js
│   ├── settings.html
│   ├── settings.js
│   ├── alerts.html
│   ├── alerts.js
│   └── mockups/
├── test/
│   ├── app.test.js
│   ├── route-colors.test.js
│   ├── auth.test.js
│   ├── db.test.js
│   ├── preferences.test.js
│   ├── alert-classifier.test.js
│   ├── auth-api.test.js
│   ├── preferences-api.test.js
│   └── e2e/
│       ├── login.spec.js
│       ├── settings.spec.js
│       └── dashboard.spec.js
├── scripts/
│   ├── monitor.sh
│   └── backup.sh
└── docs/
    └── raspberry-pi-setup.md
```

## Acceptance Criteria

- [ ] Unit tests cover 90%+ of `lib/` code
- [ ] Integration tests cover all API endpoints
- [ ] E2E tests cover critical user flows
- [ ] All tests pass: `npm test`, `npm run test:integration`, `npm run test:e2e`
- [ ] Test coverage report generated
- [ ] Raspberry Pi setup guide written and tested
- [ ] systemd service configured for auto-start
- [ ] Service restarts on crash
- [ ] Kiosk browser autostarts on boot (if kiosk mode)
- [ ] Monitoring script detects high temperature
- [ ] Monitoring script detects service crash
- [ ] Backup script tested and documented
- [ ] Production checklist completed
- [ ] No breaking changes to existing functionality

## Out of Scope

- Docker containerization (keep it simple for Pi)
- Load balancing / horizontal scaling
- HTTPS setup (skip for private network unless paranoid)
- Automated backups to cloud (just copy SD card monthly)
- Zero-downtime deployments
- Auto-updates (just `git pull` manually)
- Monitoring with email alerts (just check status manually)

## Migration Path to Phase 7

- All tests in place before theme work
- Deployment process documented
- Theme changes can be tested via existing test suite
- No breaking changes to testing or deployment
