# Phase 7: Theme Refinement

## Goal

Extract official Metro branding and Metro 50 anniversary branding using Playwright. Build two complete themes: Metro (official Metro branding) and Flipboard (Metro 50 aesthetic with center-aligned clock). Add theme selector with time-based auto-switching.

## Status

Not started

## Branding Research

### Metro Official Branding

**Source:** https://www.wmata.com/

**Extract with Playwright:**
- Color palette (hex codes)
- Font families
- Logo usage guidelines
- Icon styles
- Border radii
- Spacing patterns

**Expected brand elements:**
- Metro logo (roundel) - already have SVG
- Line colors (RD, OR, SV, BL, YL, GR)
- Typography (likely Helvetica or similar sans-serif)
- Cream/brown color scheme
- Clean, modern aesthetic

### Metro 50 Anniversary Branding

**Source:** https://www.wmata.com/about/all-about-metro/metro-50.html

**Extract with Playwright:**
- Metro 50 logo
- Anniversary color palette
- Special typography
- Retro/modern design elements
- Historical design references

**Expected brand elements:**
- Metro 50 logo (variations)
- Anniversary-specific colors
- Retro typography (1970s-inspired?)
- "50" graphical treatments

## Branding Extraction

### Script: `scripts/extract-branding.js`

Use Playwright to scrape branding data:

```javascript
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  // Extract colors
  await page.goto('https://www.wmata.com/');
  const colors = await page.evaluate(() => {
    const elements = document.querySelectorAll('*');
    const colorSet = new Set();
    elements.forEach(el => {
      const styles = getComputedStyle(el);
      colorSet.add(styles.backgroundColor);
      colorSet.add(styles.color);
    });
    return Array.from(colorSet);
  });
  
  // Extract fonts
  const fonts = await page.evaluate(() => {
    const fonts = new Set();
    document.querySelectorAll('*').forEach(el => {
      fonts.add(getComputedStyle(el).fontFamily);
    });
    return Array.from(fonts);
  });
  
  // Extract logos
  const logos = await page.$$eval('img, svg', elements => 
    elements.filter(el => 
      el.src?.includes('logo') || 
      el.classList.contains('logo')
    ).map(el => ({
      src: el.src || el.outerHTML,
      alt: el.alt
    }))
  );
  
  console.log({ colors, fonts, logos });
  
  await browser.close();
})();
```

**Output:** `public/branding/metro.json`

```json
{
  "colors": {
    "primary": "#231F20",
    "secondary": "#FFFFFF",
    "cream": "#F5F1E7",
    "brown": "#8B7355",
    "accent": "#..."
  },
  "fonts": {
    "primary": "Helvetica Neue, Helvetica, Arial, sans-serif",
    "display": "..."
  },
  "logos": {
    "roundel": "...",
    "wordmark": "..."
  }
}
```

**Output:** `public/branding/metro50.json`

```json
{
  "colors": {
    "primary": "...",
    "secondary": "...",
    "accent": "..."
  },
  "logos": {
    "metro50": "..."
  }
}
```

## Theme System

### CSS Custom Properties

**Current:** Already using CSS custom properties in `styles.css`.

**Enhance:**
```css
:root {
  /* Metro theme (default) */
  --bg: #F5F1E7;
  --panel-bg: #FFFFFF;
  --panel-border: #8B7355;
  --text: #231F20;
  --text-dim: #8B7355;
  --rule: #8B7355;
  --on-time: #00b140;
  --delayed: #ed8b00;
  --arriving: #c8102e;
  --error: #7f1d1d;
  --font-main: 'Helvetica Neue', Helvetica, Arial, sans-serif;
  --font-mono: 'Helvetica Neue', Helvetica, Arial, sans-serif;
  --font-display: 'Helvetica Neue', Helvetica, Arial, sans-serif;
}

[data-theme="metro"] {
  /* Same as :root */
}

[data-theme="flipboard"] {
  /* Metro 50 theme */
  --bg: #...;
  /* ... */
}
```

### Theme Files

**New Files:**
- `public/themes/metro.css` - Metro theme
- `public/themes/flipboard.css` - Flipboard theme/metro 50 inspired retro

**Modified Files:**
- `public/index.html` - load theme CSS dynamically
- `public/app.js` - theme switching logic
- `public/styles.css` - base styles (theme-agnostic)

**Base styles (`styles.css`):**
- Layout (grid, flexbox)
- Spacing
- Typography scale
- Component structure

**Theme styles (`metro.css`, etc.):**
- Colors
- Fonts
- Borders
- Shadows
- Icons

## Theme 1: Metro (Official Metro)

**Aesthetic:**
- Cream background (#F5F1E7)
- Brown text and borders (#8B7355)
- White panels
- Helvetica typography
- Clean, professional
- Official Metro logo

**Layout:**
- Same as current (two-column)
- Metro logo in header
- Line badges with official colors

**Special Elements:**
- Metro roundel SVG (already have)
- Line color badges (RD, OR, SV, BL, YL, GR)
- Clean, minimal design

## Theme 2: Flipboard (Metro 50)

**Aesthetic:**
- Metro 50 anniversary branding
- Center-aligned layout
- Station clock prominent
- Retro-modern design
- Accent colors from 1970s Metro era: avocado green and harvest gold — use for accents in the final theme and other applications/UI dashboard

**Layout:**
```
+------------------------------------------+
|                                          |
|           [METRO 50 LOGO]                |
|                                          |
|         COLUMBIA HEIGHTS                 |
|           12:34:56 PM                    |
|                                          |
+------------------------------------------+
|                                          |
|  TRAINS              BUSES               |
|  G  Branch Ave  5   D50  14th St   3    |
|  Y  Huntington  8   D6X  16th St   7    |
|  R  Metro Ctr   12  D50  14th St   15   |
|                                          |
+------------------------------------------+
|  [ALERT BANNER]                          |
+------------------------------------------+
```

**Special Elements:**
- Metro 50 logo (extracted)
- Large station clock (center-aligned)
- Station name (large, centered)
- Split-screen arrivals (trains left, buses right)
- Retro typography (1970s-inspired)

**Clock Implementation:**
```javascript
function renderFlipboardClock() {
  const now = new Date();
  const time = now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
  
  const clockEl = document.getElementById('flipboard-clock');
  clockEl.textContent = time;
}

setInterval(renderFlipboardClock, 1000);
```

## Theme Selector

### Schema Additions

```sql
-- Add to preferences table
ALTER TABLE preferences ADD COLUMN theme TEXT DEFAULT 'metro';
ALTER TABLE preferences ADD COLUMN auto_theme BOOLEAN DEFAULT 0;
ALTER TABLE preferences ADD COLUMN auto_theme_schedule TEXT;  -- JSON: { "day": "metro", "night": "flipboard" }
```

### API Endpoints

**GET /api/theme-preferences**
- Returns: `{ theme, autoTheme, autoThemeSchedule }`

**POST /api/theme-preferences**
- Body: `{ theme, autoTheme, autoThemeSchedule }`
- Returns: `{ success: true }`

### Frontend Implementation

**Settings Page:**
- Theme selector: dropdown (Metro, Flipboard)
- Auto-switch toggle: checkbox
- Schedule editor: day/night theme picker
- Preview: small iframe showing theme

**Simplified for private network:**
- Skip manual override preference - just use time-based auto-switch
- Or: keep it simple, just auto-switch based on time of day

**Logic:**
```javascript
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
}

function checkAutoTheme() {
  const hour = new Date().getHours();
  const isDaytime = hour >= 6 && hour < 18;
  
  // Simple: day = Metro, night = Flipboard
  // Or load from preferences if you want customization
  const theme = isDaytime ? 'metro' : 'flipboard';
  applyTheme(theme);
}

// Check every minute
setInterval(checkAutoTheme, 60000);
```

## Implementation Plan

### Week 1: Branding Extraction
- Use Playwright to extract Metro branding
- Use Playwright to extract Metro 50 branding
- Create branding JSON files
- Document brand guidelines

### Week 2: Metro Theme
- Refactor current styles to theme system
- Apply Metro branding to Metro theme
- Test on multiple screen sizes
- Verify accessibility (contrast ratios)

### Week 3: Flipboard Theme
- Implement center-aligned layout
- Add Metro 50 branding
- Build station clock component
- Test flipboard-specific features

### Week 4: Theme System
- Build theme selector UI
- Implement auto-switch logic
- Add theme preferences to database
- Test theme persistence

## Testing

### Visual Regression Tests

**Tool:** Playwright screenshot comparison

**Process:**
1. Take screenshots of each theme in various states
2. Store as baseline images
3. On each change, compare against baseline
4. Flag differences for review

**Script:** `test/visual/themes.spec.js`

```javascript
test('Metro theme renders correctly', async ({ page }) => {
  await page.goto('http://localhost:3000?theme=metro');
  await expect(page).toHaveScreenshot('metro-theme.png');
});
```

### Manual Testing
- Verify each theme on multiple screen sizes
- Check color contrast (WCAG AA minimum)
- Test theme switching (no flicker)
- Verify auto-switch timing
- Test on actual kiosk hardware

## Accessibility

**Requirements:**
- WCAG AA contrast ratios (4.5:1 for text)
- Keyboard navigation
- Screen reader support
- Reduced motion support

**Testing:**
- Use axe-core for automated audits
- Manual keyboard navigation test
- Screen reader test (VoiceOver, NVDA)

## Acceptance Criteria

- [ ] Playwright script extracts Metro branding
- [ ] Playwright script extracts Metro 50 branding
- [ ] Branding data stored in `public/branding/`
- [ ] Theme system implemented (CSS custom properties)
- [ ] Metro theme complete (official Metro branding)
- [ ] Flipboard theme complete (Metro 50 branding, center-aligned)
- [ ] Theme selector UI in settings
- [ ] Theme preference persists in database
- [ ] Auto-switch based on time of day
- [ ] Visual regression tests for each theme
- [ ] WCAG AA contrast ratios met
- [ ] Keyboard navigation works
- [ ] Theme switching has no flicker
- [ ] All existing tests still pass
- [ ] No breaking changes to functionality

## Out of Scope

- User-uploaded themes
- Theme marketplace
- Advanced animations
- 3D effects
- Custom font uploads (use system fonts or Google Fonts)

## Technical Debt

- Document brand guidelines for future reference
- Create theme template for easy addition of new themes
- Automate branding extraction (run monthly to catch updates)
