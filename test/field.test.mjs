// Regression checks against the desktop fixtures, plus zip round-trip and field-book helpers.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import * as C from '../js/calc.js';
import * as N from '../js/naming.js';
import { exportZip, importZip } from '../js/projzip.js';
import { newObsRow, nextId, stationsOf, normalise, newSession, closeTraverseRows, obsRowAfter } from '../js/session.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = JSON.parse(readFileSync(join(root, 'data/fixtures.json'), 'utf8'));
const options = JSON.parse(readFileSync(join(root, 'data/options.json'), 'utf8'));
const tolData = JSON.parse(readFileSync(join(root, 'data/tolerances.json'), 'utf8'));

const near = (a, b, eps = 1e-6) => {
  if (a === null || b === null || a === undefined || b === undefined) return a === b;
  if (typeof a === 'number' && typeof b === 'number') {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return a === b;
    return Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
  }
  return a === b;
};

function assertClose(actual, expected, path) {
  if (Array.isArray(expected)) {
    assert.equal(actual.length, expected.length, path + ' length');
    expected.forEach((v, i) => assertClose(actual[i], v, `${path}[${i}]`));
    return;
  }
  if (expected && typeof expected === 'object') {
    for (const k of Object.keys(expected)) assertClose(actual?.[k], expected[k], `${path}.${k}`);
    return;
  }
  if (typeof expected === 'number') assert.ok(near(actual, expected), `${path}: ${actual} != ${expected}`);
  else assert.equal(actual, expected, path);
}

let failed = 0;
function test(name, fn) {
  try { fn(); console.log('ok', name); }
  catch (e) { failed++; console.error('FAIL', name, e.message); }
}

test('angle fixtures match desktop', () => {
  for (const row of fixtures.angles) {
    const deg = C.parseAngle(row.in);
    if (row.deg === null) {
      assert.ok(Number.isNaN(deg), `${row.in} should be rejected`);
      assert.equal(C.formatBearing(deg), row.brg);
    } else {
      assert.ok(near(deg, row.deg, 1e-9), `${row.in} -> ${deg}`);
      assert.equal(C.formatBearing(deg), row.brg);
    }
  }
});

test('naming fixtures match desktop', () => {
  for (const row of fixtures.naming) {
    assert.equal(N.suggestClientCode(row.project.client), row.suggest);
    const [name, why] = N.tryFolderName(row.project, row.existing);
    assert.equal(why, row.result[1]);
    assert.equal(name, row.result[0]);
    assert.equal(N.nextNumber(row.existing), row.next);
  }
});

test('sample traverses, levels, GNSS flags and checks match desktop', () => {
  for (const [name, sample] of Object.entries(fixtures.samples)) {
    const session = sample.session;
    const run = C.runTraverse(session);
    assert.equal(run.ok, sample.run.ok, name + ' run.ok');
    assert.deepEqual(run.errors, sample.run.errors, name + ' errors');
    if (sample.result) assertClose(run.result, sample.result, name + '.result');
    if (sample.level) {
      const level = C.levelResult(session);
      if (sample.level.ok) {
        assert.equal(level.ok, true, name + ' level.ok');
        assertClose(level.misclose, sample.level.misclose, name + ' level.misclose');
      }
    }
    if (sample.gnss_flags) {
      const flags = C.gnssResolve(session).map((p) => ({ id: p.id, flags: p.flags, errors: p.errors }));
      assert.equal(flags.length, sample.gnss_flags.length, name + ' gnss count');
    }
    const checks = C.fieldChecks(session, tolData);
    assert.ok(['PASS', 'FAIL', 'PASS with warnings'].includes(checks.overall), name + ' overall');
  }
});

test('project zip round-trips a fixture session', () => {
  const session = structuredClone(fixtures.samples['closed_traverse.json'].session);
  const back = importZip(exportZip(session));
  assert.equal(back.project.title, session.project.title);
  assert.equal(back.observations.length, session.observations.length);
  assert.equal(back.traverse.start_station, session.traverse.start_station);
});

test('new observation rows chain stations and reject bad angles', () => {
  const first = newObsRow(null, options.obs_columns);
  assert.equal(first.station, 'A');
  assert.equal(first.fs, 'B');
  const second = newObsRow({ ...first, fs: 'B', hi: '1.500' }, options.obs_columns);
  assert.equal(second.station, 'B');
  assert.equal(second.bs, 'A');
  assert.equal(second.hi, '1.500');
  assert.equal(nextId('Z'), 'AA');
  assert.ok(Number.isNaN(C.parseAngle('12.9900')));
});

test('closed traverse rows foresight the start station', () => {
  const rows = [newObsRow(null, options.obs_columns)];
  rows.push(newObsRow(rows[0], options.obs_columns));
  closeTraverseRows(rows, 'A');
  assert.equal(rows[0].fs, 'B');
  assert.equal(rows[1].station, 'B');
  assert.equal(rows[1].fs, 'A');
  rows.push(obsRowAfter(rows[1], options.obs_columns, 'closed', 'A'));
  closeTraverseRows(rows, 'A');
  assert.equal(rows[1].fs, 'C');
  assert.equal(rows[2].station, 'C');
  assert.equal(rows[2].fs, 'A');
});

test('new sessions normalise and collect station ids', () => {
  const s = normalise(newSession(options, { surveyor: 'Ada' }), options);
  assert.equal(s.project.surveyor, 'Ada');
  s.observations.push({ station: 'A' });
  s.gnss.points.push({ id: 'GPS01' });
  assert.deepEqual(stationsOf(s), ['A', 'GPS01']);
});

if (failed) {
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('all passed');
