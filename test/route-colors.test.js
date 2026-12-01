const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsvLine, parseRouteColors } = require('../lib/route-colors');

test('parseCsvLine splits on commas and respects quoted fields', () => {
	assert.deepEqual(parseCsvLine('a,b,c'), ['a', 'b', 'c']);
	assert.deepEqual(parseCsvLine('a,"b, c",d'), ['a', 'b, c', 'd']);
	assert.deepEqual(parseCsvLine('" a ","b,c"'), ['a', 'b,c']);
});

test('parseRouteColors builds a route color map from GTFS routes.txt', () => {
	const routesTxt = [
		'route_id,agency_id,route_short_name,route_long_name,route_desc,route_type,route_url,route_color,route_text_color',
		'D50,1,D50,14 St,,3,,005594,ffffff',
		'D5X,1,D5X,14 St Limited,,3,,d83a1f,ffffff',
		'D60,1,D60,16 St,,3,,005594,ffffff'
	].join('\n');
	const result = parseRouteColors(routesTxt);
	assert.equal(result.D50.color, '#005594');
	assert.equal(result.D50.text, '#ffffff');
	assert.equal(result.D5X.color, '#d83a1f');
	assert.equal(result.D60.color, '#005594');
});

test('parseRouteColors tolerates missing route_text_color', () => {
	const routesTxt = [
		'route_id,agency_id,route_short_name,route_long_name,route_desc,route_type,route_url,route_color',
		'D50,1,D50,14 St,,3,,005594'
	].join('\n');
	const result = parseRouteColors(routesTxt);
	assert.equal(result.D50.text, '#ffffff');
});

test('parseRouteColors throws on missing required columns', () => {
	assert.throws(() => parseRouteColors('agency_id,route_short_name\n1,D50'), /missing expected columns/);
});

test('parseRouteColors returns empty object for empty input', () => {
	assert.deepEqual(parseRouteColors(''), {});
	assert.deepEqual(parseRouteColors('\n\n'), {});
});
