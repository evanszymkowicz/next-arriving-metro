const POLL_MS = 30_000;
const THEME_KEY = 'next-arriving-metro:theme';

let pollTimer = null;
let toastTimer = null;

// Guarded so Node can import this file for tests (no DOM there).
const els = typeof document === 'undefined' ? {} : {
  html: document.documentElement,
  station: document.getElementById('station-name'),
  clock: document.getElementById('clock'),
  railList: document.getElementById('rail-list'),
  railEmpty: document.getElementById('rail-empty'),
  busList: document.getElementById('bus-list'),
  busEmpty: document.getElementById('bus-empty'),
  statusText: document.getElementById('status-text'),
  statusDot: document.getElementById('status-dot'),
  alertStrip: document.getElementById('alert-strip'),
  themeToggle: document.getElementById('theme-toggle'),
  errorToast: document.getElementById('error-toast')
};

function getStored(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function setStored(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors (e.g. private mode).
  }
}

function setTheme(theme) {
  els.html.setAttribute('data-mode', theme);
  setStored(THEME_KEY, theme);
}

function initTheme() {
  const saved = getStored(THEME_KEY, '');
  if (saved === 'dark' || saved === 'light') {
    setTheme(saved);
    return;
  }
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  setTheme(prefersDark ? 'dark' : 'light');
}

function sortKey(min) {
  if (min === 'ARR' || min === 'BRD') return 0;
  if (min === 'DLY' || min === '---') return Infinity;
  const n = Number(min);
  return Number.isFinite(n) ? n : Infinity;
}

function formatMin(min) {
  if (min === 'ARR') return { value: 'ARR', label: 'Arriving' };
  if (min === 'BRD') return { value: 'BRD', label: 'Boarding' };
  if (min === 'DLY') return { value: 'DLY', label: 'Delayed' };
  if (min === '---') return { value: '--', label: 'No data' };
  const n = Number(min);
  return Number.isFinite(n) ? { value: String(n), label: 'min' } : { value: '--', label: 'No data' };
}

function lineClass(line) {
  const normalized = String(line ?? '').toUpperCase();
  if (['RD', 'OR', 'SV', 'BL', 'YL', 'GR'].includes(normalized)) {
    return `line--${normalized}`;
  }
  return '';
}

function lineInitial(line) {
  const normalized = String(line ?? '').toUpperCase();
  if (normalized === 'RD') return 'R';
  if (normalized === 'OR') return 'O';
  if (normalized === 'SV') return 'S';
  if (normalized === 'BL') return 'B';
  if (normalized === 'YL') return 'Y';
  if (normalized === 'GR') return 'G';
  return normalized[0] ?? '?';
}

function normalizeRail(rail) {
  const trains = rail?.data ?? [];
  const sorted = [...trains].sort((a, b) => sortKey(a?.Min) - sortKey(b?.Min));
  return {
    trains: sorted,
    error: rail?.error ?? null,
    stationName: sorted[0]?.LocationName ?? trains[0]?.LocationName ?? null
  };
}

function normalizeBus(bus) {
  const groups = bus?.data ?? [];
  const predictions = [];
  for (const group of groups) {
    const route = group?.route ?? '';
    const direction = group?.direction ?? '';
    if (group?.error) {
      predictions.push({ route, direction, minutes: Infinity, destination: direction, error: group.error });
      continue;
    }
    for (const p of group?.predictions ?? []) {
      predictions.push({
        route,
        direction,
        minutes: Number.isFinite(Number(p?.Minutes)) ? Number(p?.Minutes) : Infinity,
        destination: p?.DirectionText ?? direction,
        routeColor: p?.RouteColor,
        routeTextColor: p?.RouteTextColor
      });
    }
  }
  predictions.sort((a, b) => a.minutes - b.minutes);
  return { predictions, firstError: groups.find(g => g?.error)?.error ?? null };
}

function normalizeAlerts(alerts) {
  const rail = alerts?.rail ?? [];
  const bus = alerts?.bus ?? [];
  const all = [...rail, ...bus];
  // shortcut: shows first alert only; add a carousel or list when there are many.
  return {
    hasAlerts: all.length > 0,
    text: all[0]?.Description ?? null
  };
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function buildRailRows(trains) {
  const rows = [];
  for (const t of trains.slice(0, 8)) {
    const { value, label } = formatMin(t?.Min);
    const li = el('li', 'arrival-row');
    const badge = el('div', `line-badge ${lineClass(t?.Line)}`, lineInitial(t?.Line));
    const destInfo = el('div', 'dest-info');
    destInfo.appendChild(el('div', 'dest-name', t?.DestinationName ?? t?.Destination ?? 'Unknown'));
    destInfo.appendChild(el('div', 'dest-via', t?.LocationName ?? ''));
    const arrTime = el('div', 'arr-time');
    const minClass = value === 'ARR' || value === 'BRD' ? 'arr-min arriving' : 'arr-min';
    arrTime.appendChild(el('div', minClass, value));
    arrTime.appendChild(el('div', 'arr-unit', label));
    li.appendChild(badge);
    li.appendChild(destInfo);
    li.appendChild(arrTime);
    rows.push(li);
  }
  return rows;
}

function buildBusRows(predictions) {
  const rows = [];
  for (const p of predictions.slice(0, 8)) {
    const { value, label } = p.error ? { value: 'ERR', label: 'Feed error' } : formatMin(String(p.minutes));
    const li = el('li', 'arrival-row');
    const badge = el('div', 'line-badge line--bus', p.route);
    if (p.routeColor) {
      badge.style.backgroundColor = p.routeColor;
      badge.style.color = p.routeTextColor || '#fff';
    }
    const destInfo = el('div', 'dest-info');
    destInfo.appendChild(el('div', 'dest-name', p.destination));
    destInfo.appendChild(el('div', 'dest-via', p.direction));
    const arrTime = el('div', 'arr-time');
    const minClass = value === 'ARR' || value === 'BRD' ? 'arr-min arriving' : 'arr-min';
    arrTime.appendChild(el('div', minClass, value));
    arrTime.appendChild(el('div', 'arr-unit', label));
    li.appendChild(badge);
    li.appendChild(destInfo);
    li.appendChild(arrTime);
    rows.push(li);
  }
  return rows;
}

function updateStationName(name) {
  if (name && els.station) {
    els.station.textContent = name;
  }
}

function updateAlerts(alerts) {
  if (!els.statusText || !els.statusDot || !els.alertStrip) return;

  if (alerts.hasAlerts && alerts.text) {
    els.statusText.innerHTML = '<strong>Alert</strong>';
    els.statusDot.classList.add('alert');
    els.alertStrip.textContent = alerts.text;
    els.alertStrip.hidden = false;
  } else {
    els.statusText.innerHTML = '<strong>All lines normal</strong>';
    els.statusDot.classList.remove('alert');
    els.alertStrip.hidden = true;
    els.alertStrip.textContent = '';
  }
}

function render(data, busNormalized = null) {
  if (!data) return null;

  const rail = normalizeRail(data?.rail);
  const bus = busNormalized ?? normalizeBus(data?.bus);
  const alerts = normalizeAlerts(data?.alerts);

  updateStationName(rail.stationName);

  if (els.railList) {
    els.railList.replaceChildren(...buildRailRows(rail.trains));
  }
  if (els.railEmpty) {
    els.railEmpty.hidden = rail.trains.length > 0;
  }

  if (els.busList) {
    els.busList.replaceChildren(...buildBusRows(bus.predictions));
  }
  if (els.busEmpty) {
    els.busEmpty.hidden = bus.predictions.length > 0;
  }

  updateAlerts(alerts);

  return { rail, bus, alerts };
}

function updateDigitalClock() {
  if (!els.clock) return;
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  els.clock.textContent = `${h}:${m}:${s}`;
  els.clock.setAttribute('datetime', now.toISOString());
}

function showError(message) {
  if (!els.errorToast) return;
  els.errorToast.textContent = message;
  els.errorToast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    els.errorToast.hidden = true;
  }, 5000);
}

async function load() {
  try {
    const res = await fetch('/api/arrivals');
    if (!res.ok) throw new Error(`Server ${res.status}`);
    const data = await res.json();
    const busNormalized = normalizeBus(data?.bus);
    render(data, busNormalized);

    if (data?.rail?.error) showError(`Rail feed: ${data.rail.error}`);
    if (busNormalized.firstError) showError(`Bus feed: ${busNormalized.firstError}`);
  } catch (e) {
    showError(`Could not load arrivals: ${e.message}`);
  }
}

function startPolling() {
  stopPolling();
  load();
  pollTimer = window.setInterval(load, POLL_MS);
}

function stopPolling() {
  window.clearInterval(pollTimer);
  pollTimer = null;
}

function init() {
  initTheme();

  if (els.themeToggle) {
    els.themeToggle.addEventListener('click', () => {
      const current = els.html.getAttribute('data-mode') === 'dark' ? 'dark' : 'light';
      setTheme(current === 'dark' ? 'light' : 'dark');
    });
  }

  updateDigitalClock();
  window.setInterval(updateDigitalClock, 1000);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopPolling();
    } else {
      startPolling();
    }
  });

  startPolling();
}

if (typeof document !== 'undefined') init();

// Exported for Node tests; unused in the browser.
if (typeof module !== 'undefined') {
  module.exports = { sortKey, formatMin, lineClass, lineInitial, normalizeRail, normalizeBus, normalizeAlerts };
}
