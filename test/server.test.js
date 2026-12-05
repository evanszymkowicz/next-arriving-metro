const test = require('node:test');
const assert = require('node:assert');
const { parseRouteColors } = require('../lib/route-colors.js');

test('parseRouteColors - parses valid CSV with route colors', () => {
  const csvData = `route_id,route_short_name,route_long_name,route_type,route_color,route_text_color
R,Red,Red Line,1,FF0000,FFFFFF
G,Green,Green Line,1,00FF00,FFFFFF
B,Blue,Blue Line,1,0000FF,FFFFFF`;
  
  const result = parseRouteColors(csvData);
  assert.deepStrictEqual(result, {
    R: { color: '#FF0000', text: '#FFFFFF' },
    G: { color: '#00FF00', text: '#FFFFFF' },
    B: { color: '#0000FF', text: '#FFFFFF' }
  });
});

test('parseRouteColors - handles missing route_text_color', () => {
  const csvData = `route_id,route_short_name,route_long_name,route_type,route_color
R,Red,Red Line,1,FF0000`;
  
  const result = parseRouteColors(csvData);
  assert.deepStrictEqual(result, {
    R: { color: '#FF0000', text: '#ffffff' }
  });
});

test('parseRouteColors - skips rows with missing route_color', () => {
  const csvData = `route_id,route_short_name,route_long_name,route_type,route_color
R,Red,Red Line,1,FF0000
X,Invalid,Invalid Line,1,`;
  
  const result = parseRouteColors(csvData);
  assert.deepStrictEqual(result, {
    R: { color: '#FF0000', text: '#ffffff' }
  });
  assert.strictEqual(result.X, undefined);
});

test('parseRouteColors - throws on missing required columns', () => {
  const csvData = `route_id,route_short_name,route_long_name
R,Red,Red Line`;
  
  assert.throws(() => {
    parseRouteColors(csvData);
  }, /missing expected columns/i);
});

test('parseRouteColors - returns empty object for empty CSV', () => {
  const csvData = `route_id,route_short_name,route_long_name,route_type,route_color`;
  const result = parseRouteColors(csvData);
  assert.deepStrictEqual(result, {});
});

test('parseRouteColors - handles whitespace in CSV values', () => {
  const csvData = `route_id,route_short_name,route_long_name,route_type,route_color
  R  ,Red,Red Line,1,  FF0000  `;
  
  const result = parseRouteColors(csvData);
  assert.deepStrictEqual(result, {
    R: { color: '#FF0000', text: '#ffffff' }
  });
});
