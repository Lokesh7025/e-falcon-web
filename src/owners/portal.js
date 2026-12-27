import '../styles/base.css';
import '../styles/owners.css';
import { animate, stagger } from 'motion';
import { centres, variants, serviceTypes, warrantyTerms, maintenance } from '../config.js';
import { troubleshooting, faq } from '../data/knowledge.js';
import { initNav, initShutter, toast } from '../lib/ui.js';
import * as store from './store.js';
import { initRaksh } from './raksh.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isoDay = (offset = 0) => { const d = new Date(Date.now() + offset * 86400000); return d.toISOString().slice(0, 10); };

initNav();
initShutter();

let raksh, viewer, viewerPromise;

/* ---------------- Views ---------------- */
function show() {
  const v = store.current();
  document.body.classList.toggle('is-signed-in', Boolean(v));
  $('[data-view="gate"]').hidden = Boolean(v);
  $('[data-view="garage"]').hidden = !v;
  if (v) renderGarage(v);
}

/* ---------------- Gate ---------------- */
$('[data-centre-options]').innerHTML = centres.map((c) => `<option value="${c.id}">${c.city}: ${c.name}</option>`).join('');
$('[data-variant-options]').innerHTML = variants.map((v) => `<option value="${v.id}">${v.name}</option>`).join('');
$('[data-colour-options]').innerHTML = store.colours.map((c, i) => `<label class="swatch"><input type="radio" name="colour" value="${c.id}" ${i === 0 ? 'checked' : ''} /><i style="background:${c.hex}"></i>${c.name}</label>`).join('');
$('#r-date').max = isoDay(0);

$$('[data-gate-tab]').forEach((b) => b.addEventListener('click', () => {
  $$('[data-gate-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  const reg = b.dataset.gateTab === 'register';
  $('[data-signin]').hidden = reg;
  $('[data-register]').hidden = !reg;
  const shown = reg ? $('[data-register]') : $('[data-signin]');
  if (!reduce) animate(shown, { opacity: [0, 1], y: [8, 0] }, { duration: 0.35 });
}));

$('[data-signin]').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.currentTarget);
  const r = store.signIn(f.get('vin'), f.get('phone'));
  $('[data-signin-error]').textContent = r.ok ? '' : r.error;
  if (r.ok) show();
});
$('[data-demo]').addEventListener('click', () => {
  $('#s-vin').value = store.DEMO_VIN;
  $('#s-phone').value = store.DEMO_PHONE;
  $('[data-signin]').requestSubmit();
});
$('[data-register]').addEventListener('submit', (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.currentTarget));
  const r = store.register(data);
  $$('[data-err]').forEach((el) => { el.textContent = r.errors?.[el.dataset.err] || ''; });
  $$('[data-register] .input').forEach((i) => i.setAttribute('aria-invalid', String(Boolean(r.errors?.[i.name]))));
  if (!r.ok) { $(`[data-register] [name="${Object.keys(r.errors)[0]}"]`)?.focus(); return; }
  toast('Vehicle registered');
  show();
});
$('[data-reset]').addEventListener('click', () => { store.resetDemo(); toast('Demo data reset'); });
$('[data-signout]').addEventListener('click', () => { store.signOut(); show(); scrollTo(0, 0); });

/* ---------------- Garage ---------------- */
function gauge({ value, label, sub, title, body, tone, action }) {
  const R = 44, C = 2 * Math.PI * R, arc = C * 0.75;
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const a = ((135 + i * 27) * Math.PI) / 180;
    return `<line class="tick" x1="${56 + Math.cos(a) * 50}" y1="${56 + Math.sin(a) * 50}" x2="${56 + Math.cos(a) * 54}" y2="${56 + Math.sin(a) * 54}" />`;
  }).join('');
  return `<div class="gauge ${tone || ''}">
    <svg viewBox="0 0 112 112" role="img" aria-label="${esc(title)}: ${esc(label)} ${esc(sub)}">
      ${ticks}
      <circle class="track" cx="56" cy="56" r="${R}" fill="none" stroke-width="7" stroke-dasharray="${arc} ${C}" transform="rotate(135 56 56)" stroke-linecap="butt"/>
      <circle class="value" cx="56" cy="56" r="${R}" fill="none" stroke-width="7" stroke-dasharray="${arc} ${C}" stroke-dashoffset="${arc}" data-target="${arc * (1 - Math.max(0, Math.min(1, value)))}" transform="rotate(135 56 56)"/>
      <text class="readout" x="56" y="58">${esc(label)}</text>
      <text class="readout-sub" x="56" y="74">${esc(sub)}</text>
    </svg>
    <div><h3>${esc(title)}</h3><p>${body}</p>${action ? `<button type="button" class="gauge-act" data-ask="${esc(action.ask)}">${esc(action.label)}</button>` : ''}</div>
  </div>`;
}

function renderGarage(v) {
  const age = store.age(v.purchaseDate);
  const centre = store.homeCentre(v);
  const n = store.nextService(v);
  const w = store.warranty(v);

  $('[data-v-greeting]').textContent = `Welcome back, ${v.owner.name.split(' ')[0]}`;
  $('[data-v-model]').textContent = v.model;
  $('[data-v-age]').innerHTML = `Owned for <b>${age.text}</b> · ${v.odometerKm.toLocaleString('en-IN')} km · ${esc(store.colours.find((c) => c.id === v.colour)?.name || store.colours[0].name)}`;
  $('[data-v-record]').innerHTML = [
    ['Model code', v.modelCode], ['VIN', v.vin], ['Serial no.', v.serial], ['Purchased', store.fmtDate(v.purchaseDate)],
    ['Motor no.', v.motorNo], ['Battery pack no.', v.batteryNo], ['Controller no.', v.controllerNo], ['Home dealer', centre.city],
  ].map(([k, val]) => `<div><dt>${k}</dt><dd>${esc(val)}</dd></div>`).join('');

  const pw = w.find((x) => x.key === 'powertrain');
  const kmText = n.kmLeft > 0 ? `${n.kmLeft.toLocaleString('en-IN')} km` : 'due';
  $('[data-gauges]').innerHTML = [
    gauge({
      value: 1 - n.progress, label: kmText, sub: n.daysLeft > 0 ? `${n.daysLeft} DAYS` : 'OVERDUE',
      title: 'Next service', tone: n.overdue ? '' : n.progress > 0.8 ? 'is-warn' : 'is-ok',
      body: `Periodic service at ${n.dueKm.toLocaleString('en-IN')} km or ${store.fmtDate(n.dueDate)}.`,
      action: { label: 'Book it now', ask: '' },
    }),
    gauge({
      value: v.batteryHealth / 100, label: `${v.batteryHealth}%`, sub: `${v.chargeCycles} CYCLES`,
      title: 'Battery health', tone: v.batteryHealth >= 85 ? 'is-ok' : v.batteryHealth >= 70 ? 'is-warn' : '',
      body: `Health check due ${store.fmtDate(n.batteryCheckDue)}.`,
      action: { label: 'Ask RAKSH about range', ask: 'My range seems lower than before. What should I check?' },
    }),
    gauge({
      value: 1 - pw.used, label: pw.active ? `${Math.round(pw.daysLeft / 30)} mo` : 'ended', sub: 'POWERTRAIN',
      title: 'Warranty', tone: pw.active ? 'is-ok' : '',
      body: `Motor, controller and gearbox covered to ${store.fmtDate(pw.end)} or ${pw.limit}.`,
      action: { label: 'Is my motor covered?', ask: 'Is my motor covered?' },
    }),
  ].join('');
  requestAnimationFrame(() => $$('.gauge .value').forEach((c) => { c.style.strokeDashoffset = c.dataset.target; }));
  $$('[data-ask]').forEach((b) => b.addEventListener('click', () => {
    if (!b.dataset.ask) { selectTab('service'); $('#tab-service').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); return; }
    raksh?.ask(b.dataset.ask);
  }));

  renderBookingForm(v);
  renderUpcoming(v);
  renderWarranty(v);
  renderHistory(v);
  $('[data-odo-input]').value = v.odometerKm;

  if (!raksh) raksh = initRaksh({ onBooking: () => { renderUpcoming(store.current()); renderHistory(store.current()); refreshSlots(); } });
  else raksh.reset();
  initTurntable(v);
  requestAnimationFrame(() => { const b = $('[data-tab][aria-selected="true"]'); if (b) moveInk(b, true); });
  if (!reduce) {
    animate($$('.vehicle-id > *, .record div'), { opacity: [0, 1], y: [10, 0] }, { delay: stagger(0.03), duration: 0.5, ease: [0.22, 1, 0.36, 1] });
  }
}

/* ---------------- 3D turntable ---------------- */
function initTurntable(v) {
  const hex = store.colours.find((c) => c.id === v.colour)?.hex || '#2477b8';
  if (!viewerPromise) {
    viewerPromise = import('../lib/viewer.js').then(({ createViewer }) => createViewer($('.garage-canvas'), { maxDpr: 1.75 })).then((vw) => {
      viewer = vw;
      if (import.meta.env.DEV) window.__garage = vw;
      Object.assign(vw.state, { carX: 0, az: 35, el: 14, dist: 5.2, ty: 0.5 });
      let dragging = false, lastX = 0, vel = reduce ? 0 : 0.12;
      vw.onFrame(() => { if (!dragging) vw.state.az += vel; vel += ((reduce ? 0 : 0.12) - vel) * 0.02; });
      const stage = $('.vehicle-stage');
      stage.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; stage.setPointerCapture(e.pointerId); });
      stage.addEventListener('pointermove', (e) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; vw.state.az -= dx * 0.45; vel = -dx * 0.2; });
      const end = () => { dragging = false; };
      stage.addEventListener('pointerup', end);
      stage.addEventListener('pointercancel', end);
      return vw;
    }).catch((err) => { console.error(err); $('.stage-hint').textContent = '3D view needs WebGL'; });
  }
  viewerPromise.then((vw) => { vw?.materials.frame?.color.set(hex); });
}

/* ---------------- Booking ---------------- */
let selectedSlot = null;
function renderBookingForm(v) {
  $('[data-types]').innerHTML = serviceTypes.map((t, i) => `<label class="type-opt"><input type="radio" name="type" value="${t.id}" ${i === 0 ? 'checked' : ''}/><b>${t.name}<small>${t.duration}</small></b><span>${t.detail}</span></label>`).join('');
  const sel = $('[data-booking-centre]');
  sel.innerHTML = store.centresNear(v.dealer).map((c) => `<option value="${c.id}">${c.city} (${c.km ? '~' + c.km + ' km' : 'home dealer'})</option>`).join('');
  sel.value = v.dealer;
  const date = $('#b-date');
  date.min = isoDay(0);
  date.max = isoDay(60);
  const next = store.nextFreeSlot(v.dealer);
  date.value = next?.date || isoDay(1);
  refreshSlots();
}

function refreshSlots() {
  const centreId = $('[data-booking-centre]').value;
  const date = $('#b-date').value;
  const host = $('[data-slots]');
  const note = $('[data-slots-note]');
  const s = store.slotsFor(centreId, date);
  selectedSlot = null;
  if (s.closed) {
    host.innerHTML = '';
    const nx = store.nextFreeSlot(centreId, date);
    note.innerHTML = `${esc(s.reason)}${nx ? ` Next free: <button type="button" class="gauge-act" data-jump="${nx.date}">${store.fmtDate(nx.date)}, ${nx.slot}</button>` : ''}`;
    $('[data-jump]', note)?.addEventListener('click', (e) => { $('#b-date').value = e.currentTarget.dataset.jump; refreshSlots(); });
    return;
  }
  host.innerHTML = s.slots.map((x) => `<button type="button" class="slot" role="radio" aria-checked="false" ${x.free ? '' : 'disabled'} data-slot="${x.time}" aria-label="${x.time}${x.free ? '' : ', taken'}">${x.time}</button>`).join('');
  const free = s.slots.filter((x) => x.free).length;
  note.textContent = free ? `${free} of ${s.slots.length} slots free.` : 'Fully booked. Try another day.';
  $$('.slot', host).forEach((b) => b.addEventListener('click', () => {
    $$('.slot', host).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    selectedSlot = b.dataset.slot;
    if (!reduce) animate(b, { scale: [0.94, 1] }, { duration: 0.25 });
  }));
  if (!reduce) animate($$('.slot', host), { opacity: [0, 1], y: [6, 0] }, { delay: stagger(0.025), duration: 0.3 });
}
$('[data-booking-centre]').addEventListener('change', refreshSlots);
$('#b-date').addEventListener('change', refreshSlots);

$('[data-booking]').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.currentTarget);
  const err = $('[data-booking-error]');
  if (!selectedSlot) { err.textContent = 'Pick a time slot.'; return; }
  const r = store.book({ service_type: f.get('type'), centre_id: f.get('centre'), date: f.get('date'), slot: selectedSlot, notes: f.get('notes') });
  if (!r.ok) { err.textContent = r.error; refreshSlots(); return; }
  err.textContent = '';
  $('#b-notes').value = '';
  toast(`Booked ${r.booking.typeName.toLowerCase()} · ${r.booking.id}`);
  renderUpcoming(store.current());
  renderHistory(store.current());
  refreshSlots();
});

function renderUpcoming(v) {
  const host = $('[data-upcoming]');
  const list = store.upcoming(v.vin);
  if (!list.length) { host.innerHTML = '<p class="empty">No upcoming bookings. Pick a slot on the left, or ask RAKSH to book one.</p>'; return; }
  host.innerHTML = list.map((b) => `<article class="booking-item" data-id="${b.id}">
      <div class="bi-top"><span class="bi-when">${store.fmtDate(b.date)} · ${b.slot}</span><span class="mono muted small">${b.id}</span></div>
      <div class="bi-meta">${esc(b.typeName)} at ${esc(b.centreName)}</div>
      <div class="bi-actions"><button class="btn btn-ghost btn-small" data-resched>Reschedule</button><button class="btn btn-ghost btn-small" data-cancel>Cancel</button></div>
    </article>`).join('');
  $$('.booking-item', host).forEach((el) => {
    const id = el.dataset.id;
    $('[data-cancel]', el).addEventListener('click', () => {
      if (!confirm('Cancel this booking?')) return;
      store.cancel(id);
      toast('Booking cancelled');
      renderUpcoming(v); renderHistory(v); refreshSlots();
    });
    $('[data-resched]', el).addEventListener('click', () => {
      const b = store.upcoming(v.vin).find((x) => x.id === id);
      store.cancel(id);
      $('[data-booking-centre]').value = b.centreId;
      $('#b-date').value = b.date;
      $$('[name=type]').forEach((r) => { r.checked = r.value === b.type; });
      $('#b-notes').value = b.notes || '';
      renderUpcoming(v);
      refreshSlots();
      toast('Pick a new slot and confirm');
      $('[data-booking]').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    });
  });
  if (!reduce) animate($$('.booking-item', host), { opacity: [0, 1], x: [12, 0] }, { delay: stagger(0.05), duration: 0.4 });
}

$('[data-odo-form]').addEventListener('submit', (e) => {
  e.preventDefault();
  store.updateOdometer($('[data-odo-input]').value);
  toast('Odometer updated');
  renderGarage(store.current());
});

/* ---------------- Warranty / history / help ---------------- */
function renderWarranty(v) {
  const rows = store.warranty(v);
  $('[data-warranty]').innerHTML = `<div class="warranty-rows">${rows.map((w) => `
    <div class="w-row"><b>${esc(w.label)}</b><span class="pill ${w.active ? 'ok' : 'no'}">${w.active ? 'Active' : 'Ended'}</span>
      <span class="bar" aria-hidden="true"><span style="transform:scaleX(${w.used.toFixed(3)})"></span></span>
      <span class="meta"><span>${store.fmtDate(w.start)} to ${store.fmtDate(w.end)}</span><span>Limit ${w.limit}</span><span>${w.usedText}</span><span>${w.daysLeft} days left</span></span>
    </div>`).join('')}</div>
    <div class="exclusions"><h2>Not covered</h2><ul>${warrantyTerms.exclusions.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div class="w-actions"><button class="btn btn-ghost btn-small" data-ask-w="Is my battery covered?">Is my battery covered?</button><button class="btn btn-ghost btn-small" data-ask-w="Are my tyres covered under warranty?">Are tyres covered?</button></div>`;
  $$('[data-ask-w]').forEach((b) => b.addEventListener('click', () => raksh?.ask(b.dataset.askW)));
}

function renderHistory(v) {
  const up = store.upcoming(v.vin).map((b) => `<li class="is-upcoming"><span class="t-date">${store.fmtDate(b.date)} · booked</span><b>${esc(b.typeName)}</b><p>${esc(b.centreName)}, ${b.slot}</p></li>`);
  const done = store.vehicleHistory(v.vin).map((h) => `<li><span class="t-date">${store.fmtDate(h.date)} · ${h.km.toLocaleString('en-IN')} km</span><b>${esc(h.type)}</b><p>${esc(h.notes)} <span class="muted">(${esc(centres.find((c) => c.id === h.centre)?.city || h.centre)})</span></p></li>`);
  $('[data-history]').innerHTML = [...up, ...done].join('') || '<li><b>No records yet</b></li>';
}

$('[data-schedule]').innerHTML = `<table class="schedule"><thead><tr><th>When</th><th>What</th></tr></thead><tbody>
  <tr><td>Every ride</td><td>Tyre pressure 5 psi, kill switches, brake pedal feel, chain free play 25 to 30 mm</td></tr>
  <tr><td>Weekly</td><td>Rinse mud from suspension and brakes (no pressure washer on connectors), lubricate chain</td></tr>
  <tr><td>${maintenance.periodicKm.toLocaleString('en-IN')} km / ${maintenance.periodicMonths} mo</td><td>Periodic service at a centre: brakes, suspension, chain, torque checks, firmware</td></tr>
  <tr><td>${maintenance.batteryCheckMonths} months</td><td>Battery health check: cell balance, insulation test, state-of-health report</td></tr>
  <tr><td>Storage</td><td>Keep the pack between 40% and 70% if parked longer than two weeks</td></tr></tbody></table>`;
$('[data-guides]').innerHTML = troubleshooting.map((g) => `<details><summary>${esc(g.title)}</summary><div class="acc-body"><ol>${g.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p>${esc(g.escalate)}</p></div></details>`).join('');
$('[data-faq]').innerHTML = faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><div class="acc-body"><p>${esc(a)}</p></div></details>`).join('');
$('[data-docs]').innerHTML = [['Owner’s manual', 'PDF · 4.2 MB'], ['Warranty card and terms', 'PDF · 0.6 MB'], ['Charging guide', 'PDF · 1.1 MB'], ['Accessory fitment guide', 'PDF · 2.3 MB']]
  .map(([t, m]) => `<li>${t}<span>${m}</span></li>`).join('');

/* ---------------- Tabs with a sliding ink bar ---------------- */
function moveInk(btn, instant) {
  const ink = $('.tab-ink');
  const props = { x: btn.offsetLeft, width: btn.offsetWidth };
  if (instant || reduce) { ink.style.transform = `translateX(${props.x}px)`; ink.style.width = props.width + 'px'; return; }
  animate(ink, { x: props.x, width: props.width }, { duration: 0.45, ease: [0.22, 1, 0.36, 1] });
}
function selectTab(name) {
  $$('[data-tab]').forEach((b) => {
    const on = b.dataset.tab === name;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    $('#' + b.getAttribute('aria-controls')).hidden = !on;
    if (on) moveInk(b);
  });
  const panel = $(`#tab-${name}`);
  if (!reduce) animate(panel, { opacity: [0, 1], y: [8, 0] }, { duration: 0.35 });
}
$$('[data-tab]').forEach((b) => b.addEventListener('click', () => selectTab(b.dataset.tab)));
$('[data-tabs]').addEventListener('keydown', (e) => {
  const tabs = $$('[data-tab]');
  const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
  const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
  if (n === null) return;
  const t = tabs[(n + tabs.length) % tabs.length];
  selectTab(t.dataset.tab);
  t.focus();
});
addEventListener('resize', () => { const b = $('[data-tab][aria-selected="true"]'); if (b) moveInk(b, true); });

show();
requestAnimationFrame(() => { const b = $('[data-tab][aria-selected="true"]'); if (b && b.offsetWidth) moveInk(b, true); });
