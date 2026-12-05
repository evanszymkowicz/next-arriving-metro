# Phase 5: Kiosk Optimization

## Goal

Optimize the dashboard for wall-mounted kiosk display on Raspberry Pi. Add full-screen mode, error recovery, performance tuning, and touch-friendly UI adjustments.

## Status

Not started

## Kiosk Requirements

- **Display:** 1080p or 4K TV/monitor, landscape orientation
- **Viewing distance:** 3-10 feet
- **Interaction:** Touch (occasional) or none (pure display)
- **Uptime:** 24/7, auto-restart on crash
- **Network:** WiFi or Ethernet, handle disconnections gracefully
- **Hardware:** Raspberry Pi 4 or newer (2GB+ RAM)

## Backend Implementation

### New Files
- `lib/kiosk.js` - kiosk-specific helpers (full-screen URL params, auto-refresh)

### Modified Files
- `server.js` - add kiosk mode endpoint, error recovery
- `public/app.js` - kiosk mode logic, error recovery, reconnection

### Kiosk Mode Detection

**URL Parameter:** `?kiosk=true`
- Hides settings link
- Hides logout button (or moves to long-press menu)
- Enables auto-rotation (if configured)
- Disables interactive elements (hover states, etc.)

**Endpoint:** `GET /api/kiosk/config`
- Returns kiosk-specific settings:
  ```json
  {
    "autoRotate": true,
    "rotateInterval": 60000,
    "screensaverDelay": 300000
  }
  ```

### Error Recovery

**Network Disconnection**
- Detect offline status via `navigator.onLine`
- Show "Connection lost" overlay
- Auto-retry every 5 seconds
- Re-fetch data when back online
- Don't show error toasts during disconnection (just overlay)

**API Errors**
- If `/api/arrivals` fails 3 times in a row, show "Data unavailable" state
- Continue polling, don't give up
- Log errors server-side for debugging

**Server Crash**
- Use systemd service with `Restart=always` (see Phase 6)
- Frontend shows "Reconnecting..." overlay
- Auto-reload page if no response for 60 seconds

## Frontend Implementation

### Modified Files
- `public/index.html` - kiosk mode classes, overlay elements
- `public/app.js` - kiosk logic, error recovery
- `public/styles.css` - kiosk styles, touch-friendly adjustments

### Full-Screen Mode

**Toggle Button**
- Settings page: "Enable full-screen mode" checkbox
- URL parameter: `?kiosk=true`
- Uses browser Fullscreen API: `element.requestFullscreen()`
- Fallback: hide browser chrome via CSS (not possible, use actual fullscreen)

**Kiosk UI**
- Larger fonts (1.5x - 2x size)
- High contrast mode option
- No scrollbars (everything fits on screen)
- Clock in corner (optional, can hide)

### Auto-Rotate Views

**Rotation Logic**
- Rotate between: arrivals view, alerts view, weather view (Phase 7)
- Configurable interval (default: 60 seconds)
- Smooth fade transition between views
- Skip rotation if user is interacting (touch/mouse)

**Implementation**
```javascript
let currentView = 0;
const views = ['arrivals', 'alerts', 'weather'];

setInterval(() => {
  if (!userInteracting) {
    currentView = (currentView + 1) % views.length;
    showView(views[currentView]);
  }
}, rotateInterval);
```

### Touch-Friendly UI

**Touch Targets**
- Minimum 44x44px for all interactive elements
- Increase button sizes in kiosk mode
- Add padding around clickable areas

**Touch Gestures**
- Swipe left/right: switch between rail/bus panels
- Long-press: open settings menu (if not hidden)
- Double-tap: toggle full-screen

**Touch Feedback**
- Larger hover states
- Visual feedback on tap (ripple effect)
- Disable hover states on touch devices

### Performance Tuning

**DOM Optimization**
- Limit arrivals list to 8 items (already done)
- Use `requestAnimationFrame` for animations
- Debounce resize events
- Lazy-load alerts view (only when rotated to)

**Memory Management**
- Clear old data from cache (keep last 100 records)
- Use `WeakMap` for DOM node references
- Avoid memory leaks in event listeners

**Network Optimization**
- Compress responses (gzip)
- Cache static assets (already done via Express)
- Use `ETag` for conditional requests

### Screensaver

**Problem:** LCD burn-in on always-on displays

**Solution:** Screensaver after 5 minutes of inactivity
- Dim screen to 20% brightness
- Show moving logo or pattern
- Wake on touch/mouse
- Configurable delay or disable

**Implementation**
```javascript
let screensaverTimeout;

function resetScreensaver() {
  clearTimeout(screensaverTimeout);
  screensaverTimeout = setTimeout(showScreensaver, screensaverDelay);
}

document.addEventListener('mousemove', resetScreensaver);
document.addEventListener('touchstart', resetScreensaver);
```

### Accessibility

**High Contrast Mode**
- Toggle in settings
- Increases contrast ratio to WCAG AAA
- Black/white only, no colors

**Font Size**
- Slider in settings: 100%, 150%, 200%
- Persists in user preferences

**Reduced Motion**
- Disable animations if `prefers-reduced-motion` set
- Respect user preference

## Kiosk Deployment

### Raspberry Pi Setup

**Hardware**
- Raspberry Pi 4 (4GB RAM recommended)
- MicroSD card (32GB+)
- HDMI cable
- Power supply (official recommended)
- Optional: touch screen, case with cooling

**OS**
- Raspberry Pi OS (64-bit, desktop)
- Autologin enabled
- Screen rotation configured (if portrait)

**Browser**
- Chromium in kiosk mode:
  ```bash
  chromium-browser --kiosk --disable-infobars --start-maximized http://localhost:3000?kiosk=true
  ```

**Auto-Start**
- systemd service to start browser on boot
- Restart on crash
- See Phase 6 for deployment guide

### Remote Management

**SSH Access**
- Enable SSH for remote troubleshooting
- Use `raspi-config` to configure

**Updates**
- Auto-update via cron job (weekly)
- Backup SD card image monthly

**Monitoring**
- CPU temperature monitoring
- Network status indicator
- Uptime tracking

## Testing

### Performance Tests
- Load test: 10 concurrent users
- Memory leak test: run for 24 hours
- Network recovery test: disconnect/reconnect WiFi
- Stress test: rapid API calls

### Manual Testing
- Verify full-screen mode works on Chromium
- Test touch gestures on touchscreen
- Verify error recovery after network drop
- Test screensaver activation
- Verify auto-rotation timing
- Test on actual Raspberry Pi hardware

## Acceptance Criteria

- [ ] Kiosk mode via `?kiosk=true` parameter
- [ ] Full-screen mode toggle
- [ ] Larger fonts in kiosk mode (1.5x - 2x)
- [ ] Auto-rotate between views (configurable interval)
- [ ] Touch-friendly UI (44px+ touch targets)
- [ ] Touch gestures (swipe, long-press)
- [ ] Network disconnection overlay
- [ ] Auto-reconnect after network recovery
- [ ] Error state after 3 failed API calls
- [ ] Screensaver after inactivity (configurable delay)
- [ ] High contrast mode
- [ ] Font size adjustment
- [ ] Reduced motion support
- [ ] Performance: no memory leaks over 24h
- [ ] Performance: smooth 60fps animations
- [ ] Raspberry Pi deployment guide (Phase 6)
- [ ] All tests pass
- [ ] No breaking changes to existing functionality

## Out of Scope

- Multi-display support
- Portrait mode optimization (landscape only)
- Video playback
- Custom screensavers (use built-in)
- Remote control via mobile app

## Migration Path to Phase 6

- Add integration tests for kiosk features
- Add E2E tests with Playwright (kiosk mode)
- Write Raspberry Pi deployment guide
- No breaking changes to kiosk system
