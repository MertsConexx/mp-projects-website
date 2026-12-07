// Page behaviour: calculator, corridor map, support tabs, menu and scroll effects.
import {
  DEFAULTS, OFFICES, RETAINER_FROM, TOWNS, applyPreset, compare, compute, emailBody,
  fromShareHash, hrs, pct, rand, roadLeg, toShareHash,
} from './calc.js';

const CONTACT_EMAIL = 'mpheifferprojects@gmail.com';
const WHATSAPP = '27781740616';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SVG = 'http://www.w3.org/2000/svg';

/* ---------- animated numbers ---------- */
const shown = new WeakMap();
function countTo(el, to, fmt = rand, ms = 650) {
  const from = shown.get(el) ?? 0;
  shown.set(el, to);
  if (reduced || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = now => {
    const p = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(from + (to - from) * e);
    if (p < 1 && shown.get(el) === to) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function toast(msg) {
  let t = $('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- header, menu, progress, active section ---------- */
function initChrome() {
  const bar = $('#progress');
  const top = $('#topbar');
  const wa = $('.wa-float');
  const hero = $('.hero');
  const onScroll = () => {
    const h = document.documentElement;
    const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
    bar.style.transform = `scaleX(${p})`;
    top.classList.toggle('scrolled', h.scrollTop > 40);
    wa.classList.toggle('show', h.scrollTop > hero.offsetHeight * 0.8);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const btn = $('#menuBtn');
  const nav = $('#nav');
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  });
  nav.addEventListener('click', e => {
    if (e.target.closest('a')) { btn.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); }
  });

  const links = new Map($$('nav a[href^="#"]').map(a => [a.getAttribute('href').slice(1), a]));
  const spy = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach(a => a.classList.remove('on'));
      links.get(e.target.id)?.classList.add('on');
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
}

/* ---------- reveal on scroll ---------- */
function initReveal() {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in');
      if (e.target.classList.contains('timeline')) e.target.style.setProperty('--tl', '1');
      io.unobserve(e.target);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach((el, i) => {
    el.style.transitionDelay = `${Math.min(i % 4, 3) * 70}ms`;
    io.observe(el);
  });
  // Safety net: never leave content hidden, e.g. after jumping straight to a section.
  addEventListener('hashchange', () => $$('.reveal').forEach(el => el.classList.add('in')));
  setTimeout(() => $$('.reveal:not(.in)').forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in');
  }), 1500);
}

/* ---------- hero live estimate ---------- */
// The retainer price on the page always comes from calc.js.
function initRetainer() {
  $$('.retainer-from').forEach(el => { el.textContent = rand(RETAINER_FROM); });
}

function initHero() {
  const r = compute(DEFAULTS);
  $('#heroHours').textContent = hrs(r.travelHours.monthly);
  setTimeout(() => countTo($('#heroNum'), r.monthly, rand, 1400), reduced ? 0 : 700);
}

/* ---------- calculator ---------- */
const FIELDS = ['flight', 'km', 'perKm', 'nights', 'nightRate', 'officeMonthly', 'officeSetup', 'months', 'budget'];
let state = { ...DEFAULTS };

function chip(label, checked, onPick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip';
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', String(checked));
  b.textContent = label;
  b.addEventListener('click', onPick);
  return b;
}

function renderChips() {
  // Keep keyboard focus on the chosen chip when the chips are redrawn.
  const focused = document.activeElement?.closest?.('.chips');
  const oc = $('#officeChips');
  oc.replaceChildren(...Object.entries(OFFICES).map(([k, o]) =>
    chip(o.name, state.office === k, () => setPlace(k, state.town))));
  const tc = $('#townChips');
  tc.replaceChildren(...Object.entries(TOWNS).map(([k, t]) =>
    chip(t.name, state.town === k, () => setPlace(state.office, k))));
  const o = OFFICES[state.office];
  const t = TOWNS[state.town];
  const leg = roadLeg(state.office, state.town);
  const time = m => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
  $('#officeHow').textContent = !o ? ''
    : o.road ? `${o.how} · ${leg.km} km each way to ${t ? t.name : 'site'}`
    : `${o.how} · about ${rand(o.flight)} per visit, about ${o.door} h door to door`;
  $('#townHow').textContent = t ? `${t.muni} · ${leg.km} km, about ${time(leg.min)} from ${leg.from}` : '';
  $$('#tripSeg button').forEach(b => b.setAttribute('aria-checked', String(Number(b.dataset.trips) === state.trips)));
  if (focused) focused.querySelector('[aria-checked=true]')?.focus();
}

function setPlace(office, town) {
  state = applyPreset(state, office, town);
  syncFields();
  update();
}

function syncFields() {
  for (const f of FIELDS) {
    const el = document.getElementById(f);
    if (el) el.value = f === 'budget' && !state.budget ? '' : state[f]; // empty budget shows the example
  }
  $('#officeOn').checked = state.officeOn;
  $('#officeFields').hidden = !state.officeOn;
}

/* ---------- head office vs local retainer ---------- */
let cmpTips = {};
function renderCompare(r) {
  const c = compare(state);
  // Leave room for the value label at the end of the longer bar.
  $('#cmpRemoteBar').style.width = `calc((100% - 110px) * ${c.max ? c.remote / c.max : 0})`;
  $('#cmpLocalBar').style.width = `calc((100% - 110px) * ${c.max ? c.local / c.max : 0})`;
  $('#cmpRemote').textContent = rand(c.remote);
  $('#cmpLocal').innerHTML = `<small>from</small>${rand(c.local)}`;
  $('#cmpChart').setAttribute('aria-label',
    `Cost a month: from head office ${rand(c.remote)}, local retainer from ${rand(c.local)}.`);

  const h = `<b>${hrs(c.hoursBack)}</b>`;
  $('#cmpDiff').innerHTML = c.remote === 0
    ? 'With no visits there is no travel cost, but also no one senior on site.'
    : c.localDearer
      ? `The retainer starts <b>${rand(c.gap)}</b> a month above flying in. For that you get someone on site every week and office space${c.hoursBack > 0 ? `, and the ${h} a month now lost to travel go into your project instead` : ''}.`
      : `On these numbers, working from head office already costs <b>${rand(c.gap)}</b> a month more than the retainer's starting price${c.hoursBack > 0 ? `, and still loses ${h} a month to travel` : ''}.`;

  const span = c.months === 1 ? '1 month' : `${c.months} months`;
  $('#cmpOverLabel').textContent = `Over ${span}`;
  $('#cmpT1a').textContent = rand(c.remote);
  $('#cmpT1b').textContent = `from ${rand(c.local)}`;
  $('#cmpT2a').textContent = rand(c.remoteOver);
  $('#cmpT2b').textContent = `from ${rand(c.localOver)}`;
  $('#cmpT3a').textContent = c.hoursBack > 0 ? hrs(c.hoursBack) : 'None';
  $('#cmpT4a').textContent = c.visits === 1 ? '1 visit a month' : `${c.visits} visits a month`;
  $('#cmpT5a').textContent = c.officeOn ? 'Extra, in the total' : 'Not included';

  const L = r.lines;
  cmpTips = {
    remote: `<b>From head office: ${rand(c.remote)} a month</b><br>Flights ${rand(L.travel)} · Driving ${rand(L.drive)} · Accommodation ${rand(L.stay)}${L.office ? ` · Office ${rand(L.office)}` : ''}<br>${c.visits} visit${c.visits === 1 ? '' : 's'}, ${c.hoursBack > 0 ? hrs(c.hoursBack) : 'no hours'} travelling`,
    local: `<b>Local retainer: from ${rand(c.local)} a month</b>, excl. VAT<br>Weekly hours on site, office space and travel included. Measured on outputs.`,
  };
}

function initCompareTips() {
  const chart = $('#cmpChart');
  const tip = $('#cmpTip');
  const show = row => {
    tip.innerHTML = cmpTips[row.dataset.k] ?? '';
    tip.hidden = false;
    tip.style.top = `${chart.offsetHeight + 4}px`; // under both bars, so it never hides the other one
  };
  const hide = () => { tip.hidden = true; };
  for (const row of $$('.cmp-row', chart)) {
    row.addEventListener('mouseenter', () => show(row));
    row.addEventListener('focus', () => show(row));
    row.addEventListener('mouseleave', hide);
    row.addEventListener('blur', hide);
  }
}

function update({ quiet = false } = {}) {
  renderChips();
  const r = compute(state);
  countTo($('#total'), r.monthly);
  for (const [k, v] of Object.entries(r.lines)) {
    const amt = $(`.amt[data-line="${k}"]`);
    if (amt) amt.textContent = rand(v);
    const seg = $(`#stack span[data-k="${k}"]`);
    seg.style.width = r.monthly ? `${(v / r.monthly) * 100}%` : '0';
    const li = $(`#legend li[data-k="${k}"]`);
    li.querySelector('b').textContent = rand(v);
    li.classList.toggle('zero', v === 0);
  }
  const m = r.inputs.months;
  $('#monthsOut').textContent = m;
  $('#timeNote').innerHTML = r.travelHours.monthly > 0
    ? `Plus about <b>${hrs(r.travelHours.monthly)}</b> a month of your representative's time spent travelling (${hrs(r.travelHours.perVisit)} per visit): time not spent managing your project.`
    : '';
  const v = $('#verdict');
  const span = m === 1 ? 'a month' : `${m} months`;
  v.innerHTML = r.monthly > 0
    ? `Over ${span} that is <b>${rand(r.overContract)}</b> on getting someone senior to site, before any of the risks below.`
    : 'No visits, no travel cost. But with no one senior on site at all, the risks below fall on your programme.';

  const share = $('#budgetShare');
  share.classList.toggle('empty', r.budgetPct === null);
  if (r.budgetPct === null) {
    $('#budgetPct').textContent = '%';
    $('#budgetText').textContent = 'Add your project budget in step 4 to see what distance costs as a share of it.';
  } else {
    $('#budgetPct').textContent = pct(r.budgetPct);
    $('#budgetText').innerHTML = `of your <b>${rand(r.inputs.budget)}</b> budget goes on getting someone senior to site over ${span}, before the cost of any of the risks below.`;
    // The bar fills to 10% of the budget: a distance cost that large already sinks most margins.
    $('#budgetBar').style.width = `${Math.min(100, (r.budgetPct / 10) * 100)}%`;
  }

  renderCompare(r);

  $('#emailNumbers').href =`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('My distance cost worksheet')}&body=${encodeURIComponent(emailBody(state))}`;
  const o = OFFICES[state.office];
  const t = TOWNS[state.town];
  const wa = `Hi Merton, I ran the distance cost calculator: ${o?.name ?? 'our head office'} to a site in ${t?.name ?? 'the Garden Route'}, ${r.inputs.trips} visit(s) a month, about ${rand(r.monthly)} a month. I'd like to book a 20-minute discovery call.`;
  $('#waNumbers').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(wa)}`;

  if (!quiet && location.hash.startsWith('#cost')) history.replaceState(null, '', toShareHash(state));
}

function initCalc() {
  if (location.hash.startsWith('#cost?')) {
    state = fromShareHash(location.hash);
    $('#sheet').open = true;
  }
  syncFields();

  $$('#tripSeg button').forEach(b => b.addEventListener('click', () => { state.trips = Number(b.dataset.trips); update(); }));
  for (const f of FIELDS) {
    const el = document.getElementById(f);
    el.addEventListener('input', () => { state[f] = el.value === '' ? 0 : Number(el.value); update(); });
  }
  $('#officeOn').addEventListener('change', e => { state.officeOn = e.target.checked; $('#officeFields').hidden = !state.officeOn; update(); });
  $('#resetBtn').addEventListener('click', () => { state = { ...DEFAULTS }; syncFields(); update(); toast('Back to the estimates'); });
  $('#shareBtn').addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}${toShareHash(state)}`;
    try { await navigator.clipboard.writeText(url); toast('Link copied: it holds only these numbers'); }
    catch { prompt('Copy this link:', url); }
  });
  update({ quiet: true });
  if (location.hash.startsWith('#cost?')) setTimeout(() => $('#cost').scrollIntoView(), 50);
  // A share link opened while the page is already loaded.
  addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#cost?')) return;
    state = fromShareHash(location.hash);
    $('#sheet').open = true;
    syncFields();
    update({ quiet: true });
  });
}

/* ---------- corridor map ---------- */
function initMap() {
  const links = $('#mapLinks');
  const towns = $('#mapTowns');
  const home = TOWNS.george;
  const nodes = new Map();
  for (const [k, t] of Object.entries(TOWNS)) {
    if (k !== 'george') {
      const p = document.createElementNS(SVG, 'path');
      const mx = (home.x + t.x) / 2;
      const my = (home.y + t.y) / 2 - Math.abs(t.x - home.x) * 0.12 - 10;
      p.setAttribute('d', `M${home.x} ${home.y} Q${mx} ${my} ${t.x} ${t.y}`);
      p.setAttribute('class', 'link');
      p.dataset.k = k;
      links.append(p);
    }
    const g = document.createElementNS(SVG, 'g');
    g.setAttribute('class', `town${k === 'george' ? ' home' : ''}`);
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    g.setAttribute('aria-label', `${t.name}, ${t.muni}${t.km ? `, about ${t.km} km from George` : ''}`);
    const ring = document.createElementNS(SVG, 'circle');
    Object.entries({ cx: t.x, cy: t.y, r: 22, class: 'ring' }).forEach(([a, v]) => ring.setAttribute(a, v));
    const core = document.createElementNS(SVG, 'circle');
    Object.entries({ cx: t.x, cy: t.y, r: k === 'george' ? 10 : 7, class: 'core' }).forEach(([a, v]) => core.setAttribute(a, v));
    const label = document.createElementNS(SVG, 'text');
    const below = t.y < 200 || k === 'wilderness' || k === 'plett';
    label.setAttribute('x', t.x);
    label.setAttribute('y', below ? t.y + 30 : t.y - 18);
    label.setAttribute('text-anchor', t.x < 160 ? 'start' : t.x > 760 ? 'end' : 'middle');
    if (t.x < 160) label.setAttribute('x', t.x - 10);
    if (t.x > 760) label.setAttribute('x', t.x + 14);
    label.textContent = t.name;
    g.append(ring, core, label);
    const pick = () => select(k);
    g.addEventListener('click', pick);
    g.addEventListener('mouseenter', pick);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    towns.append(g);
    nodes.set(k, g);
  }
  let current = 'george';
  function select(k) {
    current = k;
    const t = TOWNS[k];
    nodes.forEach((g, key) => g.classList.toggle('on', key === k));
    $$('.link', links).forEach(p => p.classList.toggle('on', p.dataset.k === k));
    $('#mcName').textContent = t.name;
    $('#mcMuni').textContent = t.muni;
    $('#mcKm').textContent = t.km ? `≈ ${t.km} km` : 'Home base';
    $('#mcMin').textContent = t.min ? (t.min >= 60 ? `≈ ${Math.floor(t.min / 60)} h ${t.min % 60 ? `${t.min % 60} min` : ''}`.trim() : `≈ ${t.min} min`) : '–';
  }
  $('#mcCost').addEventListener('click', () => {
    setPlace(state.office, current);
    $('#cost').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  });
  select('george');
}

/* ---------- support level tabs ---------- */
function initTabs() {
  const tabs = $$('.level-tabs [role=tab]');
  const ink = $('.tab-ink');
  const show = (i, focus) => {
    tabs.forEach((t, j) => {
      const on = i === j;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    ink.style.transform = `translateX(${i * 100}%)`;
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(i));
    t.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') show((i + 1) % tabs.length, true);
      if (e.key === 'ArrowLeft') show((i - 1 + tabs.length) % tabs.length, true);
    });
  });
}

/* ---------- years in business ---------- */
function initYears() {
  const el = $('[data-since]');
  if (!el) return;
  const start = new Date(Number(el.dataset.since), 8, 1); // September
  const years = Math.floor((Date.now() - start) / (365.25 * 864e5));
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    shown.set(el, 0);
    countTo(el, years, n => String(Math.round(n)), 900);
    io.disconnect();
  });
  el.textContent = String(years);
  io.observe(el);
}

initChrome();
initReveal();
initRetainer();
initHero();
initCompareTips();
initCalc();
initMap();
initTabs();
initYears();
