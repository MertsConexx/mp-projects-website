// Distance cost calculator: pure functions and reference data, no DOM.
// Tested in tests/calc.test.mjs. All figures are estimates a visitor can change.

/**
 * Head office presets. flight = return flight (or road cost) plus car hire, per visit.
 */
export const OFFICES = {
  jhb: { name: 'Johannesburg', flight: 5500, nights: 2, how: 'Direct flight to George' },
  pta: { name: 'Pretoria', flight: 5800, nights: 2, how: 'Direct flight from OR Tambo' },
  cpt: { name: 'Cape Town', flight: 3800, nights: 2, how: 'Direct flight, or 5 hours by road' },
  dbn: { name: 'Durban', flight: 7000, nights: 2, how: 'Flight via Johannesburg' },
  gqb: { name: 'Gqeberha', flight: 3200, nights: 1, how: 'About 4 hours by road' },
  blm: { name: 'Bloemfontein', flight: 7000, nights: 2, how: 'Flight via Johannesburg' },
};

/**
 * Garden Route and Klein Karoo towns. km and min are approximate road distance
 * and drive time from George. x/y place the town on the corridor map (SVG units).
 */
export const TOWNS = {
  george: { name: 'George', muni: 'George Municipality', km: 0, min: 0, x: 466, y: 286 },
  wilderness: { name: 'Wilderness', muni: 'George Municipality', km: 15, min: 15, x: 508, y: 297 },
  mosselbay: { name: 'Mossel Bay', muni: 'Mossel Bay Municipality', km: 50, min: 40, x: 354, y: 358 },
  knysna: { name: 'Knysna', muni: 'Knysna Municipality', km: 60, min: 50, x: 673, y: 318 },
  plett: { name: 'Plettenberg Bay', muni: 'Bitou Municipality', km: 95, min: 80, x: 785, y: 322 },
  oudtshoorn: { name: 'Oudtshoorn', muni: 'Oudtshoorn Municipality', km: 60, min: 55, x: 385, y: 128 },
  riversdale: { name: 'Riversdale', muni: 'Hessequa Municipality', km: 140, min: 90, x: 116, y: 324 },
  ladismith: { name: 'Ladismith', muni: 'Kannaland Municipality', km: 170, min: 120, x: 120, y: 78 },
};

export const DEFAULTS = {
  office: 'jhb',
  town: 'george',
  trips: 2,
  flight: 5500,
  nights: 2,
  nightRate: 1400,
  officeOn: false,
  officeMonthly: 18000,
  officeSetup: 60000,
  months: 12,
  budget: 0, // total project budget, entered by the visitor; 0 = not given
};

/** Inputs after picking a head office and a site town; keeps the visitor's other figures. */
export function applyPreset(inputs, officeKey, townKey) {
  const o = OFFICES[officeKey];
  const next = { ...inputs, office: officeKey, town: townKey };
  if (o) {
    next.flight = o.flight;
    next.nights = o.nights;
  }
  return next;
}

const num = (v, min = 0, max = Infinity) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
};

/**
 * Monthly travel cost of delivering remotely, by line, plus the total over the contract.
 * Only costs that can be priced honestly: the risk of having no one local is described
 * on the page in words, not turned into a number.
 */
export function compute(raw) {
  const i = {
    trips: num(raw.trips, 0, 31),
    flight: num(raw.flight),
    nights: num(raw.nights, 0, 31),
    nightRate: num(raw.nightRate),
    officeOn: Boolean(raw.officeOn),
    officeMonthly: num(raw.officeMonthly),
    officeSetup: num(raw.officeSetup),
    months: Math.round(num(raw.months, 1, 60)) || 1,
    budget: num(raw.budget),
  };
  const lines = {
    travel: i.flight * i.trips,
    stay: i.nights * i.nightRate * i.trips,
    office: i.officeOn ? i.officeMonthly + i.officeSetup / 12 : 0,
  };
  const monthly = Object.values(lines).reduce((a, b) => a + b, 0);
  const overContract = monthly * i.months;
  return {
    inputs: i,
    lines,
    monthly,
    overContract,
    // Share of the project budget spent on getting someone senior to site, in %.
    budgetPct: i.budget > 0 ? Math.round((overContract / i.budget) * 1000) / 10 : null,
  };
}

/** A percentage with one decimal and a comma, as written in South Africa: 2,7%. */
export function pct(n) {
  return `${String(n.toFixed(1)).replace('.', ',')}%`;
}

/** South African rand, whole rands, non-breaking space as thousands separator. */
export function rand(n) {
  const sign = n < 0 ? '-' : '';
  const s = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}R ${s}`;
}

// Share links carry calculator numbers only: never names, emails or phone numbers.
const SHARE_KEYS = {
  o: 'office', s: 'town', v: 'trips', f: 'flight', n: 'nights', r: 'nightRate',
  oo: 'officeOn', om: 'officeMonthly', os: 'officeSetup', m: 'months', b: 'budget',
};

export function toShareHash(inputs) {
  const q = new URLSearchParams();
  for (const [short, key] of Object.entries(SHARE_KEYS)) {
    const v = inputs[key];
    if (v === undefined || v === DEFAULTS[key]) continue;
    q.set(short, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
  }
  const s = q.toString();
  return s ? `#cost?${s}` : '#cost';
}

export function fromShareHash(hash) {
  const out = { ...DEFAULTS };
  const m = /^#cost\?(.*)$/.exec(hash || '');
  if (!m) return out;
  const q = new URLSearchParams(m[1]);
  for (const [short, key] of Object.entries(SHARE_KEYS)) {
    if (!q.has(short)) continue;
    const v = q.get(short);
    if (key === 'office') { if (OFFICES[v]) out.office = v; }
    else if (key === 'town') { if (TOWNS[v]) out.town = v; }
    else if (key === 'officeOn') out.officeOn = v === '1';
    else if (Number.isFinite(Number(v))) out[key] = Number(v);
  }
  return out;
}

/** Plain-text summary for the "email me these numbers" button. */
export function emailBody(inputs) {
  const r = compute(inputs);
  const o = OFFICES[inputs.office];
  const t = TOWNS[inputs.town];
  const L = r.lines;
  const i = r.inputs;
  return [
    'Distance cost worksheet',
    '------------------------------------------',
    `Head office: ${o ? o.name : 'other'} · Site: ${t ? t.name : 'other'}`,
    `Site visits per month: ${i.trips}`,
    `Travel (flights, car hire): ${rand(L.travel)}  (${rand(i.flight)} per visit)`,
    `Accommodation & subsistence: ${rand(L.stay)}  (${i.nights} nights x ${rand(i.nightRate)})`,
    `Local office overhead: ${i.officeOn ? rand(L.office) : 'not included'}`,
    '------------------------------------------',
    `TOTAL monthly cost of distance: ${rand(r.monthly)}`,
    `Over ${i.months} months: ${rand(r.overContract)}`,
    ...(r.budgetPct !== null
      ? [`Project budget: ${rand(i.budget)}. Distance cost is ${pct(r.budgetPct)} of it.`]
      : []),
    'Not counted: the risk of having no one local between visits (missed',
    'sign-offs, subcontractor drift, rework, delays and penalties).',
    '',
    'Please contact us to discuss local support for our contract.',
    'Name & role:',
    'Company:',
    'Tender ref:',
    'Phone:',
  ].join('\n');
}
