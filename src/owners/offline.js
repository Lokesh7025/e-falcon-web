/*
 * RAKSH offline mode: a rule-based assistant over the same knowledge base and tools.
 * Used when there is no internet at the event, no API key, or the live model is rate-limited.
 */
import { troubleshooting, faq } from '../data/knowledge.js';
import { performance, specSheet, variants, price, serviceTypes } from '../config.js';
import * as store from './store.js';
import { tools } from './tools.js';

let pending = null; // a booking proposal waiting for "yes"

const has = (t, re) => re.test(t);
const lakh = (n) => '₹' + (n / 100000).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' lakh';
const spec = (k) => specSheet.flatMap((g) => g.rows).find(([name]) => name.toLowerCase() === k.toLowerCase())?.[1];

function detectService(t) {
  if (has(t, /battery|cell|charg/)) return 'battery';
  if (has(t, /repair|fix|diagnos|problem|fault|noise|broken/)) return 'repair';
  if (has(t, /accessor|hitch|rack|light bar|fitment|install/)) return 'pdi';
  if (has(t, /service|periodic|maintenance|check.?up/)) return 'periodic';
  return null;
}

function propose(type, v, notes = '') {
  const c = store.homeCentre(v);
  const slot = store.nextFreeSlot(c.id);
  if (!slot) return { text: `I could not find a free slot at ${c.name} in the next three weeks. Let me connect you to the centre.`, chips: ['Talk to a person'] };
  pending = { service_type: type, centre_id: c.id, date: slot.date, slot: slot.slot, notes };
  const name = serviceTypes.find((s) => s.id === type).name;
  return {
    text: `The next free slot for a ${name.toLowerCase()} at ${c.name} is ${store.fmtDate(slot.date)} at ${slot.slot}. Shall I book it?`,
    chips: ['Yes, book it', 'No, I will pick a time'],
  };
}

export function offlineReply(input) {
  const t = input.toLowerCase();
  const v = store.current();

  if (pending && has(t, /^(yes|yeah|ok|okay|confirm|book it|sure|haan|ஆம்)/)) {
    const res = tools.book_service(pending);
    pending = null;
    if (!res.ok) return { text: `That slot was just taken: ${res.error}. Use the booking form to pick another.` };
    return { text: `Booked. Reference ${res.booking.id}. The centre will send a reminder the day before.`, cards: [{ type: 'booking', data: res.booking }] };
  }
  if (pending && has(t, /^(no|nope|later|pick)/)) {
    pending = null;
    return { text: 'No problem. The booking form on the Service tab shows every free slot. Pick one there, or tell me a date.' };
  }

  if (has(t, /^(hi|hello|hey|vanakkam|namaste)\b/)) {
    return { text: `Hello${v ? ' ' + v.owner.name.split(' ')[0] : ''}. I am RAKSH. I can troubleshoot your E-Falcon, tell you when it is due for service, book a slot, check warranty, or connect you to a person.`, chips: ['When is my next service?', 'Vehicle won’t start'] };
  }

  if (has(t, /human|person|agent|call me|talk to (some|a)/)) {
    const r = tools.escalate_to_human({ reason: input, severity: 'normal' });
    return { text: `I have asked a service agent to call you ${r.agent_callback}.`, cards: [{ type: 'handover', data: r }] };
  }

  const guide = troubleshooting.find((g) => g.match.test(input));
  if (guide) {
    return {
      text: `${guide.title}. Try these in order:\n` + guide.steps.map((s, i) => `${i + 1}. ${s}`).join('\n') + `\n\n${guide.escalate}`,
      chips: ['Book a repair visit', 'Talk to a person'],
    };
  }

  if (has(t, /cancel/)) {
    const list = tools.list_bookings();
    if (!list.length) return { text: 'You have no upcoming bookings to cancel.' };
    const r = tools.cancel_booking({ booking_id: list[0].id });
    return { text: r.ok ? `Cancelled ${list[0].type} on ${store.fmtDate(list[0].date)} at ${list[0].slot} (${list[0].id}).` : r.error };
  }
  if (has(t, /reschedul|move my|change my (booking|slot)/)) {
    const list = tools.list_bookings();
    if (!list.length) return { text: 'You have no upcoming bookings. Want me to book one?', chips: ['Book a periodic service'] };
    return { text: `Your booking ${list[0].id} is on ${store.fmtDate(list[0].date)} at ${list[0].slot}. Use Reschedule on the Service tab to pick a new time, or tell me a date when I am online.` };
  }

  if (has(t, /book|schedule|appointment|slot/)) {
    const type = detectService(t) || 'periodic';
    return v ? propose(type, v, input) : { text: 'Please sign in first so I can book for your vehicle.' };
  }

  if (has(t, /next service|service due|when.*service|maintenance|due for/)) {
    const s = tools.get_vehicle_status();
    const n = s.next_service;
    return {
      text: n.overdue
        ? `Your periodic service is overdue (due at ${n.due_at_km.toLocaleString('en-IN')} km or ${n.due_by}). Please book soon.`
        : `Next periodic service is due at ${n.due_at_km.toLocaleString('en-IN')} km or by ${n.due_by}, whichever comes first. That is ${n.km_left.toLocaleString('en-IN')} km or ${n.days_left} days from now. Battery health check due ${s.battery_check_due}.`,
      chips: ['Book a periodic service'],
    };
  }

  if (has(t, /warrant|covered|cover|guarantee/)) {
    const comp = (t.match(/motor|controller|gearbox|battery|pack|charger|frame|chassis|suspension|shock|brake|wiring|tyre|tire|pad|chain|seat|light/) || ['vehicle'])[0];
    const w = tools.check_warranty({ component: comp });
    return { text: `${comp[0].toUpperCase() + comp.slice(1)}: ${w.reason}`, cards: [{ type: 'warranty', data: w }] };
  }

  if (has(t, /dealer|centre|center|nearest|where/)) {
    const list = tools.list_service_centres({});
    return { text: 'Nearest centres to you:\n' + list.slice(0, 4).map((c) => `${c.name}, ${c.type.toLowerCase()} (about ${c.approx_km} km), ${c.phone}`).join('\n') };
  }

  if (has(t, /range|top speed|speed|torque|power|motor|battery capacity|kwh|charge time|charging|tow|payload|grade|climb|spec|weight/)) {
    const lines = [
      ...performance.map((p) => `${p.label}: ${p.value}${p.unit === '°' ? '°' : ' ' + p.unit}`),
      `Range: ${spec('Range')}`, `Top speed: ${spec('Top speed')}`, `Battery: ${spec('Battery')}`, `Charging: ${spec('Charging')}`,
    ];
    return { text: 'E-Falcon key figures:\n' + lines.join('\n') };
  }

  if (has(t, /price|cost|how much|emi|variant|model/)) {
    return { text: `Ex-showroom from ${lakh(price.exShowroom)}.\n` + variants.map((x) => `${x.name} for ${x.segment.toLowerCase()}: ${lakh(x.price)}`).join('\n') };
  }

  const f = faq.find(([q]) => q.toLowerCase().split(/\W+/).filter((w) => w.length > 3).some((w) => t.includes(w)));
  if (f) return { text: f[1] };

  return {
    text: 'I can help with troubleshooting, your next service, booking, warranty and product questions. In offline mode I understand English only; Tamil and Hindi work when I am online.',
    chips: ['Vehicle won’t start', 'When is my next service?', 'Is my motor covered?', 'Talk to a person'],
  };
}
