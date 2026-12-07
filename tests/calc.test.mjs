import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULTS, LOCAL_FROM, OFFICES, TOWNS, applyPreset, compute, emailBody,
  extraDaysFor, fromShareHash, rand, toShareHash,
} from '../site/assets/js/calc.js';

test('defaults match the worksheet that was live before the redesign (R72 600 a month)', () => {
  const r = compute(DEFAULTS);
  assert.equal(r.lines.travel, 11000);
  assert.equal(r.lines.stay, 5600);
  assert.equal(r.lines.pmTime, 26000);
  assert.equal(r.lines.office, 0);
  assert.equal(r.lines.leakage, 30000);
  assert.equal(r.monthly, 72600);
  assert.equal(r.saving, 72600 - LOCAL_FROM);
  assert.equal(r.overContract, 72600 * 12);
});

test('office overhead amortises set-up over 12 months only when switched on', () => {
  const on = compute({ ...DEFAULTS, officeOn: true });
  assert.equal(on.lines.office, 18000 + 60000 / 12);
  assert.equal(compute({ ...DEFAULTS, officeOn: false }).lines.office, 0);
});

test('bad or empty inputs never produce NaN or negative costs', () => {
  const r = compute({ trips: 'x', flight: -500, nights: '', nightRate: null, pmDays: undefined, leakPct: 400, months: 0 });
  for (const v of Object.values(r.lines)) assert.ok(Number.isFinite(v) && v >= 0);
  assert.equal(r.inputs.leakPct, 100);
  assert.equal(r.inputs.months, 1);
  assert.ok(Number.isFinite(r.savingPct));
});

test('a lean worksheet reports a negative saving instead of a fake one', () => {
  const r = compute({ ...DEFAULTS, trips: 0, contractVal: 0 });
  assert.equal(r.monthly, 0);
  assert.ok(r.saving < 0);
  assert.equal(r.savingPct, 0);
});

test('picking head office and town fills in travel figures and keeps the rest', () => {
  const start = { ...DEFAULTS, trips: 4, pmRate: 8000 };
  const r = applyPreset(start, 'cpt', 'plett');
  assert.equal(r.flight, OFFICES.cpt.flight);
  assert.equal(r.nights, OFFICES.cpt.nights);
  assert.equal(r.pmDays, OFFICES.cpt.pmDays + extraDaysFor('plett'));
  assert.equal(r.trips, 4);
  assert.equal(r.pmRate, 8000);
});

test('far towns add drive days, George adds none', () => {
  assert.equal(extraDaysFor('george'), 0);
  assert.equal(extraDaysFor('ladismith'), 0.5);
  assert.ok(extraDaysFor('plett') >= extraDaysFor('knysna'));
  assert.equal(extraDaysFor('nowhere'), 0);
});

test('every town has map coordinates and a municipality', () => {
  for (const [key, t] of Object.entries(TOWNS)) {
    assert.ok(t.x > 0 && t.x < 1000 && t.y > 0 && t.y < 420, key);
    assert.match(t.muni, /Municipality$/, key);
  }
});

test('share link round-trips the numbers and holds nothing else', () => {
  const inputs = { ...applyPreset(DEFAULTS, 'dbn', 'knysna'), trips: 3, officeOn: true, months: 24 };
  const hash = toShareHash(inputs);
  assert.match(hash, /^#cost\?/);
  assert.doesNotMatch(hash, /@|name|phone|mail/i);
  assert.deepEqual(fromShareHash(hash), { ...DEFAULTS, ...inputs });
  assert.equal(toShareHash(DEFAULTS), '#cost');
});

test('share link ignores unknown places and junk', () => {
  const r = fromShareHash('#cost?o=london&s=paris&v=abc&f=4200');
  assert.equal(r.office, DEFAULTS.office);
  assert.equal(r.town, DEFAULTS.town);
  assert.equal(r.trips, DEFAULTS.trips);
  assert.equal(r.flight, 4200);
  assert.deepEqual(fromShareHash('#services'), DEFAULTS);
});

test('rand formats whole rands with non-breaking spaces', () => {
  assert.equal(rand(72600), 'R 72 600');
  assert.equal(rand(1234567.6), 'R 1 234 568');
  assert.equal(rand(-10000), '-R 10 000');
});

test('email summary has the totals and blank lines for the visitor to fill in', () => {
  const body = emailBody(DEFAULTS);
  assert.match(body, /TOTAL monthly cost of distance: R 72 600/);
  assert.match(body, /Head office: Johannesburg/);
  assert.match(body, /Name & role:$/m);
});
