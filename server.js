require('dotenv').config();

const express = require('express');
const os = require('os');
const fs = require('fs').promises;
const path = require('path');
const StreamZip = require('node-stream-zip');
const config = require('./config');
const { parseRouteColors } = require('./lib/route-colors');

const app = express();
const KEY = process.env.WMATA_KEY;
if (!KEY) {
	console.error('WMATA_KEY missing from .env');
	process.exit(1);
}

const cache = {};
let busStops = {};
let routeColors = {};

async function fetchMetroData(path) {
	const res = await fetch(`https://api.wmata.com${path}`,{
		headers: {
			'api_key': KEY
		}
	});
	if (!res.ok) throw new Error(`WMATA ${res.status}`);
	return res.json();
}

// Error tracking and retry logic
const errorCounts = {
	rail: 0,
	bus: 0,
	railAlerts: 0,
	busAlerts: 0
};

function handleError(type, error) {
	errorCounts[type]++;
	console.error(`${type}: ${error.message} (attempt ${errorCounts[type]})`);
	
	// After 3 consecutive failures, log warning
	if (errorCounts[type] === 3) {
		console.warn(`${type}: Multiple consecutive failures, check WMATA API status`);
	}
}

function handleSuccess(type) {
	if (errorCounts[type] > 0) {
		console.log(`${type}: Recovered after ${errorCounts[type]} failures`);
	}
	errorCounts[type] = 0;
}

async function updateRail() {
	try {
		const codes = config.station.codes.join(',');
		const data = await fetchMetroData(`/StationPrediction.svc/json/GetPrediction/${codes}`);
		cache.rail = { data: data.Trains,updated: Date.now(),error: null };
		handleSuccess('rail');
	} catch (e) {
		cache.rail.error = e.message;
		handleError('rail', e);
	}
}

async function discoverBusStops() {
	try {
		const radius = config.bus.radius || 500;
		const data = await fetchMetroData(
			`/Bus.svc/json/jStops?Lat=${config.location.lat}&Lon=${config.location.lon}&Radius=${radius}`
		);
		const desired = new Set(config.bus.routes);
		const discovered = {};
		for (const stop of data.Stops || []) {
			for (const route of stop.Routes || []) {
				if (!desired.has(route)) continue;
				discovered[route] = discovered[route] || [];
				if (!discovered[route].some(d => d.stopId === stop.StopID)) {
					const dx = stop.Lat - config.location.lat;
					const dy = stop.Lon - config.location.lon;
					discovered[route].push({
						label: stop.Name,
						stopId: stop.StopID,
						dist2: dx * dx + dy * dy
					});
				}
			}
		}

		//	TODO: consider keeping more than the two closest stops per route as the app is improved.
		for (const route of Object.keys(discovered)) {
			discovered[route].sort((a, b) => a.dist2 - b.dist2);
			discovered[route] = discovered[route].slice(0, 2);
		}
		busStops = discovered;
		console.log('bus stops discovered:', Object.entries(discovered)
			.map(([r, s]) => `${r}=${s.length}`).join(', '));
	} catch (e) {
		console.error('bus stop discovery:', e.message);
	}
}

async function updateBus() {
	const results = [];
	let delay = 0;
	for (const route of config.bus.routes) {
		const stops = busStops[route] || [];
		for (const dir of stops) {
			await new Promise(r => setTimeout(r, delay));
			delay = 100;
			try {
				const data = await fetchMetroData(
					`/NextBusService.svc/json/jPredictions?StopID=${dir.stopId}`
				);
				const colors = routeColors[route];
				results.push({
					route,
					direction: dir.label,
					predictions: (data.Predictions || [])
						.filter(p => p.RouteID === route)
						.map(p => ({
							...p,
							RouteColor: colors?.color,
							RouteTextColor: colors?.text
						}))
				});
			} catch (e) {
				results.push({
					route,
					direction: dir.label,
					error: e.message,
					predictions: []
				});
			}
		}
	}
	cache.bus = { data: results,updated: Date.now() };
}

async function updateAlerts(type) {
	try {
		const endpoint = type === 'rail' ? '/Incidents.svc/json/incidents' : '/Incidents.svc/json/busincidents';
		const data = await fetchMetroData(endpoint);
		cache[`${type}Alerts`] = { data: data[type === 'rail' ? 'Incidents' : 'BusIncidents'] || [], updated: Date.now(), error: null };
		handleSuccess(`${type}Alerts`);
	} catch (e) {
		cache[`${type}Alerts`].error = e.message;
		handleError(`${type}Alerts`, e);
	}
}

async function updateRouteColors() {
	const tmpDir = path.join(os.tmpdir(), 'metro-' + process.pid);
	const zipPath = path.join(tmpDir, 'wmata-bus-gtfs.zip');
	let zip;
	try {
		await fs.mkdir(tmpDir, { recursive: true });
		const res = await fetch('https://api.wmata.com/gtfs/bus-gtfs-static.zip', {
			headers: { 'api_key': KEY }
		});
		if (!res.ok) throw new Error(`GTFS ${res.status}`);
		await fs.writeFile(zipPath, Buffer.from(await res.arrayBuffer()));

		zip = new StreamZip.async({ file: zipPath });
		const routesTxt = await zip.entryData('routes.txt');
		const colors = parseRouteColors(routesTxt);
		routeColors = colors;
		handleSuccess('routeColors');
		console.log('route colors loaded:', Object.keys(routeColors).length);
	} catch (e) {
		handleError('routeColors', e);
	} finally {
		if (zip) await zip.close().catch(() => {});
		try { await fs.unlink(zipPath); } catch {}
	}
}

// Initialize cache structure
cache.rail = { data: [], updated: Date.now(), error: null };
cache.bus = { data: [], updated: Date.now(), error: null };
cache.railAlerts = { data: [], updated: Date.now(), error: null };
cache.busAlerts = { data: [], updated: Date.now(), error: null };

// Poll API endpoints on a schedule.
updateRail(); setInterval(updateRail,20_000);
updateAlerts('rail'); setInterval(() => updateAlerts('rail'),60_000);
updateAlerts('bus'); setInterval(() => updateAlerts('bus'),60_000);

(async () => {
	await Promise.all([updateRouteColors(), discoverBusStops()]);
	updateBus(); setInterval(updateBus,30_000);
	setInterval(discoverBusStops,60 * 60 * 1000);
	setInterval(updateRouteColors,24 * 60 * 60 * 1000);
})();

app.get('/api/arrivals',(req,res) => {
	res.json({
		rail: cache.rail,
		bus: cache.bus,
		alerts: {
			rail: (cache.railAlerts.data || [])
				.filter(i => config.station.lines.some(l =>
					(i.LinesAffected || '').includes(l))),
			bus: (cache.busAlerts.data || [])
				.filter(i => config.bus.routes.length === 0 ||
					config.bus.routes.some(r => (i.RoutesAffected || []).includes(r)))
		},
		serverTime: Date.now()
	});
});

app.use(express.static('public'));
app.listen(3000,() => console.log('http://localhost:3000'));