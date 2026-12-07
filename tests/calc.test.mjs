import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULTS, OFFICES, RETAINER_FROM, SARS_PER_KM, TOWNS, applyPreset, compare, compute, emailBody,
  fromShareHash, hrs, pct, rand, roadLeg, toShareHash,
} from '../site/assets/js/calc.js';

test('defaults: Johannesburg to George twice a month', () => {
  const r = compute(DEFAULTS);
  assert.equal(r.lines.travel, 11000);
  assert.equal(r.lines.drive, 2 * 11 * 4.95 * 2); // 11 km each way, twice a month
  assert.equal(r.lines.stay, 5600);
  assert.equal(r.lines.office, 0);
  assert.deepEqual(Object.keys(r.lines), ['travel', 'drive', 'stay', 'office']);
  assert.equal(rand(r.monthly), rand(16818));
});

test('the site town sets the driving distance from George airport', () => {
  assert.equal(SARS_PER_KM, 4.95);
  for (const [key, t] of Object.entries(TOWNS)) {
    const i = applyPreset(DEFAULTS, 'jhb', key);
    assert.equal(i.km, t.km, key);
    assert.equal(compute(i).lines.drive, 2 * t.km * SARS_PER_KM * DEFAULTS.trips, key);
  }
  const near = compute(applyPreset(DEFAULTS, 'jhb', 'george')).monthly;
  const far = compute(applyPreset(DEFAULTS, 'jhb', 'ladismith')).monthly;
  assert.ok(far > near + 2500, 'Ladismith costs more than George');
});

test('a road trip from Gqeberha has no flight and counts the whole drive', () => {
  const i = applyPreset(DEFAULTS, 'gqb', 'plett');
  assert.equal(i.flight, 0);
  assert.equal(i.km, TOWNS.plett.pe.km);
  assert.deepEqual(roadLeg('gqb', 'plett'), { km: 235, min: 166, from: 'Gqeberha' });
  assert.equal(roadLeg('jhb', 'plett').from, 'George airport');
  // Plett is closer to Gqeberha than George is
  assert.ok(compute(i).monthly < compute(applyPreset(DEFAULTS, 'gqb', 'george')).monthly);
});

test('travel time: hours on the road and in airports, not priced', () => {
  // Johannesburg to George: 4 h door to door + 15 min drive, each way = 8,5 h per visit
  const r = compute(DEFAULTS);
  assert.equal(r.travelHours.perVisit, 8.5);
  assert.equal(r.travelHours.monthly, 17);
  assert.equal(hrs(r.travelHours.perVisit), '8,5 hours');
  assert.equal(hrs(1), '1 hour');
  // A far town takes longer; a Gqeberha road trip is all driving
  assert.ok(compute(applyPreset(DEFAULTS, 'jhb', 'ladismith')).travelHours.perVisit > 12);
  const pe = compute(applyPreset(DEFAULTS, 'gqb', 'plett'));
  assert.equal(pe.travelHours.perVisit, 5.5); // 2 x 166 min
  assert.ok(!('time' in r.lines), 'time is not added to the rand total');
});

test('road distances are plausible: each town further from George airport takes longer', () => {
  const towns = Object.values(TOWNS).sort((a, b) => a.km - b.km);
  for (const t of towns) {
    assert.ok(t.km > 0 && t.km < 250 && t.pe.km > 200 && t.pe.km < 500, t.name);
    assert.ok(t.min >= t.km * 0.5 && t.min <= t.km * 1.6, `${t.name}: ${t.min} min for ${t.km} km`);
  }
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
  assert.equal(Math.round(r.overContract), 201814);
  assert.equal(r.budgetPct, 2.7); // 201 814 / 7 500 000 = 2.69%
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
  assert.match(body, /TOTAL monthly cost of distance: R 16 818/);
  assert.match(body, /Driving to site: .*11 km each way x R4,95\/km/);
  assert.match(body, /risk of having no one local/);
  assert.match(body, /Head office: Johannesburg/);
  assert.match(body, /Name & role:$/m);
});

test('basic retainer: one published price, from R20 000 a month excl. VAT', () => {
  assert.equal(RETAINER_FROM, 20000);
  const body = emailBody(DEFAULTS);
  assert.match(body, /basic monthly retainer from R.20.000\/month excl\. VAT/);
  assert.doesNotMatch(body, /10.000/);
});

test('head office vs local: same monthly scale, honest about which costs more', () => {
  const near = compare(DEFAULTS); // Johannesburg to George, twice a month: R 16 818
  assert.equal(near.remote, compute(DEFAULTS).monthly);
  assert.equal(near.local, RETAINER_FROM);
  assert.equal(near.localDearer, true);
  assert.equal(Math.round(near.gap), 20000 - 16818);
  assert.equal(near.hoursBack, 17);
  assert.equal(near.localOver, RETAINER_FROM * 12);
  assert.equal(near.max, RETAINER_FROM);

  // Four visits a month from Durban to Ladismith costs more than the retainer's starting price
  const far = compare({ ...applyPreset(DEFAULTS, 'dbn', 'ladismith'), trips: 4 });
  assert.equal(far.localDearer, false);
  assert.equal(far.gap, far.remote - RETAINER_FROM);
  assert.equal(far.max, far.remote);
  assert.equal(compare({ ...DEFAULTS, trips: 0 }).remote, 0);
});
