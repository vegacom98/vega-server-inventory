'use strict';

const STATES = ['installed', 'behind', 'update', 'missing', 'unknown', 'stale'];
const BUILD = /^[0-9]{1,20}$/;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function time(value) {
  const ms = Date.parse(value);
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(ms)) {
    throw Error('Expected a timestamp with an explicit time zone');
  }
  // Date.parse can silently turn February 30 into a day in March.
  const [year, month, day, hour] = value.slice(0, 13).split(/[-T]/).map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month] || hour > 23) {
    throw Error('Invalid calendar day or hour');
  }
  return ms;
}

// Only compare numeric Steam builds for one AppID on the public channel.
// The original comparison also supported version strings. Never coerce 64-bit IDs to floats.
function compareGameVersions(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || !BUILD.test(left) || !BUILD.test(right)) return null;
  const a = BigInt(left), b = BigInt(right);
  return a === b ? 0 : a < b ? -1 : 1;
}

function checkSnapshot(doc, now, maxAge) {
  if (!isRecord(doc) || doc.schema !== 'vega.inventory/1' || !isRecord(doc.games) ||
      typeof doc.station !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,39}$/.test(doc.station)) {
    throw Error('Invalid vega.inventory/1 snapshot or station alias');
  }
  const timestamp = time(doc.observedAt);
  if (timestamp > now + 60_000) throw Error('Snapshot is in the future. Check the station clock');
  if (!Number.isSafeInteger(doc.unavailableLibraries) || doc.unavailableLibraries < 0) {
    throw Error('Expected a non-negative unavailableLibraries count');
  }
  for (const [id, game] of Object.entries(doc.games)) {
    if (!/^[1-9]\d{0,9}$/.test(id) || !isRecord(game) ||
        !['installed', 'update', 'missing', 'unknown'].includes(game.status) ||
        (game.build != null && (typeof game.build !== 'string' || !BUILD.test(game.build)))) {
      throw Error('Invalid app ID, build or game state');
    }
    if (game.status === 'missing' && doc.unavailableLibraries) throw Error('Missing cannot be confirmed with inaccessible libraries');
  }
  return { ...doc, stale: now - timestamp > maxAge * 60_000 };
}

function createReport(snapshots, at = new Date().toISOString(), maxAge = 60) {
  const now = time(at);
  if (!Array.isArray(snapshots) || !snapshots.length || !Number.isSafeInteger(maxAge) || maxAge < 1 || maxAge > 525600) {
    throw Error('Supply snapshots and a maximum age of 1–525600 minutes');
  }
  const docs = snapshots.map(doc => checkSnapshot(doc, now, maxAge))
    .sort((a, b) => a.station.localeCompare(b.station, 'en', { numeric: true }));
  if (new Set(docs.map(x => x.station.toLowerCase())).size !== docs.length) throw Error('Use one snapshot per station');
  const appIds = [...new Set(docs.flatMap(d => Object.keys(d.games)))].sort((a, b) => Number(a) - Number(b));
  if (appIds.length * docs.length > 200000) throw Error('Report exceeds 200000 cells');
  const counts = Object.fromEntries(STATES.map(state => [state, 0]));
  const rows = appIds.map(app => {
    let reference = null;
    for (const d of docs) {
      const row = d.games[app];
      if (d.stale || row?.status !== 'installed' || !row.build) continue;
      if (reference === null || compareGameVersions(row.build, reference) > 0) reference = row.build;
    }
    const cells = docs.map(d => {
      const row = d.games[app];
      let state = row?.status ?? 'unknown';
      if (d.stale) state = 'stale';
      else if (state === 'installed') {
        const cmp = compareGameVersions(row.build, reference);
        state = cmp === null ? 'unknown' : cmp < 0 ? 'behind' : 'installed';
      }
      counts[state]++;
      return { station: d.station, state, build: row?.build ?? null };
    });
    return { app, reference, cells };
  });
  return {
    at, maxAgeMinutes: maxAge, counts, rows,
    stations: docs.map(d => ({ id: d.station, observedAt: d.observedAt, stale: d.stale,
      unavailableLibraries: d.unavailableLibraries })),
  };
}

// Keep each station in a single group. A stale snapshot needs one rescan,
// regardless of how many applications appeared in that snapshot.
function formatTasks(report) {
  const lines = ['Station\tAction\tAppID\tBuild\tReference'];
  const actions = { update: 'check_update', behind: 'compare_build',
    missing: 'check_installation', unknown: 'verify' };
  const emit = (...fields) => lines.push(fields.join('\t'));
  report.stations.forEach((s, i) => {
    if (s.stale) {
      emit(s.id, 'rescan', '-', '-', '-');
      return;
    }
    if (s.unavailableLibraries) emit(s.id, 'check_libraries', '-', '-', '-');
    for (const row of report.rows) {
      const cell = row.cells[i];
      const task = actions[cell.state];
      if (task) emit(s.id, task, row.app, cell.build ?? '-', row.reference ?? '-');
    }
  });
  return lines.join('\n');
}

function formatText(report) {
  const lines = ['AppID\tReference\tStation\tState\tBuild'];
  for (const row of report.rows) {
    for (const cell of row.cells) lines.push([row.app, row.reference || '-', cell.station, cell.state, cell.build || '-'].join('\t'));
  }
  for (const s of report.stations) {
    if (s.unavailableLibraries) lines.push('# ' + s.id + ' inaccessible libraries: ' + s.unavailableLibraries);
  }
  return lines.join('\n');
}

function html(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function formatCsv(report) {
  const data = [['AppID', 'Reference', 'Station', 'State', 'Build', 'ObservedAt', 'UnavailableLibraries']];
  const stations = new Map(report.stations.map(s => [s.id, s]));
  for (const row of report.rows) {
    for (const cell of row.cells) {
      const source = stations.get(cell.station);
      data.push([row.app, row.reference, cell.station, cell.state, cell.build, source.observedAt, source.unavailableLibraries]);
    }
  }
  // Only validated identifiers, counts, states and timestamps reach the export.
  return '\uFEFF' + data.map(row => row.map(value =>
    '"' + String(value ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
}

function formatHtml(report) {
  const headings = report.stations.map(s => '<th scope="col">' + html(s.id) +
    (s.unavailableLibraries ? '<small>incomplete</small>' : '') + '</th>').join('');
  const summary = Object.entries(report.counts).map(([state, n]) =>
    '<span class="' + state + '">' + html(state) + ' <b>' + n + '</b></span>').join('');
  const rows = report.rows.map(row => {
    const cells = row.cells.map(c => '<td><span class="' + c.state + '">' + c.state +
      '</span><small>' + html(c.build || '—') + '</small></td>').join('');
    return '<tr><th scope="row">' + html(row.app) + '</th><td>' + html(row.reference || '—') + '</td>' + cells + '</tr>';
  }).join('\n');
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Vega • Game inventory</title><style>' +
    'body{font:16px/1.5 system-ui;background:#f4f6fb;color:#192338;margin:5vw auto;width:90vw;max-width:1220px}' +
    'h1{font-size:clamp(1.7rem,4vw,2.7rem);margin:.3em 0;letter-spacing:-.04em}p,small{color:#4d5971}' +
    'header{font-weight:750;color:#5843a5;letter-spacing:.1em}div{overflow:auto;border-radius:12px;background:white;margin:20px 0}' +
    'table{border-collapse:separate;border-spacing:0;font-variant-numeric:tabular-nums;width:100%}td,th{padding:1em;text-align:left;border-bottom:1px solid #e6e9f1}' +
    'div{max-height:70vh}th:first-child{position:sticky;left:0;background:#f8f9fd}thead th{position:sticky;top:0;background:#242d45;z-index:1}' +
    'thead th:first-child{background:#242d45;z-index:2}tbody tr:hover td{background:#f8f9fd}' +
    'thead{background:#242d45;color:white}thead small{color:#ffda8b}small{display:block;margin:.2rem .4rem}span{font-size:.88rem;' +
    'background:#eceffa;color:#34405b;border-radius:6px;display:inline-block;margin:.15em;padding:.2em .6em}' +
    '.installed{color:#0a5941;background:#d6f4e5}.update,.behind{color:#893a07;background:#ffecd5}' +
    '.missing{color:#942238;background:#ffe4eb}.stale{color:#564497;background:#eee7ff}</style>' +
    '<header>VEGA / INVENTORY</header><h1>Game builds by station</h1><p>' + html(report.at) +
    ' · Freshness window ' + report.maxAgeMinutes + ' min</p><section>' + summary + '</section>' +
    '<div><table><thead><tr><th scope="col">AppID</th><th scope="col">Reference</th>' + headings +
    '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<p>Reference = highest fresh installed build observed here. Behind is a local difference. Update comes from a launcher flag. ' +
    'Unknown includes apps omitted from a snapshot. Incomplete stations have inaccessible libraries.</p></html>';
}

module.exports = { createReport, compareGameVersions, formats: {
  tasks: formatTasks, text: formatText, html: formatHtml, csv: formatCsv, json: report => JSON.stringify(report, null, 2),
} };
