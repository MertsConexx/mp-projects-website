// Distance cost calculator: pure functions and reference data, no DOM.
// Tested in tests/calc.test.mjs. All figures are estimates a visitor can change.

/**
 * Basic monthly retainer: the one published price (owner, 7 Dec 2026), per month,
 * excl. VAT. Includes set weekly hours, office space and travel; measured on outputs.
 */
export const RETAINER_FROM = 20000;

/** SARS prescribed rate per kilometre, 2026/27 tax year (from 1 March 2026). */
export const SARS_PER_KM = 4.95;

/**
 * Head office presets. flight = return flight plus car hire at George airport, per visit.
 * road = the trip is driven the whole way, so there is no flight and the distance is
 * counted from the head office (see TOWNS[].pe) instead of from George airport.
 * door = estimated hours one way, door to door, from the office to George airport:
 * getting to the airport, check-in, the flight(s) and collecting the hire car.
 */
export const OFFICES = {
  jhb: { name: 'Johannesburg', flight: 5500, nights: 2, door: 4, how: 'Direct flight to George' },
  pta: { name: 'Pretoria', flight: 5800, nights: 2, door: 4.5, how: 'Direct flight from OR Tambo' },
  cpt: { name: 'Cape Town', flight: 3800, nights: 2, door: 3.5, how: 'Direct flight to George' },
  dbn: { name: 'Durban', flight: 7000, nights: 2, door: 6.5, how: 'Flight via Johannesburg' },
  gqb: { name: 'Gqeberha', flight: 0, nights: 1, door: 0, road: true, how: 'By road' },
  blm: { name: 'Bloemfontein', flight: 7000, nights: 2, door: 6.5, how: 'Flight via Johannesburg' },
};

/**
 * Garden Route and Klein Karoo towns. km/min = road distance and drive time one way
 * from George airport; pe = the same from Gqeberha airport. Source: OSRM routing on
 * OpenStreetMap, 7 Dec 2026. x/y place the town on the corridor map (SVG units).
 */
export const TOWNS = {
  george: { name: 'George', muni: 'George Municipality', km: 11, min: 15, pe: { km: 327, min: 255 }, x: 466, y: 286 },
  wilderness: { name: 'Wilderness', muni: 'George Municipality', km: 24, min: 25, pe: { km: 313, min: 237 }, x: 508, y: 297 },
  mosselbay: { name: 'Mossel Bay', muni: 'Mossel Bay Municipality', km: 44, min: 35, pe: { km: 374, min: 283 }, x: 354, y: 358 },
  knysna: { name: 'Knysna', muni: 'Knysna Municipality', km: 71, min: 67, pe: { km: 267, min: 195 }, x: 673, y: 318 },
  plett: { name: 'Plettenberg Bay', muni: 'Bitou Municipality', km: 104, min: 98, pe: { km: 235, min: 166 }, x: 785, y: 322 },
  oudtshoorn: { name: 'Oudtshoorn', muni: 'Oudtshoorn Municipality', km: 63, min: 57, pe: { km: 366, min: 273 }, x: 385, y: 128 },
  riversdale: { name: 'Riversdale', muni: 'Hessequa Municipality', km: 126, min: 86, pe: { km: 456, min: 334 }, x: 116, y: 324 },
  ladismith: { name: 'Ladismith', muni: 'Kannaland Municipality', km: 161, min: 129, pe: { km: 464, min: 345 }, x: 120, y: 78 },
};

/** One-way road distance and time for this head office and site: from George airport, or from home for a road trip. */
export function roadLeg(officeKey, townKey) {
  const t = TOWNS[townKey];
  if (!t) return { km: 0, min: 0, from: 'George airport' };
  const o = OFFICES[officeKey];
  if (o?.road) return { km: t.pe.km, min: t.pe.min, from: o.name };
  return { km: t.km, min: t.min, from: 'George airport' };
}

export const DEFAULTS = {
  office: 'jhb',
  town: 'george',
  trips: 2,
  flight: 5500,
  km: 11, // one way, George airport to the site (George)
  perKm: SARS_PER_KM,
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
  next.km = roadLeg(officeKey, townKey).km;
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
    km: num(raw.km, 0, 2000),
    perKm: num(raw.perKm, 0, 50),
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
    drive: 2 * i.km * i.perKm * i.trips, // there and back, once per visit
    stay: i.nights * i.nightRate * i.trips,
    office: i.officeOn ? i.officeMonthly + i.officeSetup / 12 : 0,
  };
  const monthly = Object.values(lines).reduce((a, b) => a + b, 0);

  // The representative's time spent travelling: shown in hours, not priced.
  const o = OFFICES[raw.office];
  const leg = roadLeg(raw.office, raw.town);
  const minPerKm = leg.km ? leg.min / leg.km : 60 / 70; // the route's own speed, or ~70 km/h
  const oneWay = (o ? o.door : 0) + (i.km * minPerKm) / 60;
  const perVisit = Math.round(2 * oneWay * 2) / 2; // there and back, to the nearest half hour
  const travelHours = { perVisit, monthly: perVisit * i.trips };
  const overContract = monthly * i.months;
  return {
    inputs: i,
    lines,
    monthly,
    travelHours,
    overContract,
    // Share of the project budget spent on getting someone senior to site, in %.
    budgetPct: i.budget > 0 ? Math.round((overContract / i.budget) * 1000) / 10 : null,
  };
}

/**
 * Head office vs the local retainer, per month, on one rand scale.
 * The retainer is a "from" price, so `localDearer` only says the starting price is higher;
 * it never claims a saving the visitor hasn't been quoted.
 */
export function compare(raw) {
  const r = compute(raw);
  const m = r.inputs.months;
  const remote = r.monthly;
  const local = RETAINER_FROM;
  return {
    remote,
    local,
    remoteOver: r.overContract,
    localOver: local * m,
    gap: Math.abs(local - remote),
    localDearer: local > remote,
    hoursBack: r.travelHours.monthly,
    visits: r.inputs.trips,
    officeOn: r.inputs.officeOn,
    months: m,
    max: Math.max(remote, local),
  };
}

/** Hours in words: "1 hour", "7,5 hours". */
export function hrs(n) {
  const v = Number.isInteger(n) ? String(n) : String(n.toFixed(1)).replace('.', ',');
  return `${v} hour${n === 1 ? '' : 's'}`;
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
  o: 'office', s: 'town', v: 'trips', f: 'flight', k: 'km', pk: 'perKm', n: 'nights', r: 'nightRate',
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
    `Driving to site: ${rand(L.drive)}  (${i.km} km each way x R${String(i.perKm.toFixed(2)).replace('.', ',')}/km)`,
    `Accommodation & subsistence: ${rand(L.stay)}  (${i.nights} nights x ${rand(i.nightRate)})`,
    `Local office overhead: ${i.officeOn ? rand(L.office) : 'not included'}`,
    '------------------------------------------',
    `TOTAL monthly cost of distance: ${rand(r.monthly)}`,
    `Plus about ${hrs(r.travelHours.monthly)} a month of your representative's time spent travelling (${hrs(r.travelHours.perVisit)} per visit).`,
    `Over ${i.months} months: ${rand(r.overContract)}`,
    ...(r.budgetPct !== null
      ? [`Project budget: ${rand(i.budget)}. Distance cost is ${pct(r.budgetPct)} of it.`]
      : []),
    `Local alternative: basic monthly retainer from ${rand(RETAINER_FROM)}/month excl. VAT,`,
    'with set weekly hours, office space and travel included, measured on outputs.',
    '',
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
