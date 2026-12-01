function parseCsvLine(line) {
	const result = [];
	let current = '';
	let inQuotes = false;
	for (const char of line) {
		if (char === '"') {
			inQuotes = !inQuotes;
		} else if (char === ',' && !inQuotes) {
			result.push(current);
			current = '';
		} else {
			current += char;
		}
	}
	result.push(current);
	return result.map(c => c.trim().replace(/^"|"$/g, ''));
}

function parseRouteColors(routesTxt) {
	const lines = routesTxt.toString('utf8').split(/\r?\n/).filter(Boolean);
	if (lines.length === 0) return {};

	const header = parseCsvLine(lines[0]);
	const idIdx = header.indexOf('route_id');
	const colorIdx = header.indexOf('route_color');
	const textIdx = header.indexOf('route_text_color');
	if (idIdx === -1 || colorIdx === -1) {
		throw new Error('GTFS routes.txt missing expected columns');
	}

	const colors = {};
	for (let i = 1; i < lines.length; i++) {
		const cols = parseCsvLine(lines[i]);
		const routeId = cols[idIdx];
		const color = cols[colorIdx];
		if (!routeId || !color) continue;
		colors[routeId] = {
			color: `#${color}`,
			text: textIdx === -1 ? '#ffffff' : `#${cols[textIdx] || 'ffffff'}`
		};
	}
	return colors;
}

module.exports = { parseCsvLine, parseRouteColors };
