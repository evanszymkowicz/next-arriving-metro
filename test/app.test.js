const test = require('node:test');
const assert = require('node:assert/strict');

const { sortKey, formatMin, lineClass, lineInitial, normalizeRail, normalizeBus, normalizeAlerts } = require('../public/app.js');

test('sortKey orders ARR/BRD first, then numbers, then no-data', () => {
  assert.equal(sortKey('ARR'), 0);
  assert.equal(sortKey('BRD'), 0);
  assert.equal(sortKey('4'), 4);
  assert.equal(sortKey('DLY'), Infinity);
  assert.equal(sortKey('---'), Infinity);
  assert.equal(sortKey('junk'), Infinity);
});

test('formatMin maps WMATA codes to display values', () => {
  assert.deepEqual(formatMin('ARR'), { value: 'ARR', label: 'Arriving' });
  assert.deepEqual(formatMin('BRD'), { value: 'BRD', label: 'Boarding' });
  assert.deepEqual(formatMin('DLY'), { value: 'DLY', label: 'Delayed' });
  assert.deepEqual(formatMin('---'), { value: '--', label: 'No data' });
  assert.deepEqual(formatMin('7'), { value: '7', label: 'min' });
  assert.deepEqual(formatMin('junk'), { value: '--', label: 'No data' });
});

test('lineClass/lineInitial handle known lines and the "No" line', () => {
  assert.equal(lineClass('RD'), 'line--RD');
  assert.equal(lineClass('sv'), 'line--SV');
  assert.equal(lineClass('No'), '');
  assert.equal(lineClass(null), '');
  assert.equal(lineInitial('RD'), 'R');
  assert.equal(lineInitial('SV'), 'S');
  assert.equal(lineInitial('No'), 'N');
  assert.equal(lineInitial(null), '?');
});

test('normalizeRail sorts trains by arrival and keeps the station name', () => {
  const rail = {
    data: [
      { Min: '5', LocationName: 'Metro Center', Line: 'RD' },
      { Min: 'ARR', LocationName: 'Metro Center', Line: 'BL' },
      { Min: '3', LocationName: 'Metro Center', Line: 'GR' }
    ],
    error: null
  };
  const result = normalizeRail(rail);
  assert.deepEqual(result.trains.map(t => t.Min), ['ARR', '3', '5']);
  assert.equal(result.stationName, 'Metro Center');
  assert.equal(result.error, null);
});

test('normalizeRail tolerates missing or empty data', () => {
  assert.deepEqual(normalizeRail(null), { trains: [], error: null, stationName: null });
  assert.deepEqual(normalizeRail({}).trains, []);
  assert.equal(normalizeRail({ data: [], error: 'WMATA 503' }).error, 'WMATA 503');
});

test('normalizeBus flattens groups, sorts by minutes, keeps error rows last', () => {
  const bus = {
    data: [
      {
        route: '30S',
        direction: 'South',
        predictions: [
          { Minutes: 6, DirectionText: 'Pentagon' },
          { Minutes: 2, DirectionText: 'Pentagon', RouteColor: '#005594', RouteTextColor: '#ffffff' }
        ]
      },
      { route: 'X2', direction: 'East', error: 'WMATA 500', predictions: [] },
      { route: 'D6', direction: 'North', predictions: [{ Minutes: 'soon' }] }
    ]
  };
  const result = normalizeBus(bus);
  assert.deepEqual(result.predictions.map(p => p.minutes), [2, 6, Infinity, Infinity]);
  assert.equal(result.firstError, 'WMATA 500');
  const errorRow = result.predictions.find(p => p.error);
  assert.equal(errorRow.route, 'X2');
  assert.equal(errorRow.destination, 'East');
  const colored = result.predictions.find(p => p.minutes === 2);
  assert.equal(colored.routeColor, '#005594');
  assert.equal(colored.routeTextColor, '#ffffff');
  assert.deepEqual(normalizeBus(null).predictions, []);
});

test('normalizeAlerts combines rail and bus and takes the first alert', () => {
  const result = normalizeAlerts({
    rail: [{ Description: 'Red line delay' }],
    bus: [{ Description: 'X2 detour' }]
  });
  assert.equal(result.hasAlerts, true);
  assert.equal(result.text, 'Red line delay');
  assert.deepEqual(normalizeAlerts(null), { hasAlerts: false, text: null });
});
