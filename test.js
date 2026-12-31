'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createReport, compareGameVersions, formats } = require('./matrix');
const a = require('./examples/a.json'), b = require('./examples/b.json');
const now = '2026-12-01T10:00:00Z';

test('newest local build and launcher flags have separate meanings', () => {
  const r = createReport([b, a], now);
  assert.deepEqual(r.rows[0].cells.map(c => c.state), ['installed', 'behind']);
  assert.deepEqual(r.counts, { installed: 2, behind: 1, update: 1, missing: 1, unknown: 1, stale: 0 });
  assert.equal(r.rows[1].reference, null);
});
test('stale machine cannot raise the reference', () => {
  const r = createReport([a, b], now, 6);
  assert.equal(r.rows[0].reference, '399');
  assert.equal(r.counts.stale, 3);
});
test('omitted app is unknown', () => {
  const r = createReport([{ ...a, games: {} }, b], now);
  assert.equal(r.counts.unknown, 3);
});
test('numbers beyond JS safe integer range', () => {
  assert.equal(compareGameVersions('9007199254740993', '9007199254740992'), 1);
  assert.equal(compareGameVersions('a1', '1'), null);
});
test('reject duplicate stations even if case differs', () => {
  assert.throws(() => createReport([a, { ...a, station: 'DESK-A' }], now), /one snapshot/);
});
test('reject malformed snapshots', () => {
  for (const doc of [{ ...a, station: '<script>' }, { ...a, games: [] },
    { ...a, games: { 101: { status: 'installed', build: 20 } } }, { ...a, schema: 'unknown' },
    { ...a, unavailableLibraries: 1 }]) assert.throws(() => createReport([doc], now));
});
test('reject future and zone-less timestamps', () => {
  assert.throws(() => createReport([a], '2026-11-30T00:00:00Z'), /future/);
  assert.throws(() => createReport([a], '2026-12-01T10:00:00'));
});
test('unknown build never implies a confirmed match', () => {
  assert.equal(createReport([{ ...a, games: { 101: { status: 'installed' } } }], now).counts.unknown, 1);
});
test('all output formats are offline and omit untrusted auxiliary fields', () => {
  const r = createReport([{ ...a, notes: '<script>hidden</script>' }, b], now);
  assert.deepEqual(JSON.parse(formats.json(r)), r);
  assert.match(formats.text(r), /desk-b\tbehind/);
  assert.match(formats.html(r), /<table>/);
  assert.doesNotMatch(formats.html(r), /<script|https?:|hidden/);
});

test('CSV contains one row per cell and preserves build strings', () => {
  const csv = formats.csv(createReport([b, a], now));
  assert.equal(csv.codePointAt(0), 0xFEFF);
  const rows = csv.split('\r\n');
  assert.equal(rows.length, 7);
  assert.match(rows[2], /^"101","402","desk-b","behind","399",/);
  assert.match(rows[3], /^"202","","desk-a","missing","",/);
});

test('reject spreadsheet formula aliases before exporting', () => {
  for (const value of ['=X', '+X', '@X', '-1', '\t=1']) {
    assert.throws(() => createReport([{ ...a, station: value }], now));
  }
});

const { spawnSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
function runCli(args) {
  return spawnSync(process.execPath, ['report.js', '--at', now, ...args], { encoding: 'utf8', cwd: __dirname });
}

test('folder input matches explicit files', () => {
  const fromDir = runCli(['--folder', 'examples', '--format', 'csv']);
  assert.equal(fromDir.status, 0, fromDir.stderr);
  assert.equal(fromDir.stdout, runCli(['examples/a.json', 'examples/b.json', '--format', 'csv']).stdout);
  assert.match(fromDir.stdout, /\r\n$/);
});

test('empty folder fails and an existing report is preserved', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'test folder '));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const output = path.join(dir, 'report.html');
  assert.equal(runCli(['--folder', dir]).status, 2);
  fs.writeFileSync(output, 'keep');
  assert.equal(runCli(['--folder', 'examples', '--format', 'html', '--output', output]).status, 2);
  assert.equal(fs.readFileSync(output, 'utf8'), 'keep');
});

test('reject calendar rollover with any UTC offset', () => {
  for (const date of ['2026-02-30T12:30:25Z', '2025-02-29T21:00:00+05:00',
    '2026-04-31T12:00:00Z', '2026-10-12T24:00:00Z']) {
    assert.throws(() => createReport([{ ...a, observedAt: date }], now));
  }
  assert.doesNotThrow(() => createReport([a], '2028-02-29T00:00:00Z'));
});
test('task list groups actionable cells and omits healthy installs', () => {
  const result = runCli(['--folder', 'examples', '--format', 'tasks']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /desk-b\tcompare_build\t101\t399\t402/);
  assert.match(result.stdout, /desk-b\tcheck_update\t202/);
  assert.doesNotMatch(result.stdout, /desk-a\t\w+\t101/);
});
test('a stale snapshot generates one task for the station', () => {
  const tasks = formats.tasks(createReport([a], now, 3));
  assert.equal(tasks.split('\n').length, 2);
  assert.match(tasks, /desk-a\trescan/);
});
test('empty scans still flag inaccessible libraries', () => {
  const tasks = formats.tasks(createReport([{...a, games:{}, unavailableLibraries:2}], now));
  assert.match(tasks, /desk-a\tcheck_libraries/);
});
test('generated fleets of 45, 100 and 500 stations preserve all counts', () => {
  const seed = Number(process.env.VEGA_SEED || 42);
  let state = seed >>> 0;
  const next = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0);
  for (const size of [45, 100, 500]) {
    const docs = Array.from({length:size}, (_,i) => ({...a, station:'pc-' + i,
      games: Object.fromEntries(Array.from({length:40}, (_,j) =>
        [String(j+1), { status:'installed', build:String(1000 + next() % 100) }]))}));
    const output = createReport(docs, now);
    assert.equal(output.counts.installed + output.counts.behind, size*40, 'seed='+seed);
    for (const row of output.rows) {
      const latest = Math.max(...docs.map(d => Number(d.games[row.app].build)));
      assert.equal(row.reference, String(latest), 'seed='+seed);
    }
    assert.equal(formats.tasks(output).split('\n').length, 1 + output.counts.behind, 'seed='+seed);
  }
});
