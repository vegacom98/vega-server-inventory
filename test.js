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
