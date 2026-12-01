require('dotenv').config();

const express = require('express');
const StreamZip = require('node-stream-zip');
const fs = require('fs');
const path = require('path');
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
const routeColors = {};

async function fetchMetroData(path) {
	const res = await fetch(`https://api.wmata.com${path}`,{
		headers: {
			'api_key': KEY
		}
	});
	if (!res.ok) throw new Error(`WMATA ${res.status}`);
	return res.json();
}

async function updateRail() {
	try {
		const codes = config.station.codes.join(',');
		const data = await fetchMetroData(`/StationPrediction.svc/json/GetPrediction/${codes}`);
		cache.rail = { data: data.Trains,updated: Date.now(),error: null };
	} catch (e) {
		cache.rail.error = e.message;
		console.error('rail:',e.message);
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
			delay = 250;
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

//	TODO: Weather is not implemented from a UI standpoint yet.
async function updateRailAlerts() {
	try {
		const data = await fetchMetroData(`/Incidents.svc/json/incidents`);
		cache.railAlerts = { data: data.Incidents || [], updated: Date.now(), error: null };
	} catch (e) {
		cache.railAlerts.error = e.message;
		console.error('railAlerts:', e.message);
	}
}

async function updateBusAlerts() {
	try {
		const data = await fetchMetroData(`/Incidents.svc/json/busincidents`);
		cache.busAlerts = { data: data.BusIncidents || [], updated: Date.now(), error: null };
	} catch (e) {
		cache.busAlerts.error = e.message;
		console.error('busAlerts:', e.message);
	}
}

async function updateRouteColors() {
	const tmpDir = '/tmp/opencode';
	const zipPath = path.join(tmpDir, 'wmata-bus-gtfs.zip');
	let zip;
	try {
		fs.mkdirSync(tmpDir, { recursive: true });
		const res = await fetch('https://api.wmata.com/gtfs/bus-gtfs-static.zip', {
			headers: { 'api_key': KEY }
		});
		if (!res.ok) throw new Error(`GTFS ${res.status}`);
		fs.writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()));

		zip = new StreamZip.async({ file: zipPath });
		const routesTxt = await zip.entryData('routes.txt');
		const colors = parseRouteColors(routesTxt);
		for (const key of Object.keys(routeColors)) delete routeColors[key];
		Object.assign(routeColors, colors);
		console.log('route colors loaded:', Object.keys(routeColors).length);
	} catch (e) {
		console.error('route colors:', e.message);
	} finally {
		if (zip) await zip.close().catch(() => {});
		try { fs.unlinkSync(zipPath); } catch {}
	}
}

// Initialize cache structure
cache.rail = { data: [], updated: Date.now(), error: null };
cache.bus = { data: [], updated: Date.now(), error: null };
cache.railAlerts = { data: [], updated: Date.now(), error: null };
cache.busAlerts = { data: [], updated: Date.now(), error: null };

// Poll API endpoints on a schedule.
updateRail(); setInterval(updateRail,20_000);
updateRailAlerts(); setInterval(updateRailAlerts,60_000);
updateBusAlerts(); setInterval(updateBusAlerts,60_000);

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