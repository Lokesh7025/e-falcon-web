/* RAKSH tools. The model asks for them by name; they run here against the owner's record. */
import * as store from './store.js';
import { serviceTypes } from '../config.js';

export const tools = {
  get_vehicle_status() {
    const v = store.current();
    if (!v) return { error: 'Owner not signed in' };
    const n = store.nextService(v);
    return {
      model: v.model, model_code: v.modelCode, vin: v.vin, serial: v.serial,
      motor_no: v.motorNo, battery_no: v.batteryNo,
      purchased: store.fmtDate(v.purchaseDate), age: store.age(v.purchaseDate).text,
      odometer_km: v.odometerKm, battery_health_pct: v.batteryHealth, charge_cycles: v.chargeCycles,
      home_centre: store.homeCentre(v).id,
      next_service: { due_at_km: n.dueKm, due_by: store.fmtDate(n.dueDate), km_left: n.kmLeft, days_left: n.daysLeft, overdue: n.overdue },
      battery_check_due: store.fmtDate(n.batteryCheckDue),
      warranty: store.warranty(v).map((w) => ({ part: w.label, active: w.active, until: store.fmtDate(w.end), limit: w.limit, usage: w.usedText })),
    };
  },
  check_warranty({ component }) {
    const v = store.current();
    return v ? store.warrantyFor(v, component) : { error: 'Owner not signed in' };
  },
  list_service_centres({ city } = {}) {
    const v = store.current();
    return store.centresNear(city || v?.dealer).slice(0, 6).map((c) => ({ id: c.id, name: c.name, city: c.city, type: c.type, approx_km: c.km, phone: c.phone }));
  },
  get_available_slots({ centre_id, date }) {
    const s = store.slotsFor(String(centre_id).toUpperCase(), date);
    if (s.closed) return { centre_id, date, closed: true, reason: s.reason, next_free: store.nextFreeSlot(String(centre_id).toUpperCase(), date) };
    return { centre_id, date, free: s.slots.filter((x) => x.free).map((x) => x.time), taken: s.slots.filter((x) => !x.free).map((x) => x.time) };
  },
  book_service(args) { return store.book(args); },
  list_bookings() {
    const v = store.current();
    return v ? store.upcoming(v.vin).map((b) => ({ id: b.id, type: b.typeName, centre: b.centreName, date: b.date, slot: b.slot })) : [];
  },
  reschedule_booking({ booking_id, date, slot }) { return store.reschedule(booking_id, date, slot); },
  cancel_booking({ booking_id }) { return store.cancel(booking_id); },
  escalate_to_human({ reason, severity }) {
    const t = store.openTicket({ reason, severity });
    return { ticket: t.id, severity: t.severity, agent_callback: t.eta, phone: '+91 44 0000 0000' };
  },
};

export const serviceTypeName = (id) => serviceTypes.find((t) => t.id === id)?.name || id;
