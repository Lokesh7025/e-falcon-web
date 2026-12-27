/*
 * Owner data store. Demo build keeps everything in localStorage on this device.
 * Production: the same shape lives behind an API (vehicles, bookings, service records, tickets).
 */
import { centres, slots, maintenance, warrantyTerms, serviceTypes, variants } from '../config.js';

const KEY = 'efalcon.portal.v2';
const DAY = 86400000;
const listeners = new Set();

export const DEMO_VIN = 'MA9EF27A1TN000427';
export const DEMO_PHONE = '9840000427';

export const colours = [
  { id: 'synapse-blue', name: 'Synapse Blue', hex: '#2477b8' },
  { id: 'graphite', name: 'Graphite', hex: '#4a4c52' },
  { id: 'field-olive', name: 'Field Olive', hex: '#5d6b32' },
];

const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

function demoData() {
  const now = today0().getTime();
  const purchase = iso(now - 412 * DAY);
  const vin = DEMO_VIN;
  return {
    session: null,
    vehicles: [{
      vin,
      serial: 'EF27-FLD-000427',
      model: 'E-Falcon Field',
      variant: 'farm',
      modelCode: 'EF-27F',
      motorNo: 'BL5K-24-11873',
      batteryNo: 'LFP48-24-03318',
      controllerNo: 'CTL5K-24-07741',
      colour: 'synapse-blue',
      purchaseDate: purchase,
      dealer: 'CBE',
      odometerKm: 2960,
      batteryHealth: 96,
      chargeCycles: 212,
      owner: { name: 'Karthik Raman', phone: DEMO_PHONE, email: '', city: 'Coimbatore' },
    }],
    bookings: [],
    history: [
      { vin, date: purchase, km: 4, type: 'Pre-delivery inspection', centre: 'CBE', notes: 'Delivered. Owner briefing on charging and kill switches.' },
      { vin, date: iso(now - 150 * DAY), km: 1540, type: 'Periodic service', centre: 'CBE', notes: 'Chain adjusted, brake pads 70%, firmware 1.4.2.' },
      { vin, date: iso(now - 70 * DAY), km: 1985, type: 'Battery health check', centre: 'CBE', notes: 'State of health 97%. Cells balanced.' },
    ],
    tickets: [],
  };
}

let state = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.vehicles)) return s;
  } catch { /* fall through */ }
  const s = demoData();
  localStorage.setItem(KEY, JSON.stringify(s));
  return s;
}
function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn(state));
}
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export function resetDemo() { state = demoData(); save(); }

/* ---------- session ---------- */
export const normVin = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const normPhone = (p) => String(p || '').replace(/\D/g, '').slice(-10);

export function signIn(vin, phone) {
  const v = state.vehicles.find((x) => x.vin === normVin(vin));
  if (!v) return { ok: false, error: 'No vehicle with that VIN is registered. Check the VIN plate on the right side of the frame, or register below.' };
  if (normPhone(v.owner.phone) !== normPhone(phone)) return { ok: false, error: 'That phone number does not match the registered owner.' };
  state.session = { vin: v.vin };
  save();
  return { ok: true, vehicle: v };
}
export function signOut() { state.session = null; save(); }
export const current = () => (state.session ? state.vehicles.find((v) => v.vin === state.session.vin) || null : null);

export function register(data) {
  const vin = normVin(data.vin);
  const errors = {};
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) errors.vin = 'A VIN has 17 letters and numbers (no I, O or Q).';
  if (state.vehicles.some((v) => v.vin === vin)) errors.vin = 'This VIN is already registered. Sign in instead.';
  if (!data.name?.trim()) errors.name = 'Enter the owner name.';
  if (normPhone(data.phone).length !== 10) errors.phone = 'Enter a 10-digit mobile number.';
  if (!data.serial?.trim()) errors.serial = 'Enter the serial number from the warranty card.';
  if (!data.purchaseDate || new Date(data.purchaseDate) > new Date()) errors.purchaseDate = 'Enter the purchase date (not in the future).';
  if (Object.keys(errors).length) return { ok: false, errors };
  const variant = variants.find((x) => x.id === data.variant) || variants[0];
  const centre = centres.find((c) => c.id === data.centre) || centres[0];
  const v = {
    vin,
    serial: data.serial.trim().toUpperCase(),
    model: variant.name,
    variant: variant.id,
    modelCode: 'EF-27' + variant.id[0].toUpperCase(),
    motorNo: 'Pending dealer verification',
    batteryNo: 'Pending dealer verification',
    controllerNo: 'Pending dealer verification',
    colour: data.colour || 'synapse-blue',
    purchaseDate: data.purchaseDate,
    dealer: centre.id,
    odometerKm: Math.max(0, Number(data.odometer) || 0),
    batteryHealth: 100,
    chargeCycles: 0,
    owner: { name: data.name.trim(), phone: normPhone(data.phone), email: (data.email || '').trim(), city: centre.city },
  };
  state.vehicles.push(v);
  state.session = { vin };
  save();
  return { ok: true, vehicle: v };
}

export function updateOdometer(km) {
  const v = current();
  if (!v) return;
  v.odometerKm = Math.max(v.odometerKm, Math.round(Number(km) || 0));
  save();
}

/* ---------- derived facts ---------- */
export function age(dateStr) {
  const from = new Date(dateStr);
  const now = new Date();
  let months = (now.getFullYear() - from.getFullYear()) * 12 + (now.getMonth() - from.getMonth());
  if (now.getDate() < from.getDate()) months -= 1;
  months = Math.max(0, months);
  const years = Math.floor(months / 12);
  const m = months % 12;
  const days = Math.floor((now - from) / DAY);
  const text = years ? `${years} yr${years > 1 ? 's' : ''}${m ? ` ${m} mo` : ''}` : months ? `${months} mo` : `${days} day${days === 1 ? '' : 's'}`;
  return { years, months, days, text };
}

export const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };

export function vehicleHistory(vin) {
  return state.history.filter((h) => h.vin === vin).sort((a, b) => new Date(b.date) - new Date(a.date));
}

export function nextService(v) {
  const hist = vehicleHistory(v.vin);
  const lastPeriodic = hist.find((h) => /periodic|pre-delivery/i.test(h.type)) || { date: v.purchaseDate, km: 0 };
  const dueKm = lastPeriodic.km + maintenance.periodicKm;
  const dueDate = addMonths(lastPeriodic.date, maintenance.periodicMonths);
  const kmLeft = dueKm - v.odometerKm;
  const daysLeft = Math.ceil((dueDate - today0()) / DAY);
  const byKm = kmLeft / maintenance.periodicKm <= daysLeft / (maintenance.periodicMonths * 30.4);
  const lastBattery = hist.find((h) => /battery/i.test(h.type)) || { date: v.purchaseDate };
  const batteryDue = addMonths(lastBattery.date, maintenance.batteryCheckMonths);
  return {
    dueKm, dueDate: iso(dueDate), kmLeft, daysLeft,
    overdue: kmLeft <= 0 || daysLeft <= 0,
    trigger: byKm ? 'distance' : 'time',
    progress: Math.min(1, Math.max(byKm ? 1 - kmLeft / maintenance.periodicKm : 1 - daysLeft / (maintenance.periodicMonths * 30.4), 0)),
    batteryCheckDue: iso(batteryDue),
    batteryCheckDays: Math.ceil((batteryDue - today0()) / DAY),
  };
}

const COMPONENT_MAP = [
  [/motor|controller|gear|drive|inverter|powertrain/i, 'powertrain'],
  [/batt|cell|pack|charg/i, 'battery'],
  [/chassis|frame|cage|suspens|shock|damper|brake|wiring|harness|steer|wishbone|seat|light/i, 'vehicle'],
];
const WEAR = /tyre|tire|pad|chain|sprocket|cushion/i;

export function warranty(v) {
  const start = new Date(v.purchaseDate);
  return ['vehicle', 'powertrain', 'battery'].map((key) => {
    const t = warrantyTerms[key];
    const end = addMonths(start, t.years * 12);
    const timeUsed = (Date.now() - start) / (end - start);
    const kmUsed = t.km ? v.odometerKm / t.km : (v.chargeCycles || 0) / t.cycles;
    const used = Math.min(1, Math.max(timeUsed, kmUsed));
    const active = used < 1 && (key !== 'battery' || v.batteryHealth >= 70);
    return {
      key, label: t.label, start: iso(start), end: iso(end),
      limit: t.km ? `${t.km.toLocaleString('en-IN')} km` : `${t.cycles.toLocaleString('en-IN')} cycles`,
      usedText: t.km ? `${v.odometerKm.toLocaleString('en-IN')} km used` : `${v.chargeCycles} cycles used`,
      used, active,
      daysLeft: Math.max(0, Math.ceil((end - Date.now()) / DAY)),
    };
  });
}

export function warrantyFor(v, component) {
  const c = String(component || '');
  if (WEAR.test(c)) {
    return { component: c, covered: false, reason: 'Wear part. Not covered by warranty, replaced at service at parts cost.', exclusions: warrantyTerms.exclusions };
  }
  const key = (COMPONENT_MAP.find(([re]) => re.test(c)) || [null, 'vehicle'])[1];
  const w = warranty(v).find((x) => x.key === key);
  return {
    component: c || 'vehicle', covered: w.active, coverage: w.label, until: fmtDate(w.end), limit: w.limit, usage: w.usedText,
    reason: w.active ? `Covered until ${fmtDate(w.end)} or ${w.limit}, whichever comes first.` : 'Warranty for this part has ended.',
    exclusions: warrantyTerms.exclusions,
  };
}

/* ---------- centres and slots ---------- */
const dist = (a, b) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180));
export function centresNear(cityOrId) {
  const anchor = centres.find((c) => c.id === cityOrId || c.city.toLowerCase() === String(cityOrId || '').toLowerCase()) || centres[0];
  return [...centres].sort((a, b) => dist(anchor, a) - dist(anchor, b)).map((c) => ({ ...c, km: Math.round(dist(anchor, c) * 111) }));
}
export const homeCentre = (v) => centres.find((c) => c.id === v.dealer) || centres[0];

function hash(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }

export function slotsFor(centreId, date) {
  const d = new Date(date + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return { closed: true, reason: 'Invalid date', slots: [] };
  if (d < today0()) return { closed: true, reason: 'That date has passed.', slots: [] };
  if (d.getDay() === 0) return { closed: true, reason: 'Centres are closed on Sundays.', slots: [] };
  const now = new Date();
  return {
    closed: false,
    slots: slots.map((t) => {
      const taken = state.bookings.some((b) => b.status === 'confirmed' && b.centreId === centreId && b.date === date && b.slot === t);
      const busy = hash(centreId + date + t) % 100 < 38; // other customers' bookings (simulated)
      const past = d.toDateString() === now.toDateString() && t <= now.toTimeString().slice(0, 5);
      return { time: t, free: !taken && !busy && !past };
    }),
  };
}

export function nextFreeSlot(centreId, fromDate = iso(Date.now() + DAY)) {
  for (let i = 0; i < 21; i++) {
    const date = iso(new Date(fromDate).getTime() + i * DAY);
    const s = slotsFor(centreId, date);
    const free = !s.closed && s.slots.find((x) => x.free);
    if (free) return { date, slot: free.time };
  }
  return null;
}

/* ---------- bookings ---------- */
export const upcoming = (vin) => state.bookings
  .filter((b) => b.vin === vin && b.status === 'confirmed' && new Date(b.date + 'T23:59') >= today0())
  .sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));

export function book({ service_type, centre_id, date, slot, notes }) {
  const v = current();
  if (!v) return { ok: false, error: 'Not signed in' };
  const type = serviceTypes.find((t) => t.id === service_type);
  const centre = centres.find((c) => c.id === String(centre_id).toUpperCase());
  if (!type) return { ok: false, error: 'Unknown service type' };
  if (!centre) return { ok: false, error: 'Unknown centre' };
  const s = slotsFor(centre.id, date);
  if (s.closed) return { ok: false, error: s.reason };
  if (!s.slots.find((x) => x.time === slot && x.free)) return { ok: false, error: `${slot} is not free on ${fmtDate(date)}. Free: ${s.slots.filter((x) => x.free).map((x) => x.time).join(', ') || 'none'}` };
  const b = {
    id: 'SB-' + (hash(v.vin + date + slot + Date.now()) % 90000 + 10000),
    vin: v.vin, type: type.id, typeName: type.name, centreId: centre.id, centreName: centre.name,
    date, slot, notes: (notes || '').slice(0, 500), status: 'confirmed', createdAt: new Date().toISOString(),
  };
  state.bookings.push(b);
  save();
  return { ok: true, booking: b };
}

export function reschedule(id, date, slot) {
  const b = state.bookings.find((x) => x.id === id && x.status === 'confirmed');
  if (!b) return { ok: false, error: 'Booking not found' };
  b.status = 'moving';
  const s = slotsFor(b.centreId, date);
  const ok = !s.closed && s.slots.find((x) => x.time === slot && x.free);
  b.status = 'confirmed';
  if (!ok) return { ok: false, error: s.closed ? s.reason : `${slot} is not free on ${fmtDate(date)}` };
  b.date = date; b.slot = slot;
  save();
  return { ok: true, booking: b };
}

export function cancel(id) {
  const b = state.bookings.find((x) => x.id === id && x.status === 'confirmed');
  if (!b) return { ok: false, error: 'Booking not found' };
  b.status = 'cancelled';
  save();
  return { ok: true, booking: b };
}

export function openTicket({ reason, severity }) {
  const v = current();
  const t = {
    id: 'HT-' + (hash(reason + Date.now()) % 900000 + 100000),
    vin: v?.vin, reason: String(reason).slice(0, 300), severity: severity === 'safety' ? 'safety' : 'normal',
    eta: severity === 'safety' ? 'within 5 minutes' : 'within 2 working hours',
    createdAt: new Date().toISOString(),
  };
  state.tickets.push(t);
  save();
  return t;
}

export function summary(v) {
  const n = nextService(v);
  const w = warranty(v);
  const up = upcoming(v.vin);
  return [
    `Owner ${v.owner.name}, home centre ${homeCentre(v).name} (${homeCentre(v).id}), city ${v.owner.city}.`,
    `Vehicle ${v.model} (${v.modelCode}), VIN ${v.vin}, serial ${v.serial}, purchased ${fmtDate(v.purchaseDate)} (${age(v.purchaseDate).text} old), odometer ${v.odometerKm} km, battery health ${v.batteryHealth}%, ${v.chargeCycles} charge cycles.`,
    `Next periodic service due at ${n.dueKm} km or ${fmtDate(n.dueDate)} (${n.kmLeft} km / ${n.daysLeft} days left${n.overdue ? ', OVERDUE' : ''}). Battery check due ${fmtDate(n.batteryCheckDue)}.`,
    'Warranty: ' + w.map((x) => `${x.key} ${x.active ? 'active until ' + fmtDate(x.end) : 'expired'}`).join('; ') + '.',
    up.length ? 'Upcoming bookings: ' + up.map((b) => `${b.id} ${b.typeName} at ${b.centreId} on ${b.date} ${b.slot}`).join('; ') : 'No upcoming bookings.',
  ].join('\n');
}

export const getState = () => state;
