// config.js
module.exports = {
	station: {
		// Transfer stations will use two (e.g. ['A01', 'C01']).
		codes: ['E04'],
		lines: ['GR', 'YL']
	},
	//	TODO: Radius and routes are hardcoded for now to Columbia Heights and four routes.
	bus: {
		radius: 500,
		routes: ['D50', 'D5X', 'D60', 'D6X']
	},
	location: { lat: 38.9285, lon: -77.0322 }
};
