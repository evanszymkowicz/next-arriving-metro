# next-arriving-metro

## Project Overview

A small app that shows the next arriving WMATA rail and bus predictions for a configured
station/stop. The backend fetches live data from the WMATA developer API and exposes a
single endpoint; the frontend polls it and renders arrivals, alerts, and weather.

## Architecture

1. **Backend**: Node.js + Express. Reads `.env` for the WMATA API key. Polls WMATA
   endpoints on a schedule and caches the latest response in memory.
2. **Frontend**: Static HTML/CSS/JS in `public/`. Polls `/api/arrivals` and renders the
   result.

## WMATA API

- Rail predictions: `https://api.wmata.com/StationPrediction.svc/json/GetPrediction/{codes}`
- Bus predictions: `https://api.wmata.com/NextBusService.svc/json/jPredictions?StopID={stopId}`
- Alerts and weather endpoints are planned but not implemented yet.

## Current State

The repo contains an early Express server (`server.js`) and a starter frontend
(`public/index.html`, `public/app.js`, `public/styles.css`). The backend core is
implemented:

- Rail predictions are fetched and cached for the configured station.
- Bus stops are discovered via WMATA `jStops` using the configured `bus.radius`, then
  filtered to the desired routes; predictions are polled for each discovered stop.
- Rail and bus alerts are fetched and filtered by configured lines/routes.
- Bus route colors are loaded from WMATA GTFS `routes.txt` and attached to predictions.
- `public/app.js` polls `/api/arrivals` and renders the dashboard with theme support.
- `npm test` runs Node's built-in test runner against `test/*.test.js`.
- Weather is not implemented.

## Tech Stack

- Node.js
- Express
- Vanilla HTML/CSS/JS frontend

## Risks & Watch Items

- WMATA API rate limits and key hygiene.
- The API key must stay in `.env` and never be committed.
- No tests or linting are set up yet.
