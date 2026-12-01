# Simplify rail column to undifferentiated list

## What shipped

Refined the two chosen UI mockups so rail arrivals appear as a single undifferentiated list in the left column, sorted by arrival time, with buses in the right column and alerts in the bottom banner.

- `public/mockups/01-pids.html` — PIDS-style dashboard with single train list.
- `public/mockups/02-poster.html` — bold poster-style layout with single train list.
- `public/mockups/index.html` — landing page now links only to the two chosen mockups.
- Deleted `public/mockups/03-flipboard.html`.

## Deviations from the original spec

The original acceptance criteria referenced `04-dashboard.html` and `05-platform-poster.html`. The actual files in the repo are `01-pids.html` and `02-poster.html`; their contents match the intent of the criteria (single left rail column, buses right, alerts bottom).

## Follow-ups

None. The production dashboard (`public/index.html`, `public/app.js`, `public/styles.css`) was out of scope for this feature.
