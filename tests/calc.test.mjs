import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULTS, OFFICES, TOWNS, applyPreset, compute, emailBody,
  fromShareHash, pct, rand, toShareHash,
} from '../site/assets/js/calc.js';

test('defaults: Johannesburg to George twice a month costs R16 600 in travel and stays', () => {
  const r = compute(DEFAULTS);
  assert.equal(r.lines.travel, 11000);
  assert.equal(r.lines.stay, 5600);
  assert.equal(r.lines.office, 0);
  assert.deepEqual(Object.keys(r.lines), ['travel', 'stay', 'office']);
  assert.equal(r.monthly, 16600);
  assert.equal(r.overContract, 16600 * 12);
});

test('no price, PM day rate or leakage figure is offered any more', async () => {
  const mod = await import('../site/assets/js/calc.js');
  assert.equal(mod.LOCAL_FROM, undefined);
  for (const k of ['pmDays', 'pmRate', 'contractVal', 'leakPct']) assert.ok(!(k in DEFAULTS), k);
  assert.doesNotMatch(emailBody(DEFAULTS), /10 000|saving|leakage|PM's lost/i);
});

test('office overhead amortises set-up over 12 months only when switched on', () => {
  const on = compute({ ...DEFAULTS, officeOn: true });
  assert.equal(on.lines.office, 18000 + 60000 / 12);
  assert.equal(compute({ ...DEFAULTS, officeOn: false }).lines.office, 0);
});

test('bad or empty inputs never produce NaN or negative costs', () => {
  const r = compute({ trips: 'x', flight: -500, nights: '', nightRate: null, months: 0 });
  for (const v of Object.values(r.lines)) assert.ok(Number.isFinite(v) && v >= 0);
  assert.equal(r.inputs.months, 1);
  assert.ok(Number.isFinite(r.monthly));
});

test('project budget: distance cost over the contract as a share of it', () => {
  const r = compute({ ...DEFAULTS, budget: 7500000 });
  assert.equal(r.overContract, 199200);
  assert.equal(r.budgetPct, 2.7); // 199 200 / 7 500 000 = 2.656%
  assert.equal(pct(r.budgetPct), '2,7%');
  assert.equal(compute(DEFAULTS).budgetPct, null);
  assert.equal(compute({ ...DEFAULTS, budget: -5 }).budgetPct, null);
});

test('budget goes in the email and the share link as a plain number', () => {
  const inputs = { ...DEFAULTS, budget: 7500000 };
  assert.match(emailBody(inputs), /Project budget: R.7.500.000\. Distance cost is 2,7% of it\./);
  assert.doesNotMatch(emailBody(DEFAULTS), /Project budget/);
  assert.equal(toShareHash(inputs), '#cost?b=7500000');
  assert.equal(fromShareHash('#cost?b=7500000').budget, 7500000);
});

test('no visits means no travel cost', () => {
  assert.equal(compute({ ...DEFAULTS, trips: 0 }).monthly, 0);
});

test('picking head office and town fills in travel figures and keeps the rest', () => {
  const start = { ...DEFAULTS, trips: 4, nightRate: 1800 };
  const r = applyPreset(start, 'cpt', 'plett');
  assert.equal(r.flight, OFFICES.cpt.flight);
  assert.equal(r.nights, OFFICES.cpt.nights);
  assert.equal(r.town, 'plett');
  assert.equal(r.trips, 4);
  assert.equal(r.nightRate, 1800);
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

test('old share links with removed figures still open', () => {
  const r = fromShareHash('#cost?v=3&d=2&p=6500&c=1500000&l=2');
  assert.equal(r.trips, 3);
  assert.ok(!('pmRate' in r) && !('leakPct' in r));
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
  assert.match(body, /TOTAL monthly cost of distance: R 16 600/);
  assert.match(body, /risk of having no one local/);
  assert.match(body, /Head office: Johannesburg/);
  assert.match(body, /Name & role:$/m);
});
