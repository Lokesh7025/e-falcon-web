/*
 * RAKSH knowledge base. RAKSH answers only from this text plus the owner's vehicle record.
 * In production this becomes a retrieval index over the full owner's manual, service bulletins
 * and warranty documents; the named knowledge-base owner updates it after every change.
 */
import { brand, specSheet, performance, variants, warrantyTerms, maintenance, serviceTypes, centres, price } from '../config.js';

const inr = (n) => '₹' + n.toLocaleString('en-IN');

export const troubleshooting = [
  {
    id: 'no-start',
    match: /(won'?t|wont|not|doesn'?t|does not|can'?t|cannot)\s*(start|turn on|power|move|run)|no power|dead|not starting/i,
    title: 'Vehicle will not start or move',
    steps: [
      'Check both emergency kill switches (dash and rear) are pulled out to RUN.',
      'Turn the key to ON and look at the dash: if it stays dark, the main contactor is not closing. Check the battery isolator under the seat is ON.',
      'Check state of charge on the dash. Below 5% the controller blocks drive to protect the cells. Charge for 20 minutes and retry.',
      'Press the brake pedal fully while selecting Forward. The drive interlock needs brake on, throttle released.',
      'Listen for a click from the contactor when you turn the key. Click but no drive: note any fault code on the dash.',
    ],
    escalate: 'If the dash shows a fault code beginning with C or B, or nothing changes after these steps, book a Repair or diagnosis visit. The centre reads the DAQ log before you arrive.',
  },
  {
    id: 'range',
    match: /range (drop|low|less|reduced)|battery (drain|drops|low quickly)|not charging|charge (slow|stuck)/i,
    title: 'Low range or charging trouble',
    steps: [
      'Tyre pressure: 5 psi front and rear for mixed terrain. Low pressure costs up to 15% range.',
      'Check the chain tension (25 to 30 mm free play). A tight chain drags the motor.',
      'Use only the supplied charger on a 15 A earthed socket. If the charger LED blinks red, the socket earth is faulty.',
      'Very hot or cold packs charge slowly by design. Let the vehicle rest 30 minutes after hard use.',
    ],
    escalate: 'If range is still more than 20% below normal, book a Battery health check.',
  },
  {
    id: 'noise',
    match: /noise|grinding|clunk|knock|rattle|squeal|vibration/i,
    title: 'Unusual noise or vibration',
    steps: [
      'Squeal when braking: pads may be worn or contaminated with mud. Rinse the callipers with low-pressure water.',
      'Clunk over bumps: check the shock mounting bolts and wishbone ball joints for play.',
      'Grinding under drive: check the chain and sprockets for stones or damaged teeth.',
      'Vibration at speed: look for mud packed inside the rims or a damaged tyre.',
    ],
    escalate: 'Any noise from the gearbox or motor area needs a Repair or diagnosis visit. Avoid towing until checked.',
  },
  {
    id: 'brakes',
    match: /brake|stopping|spongy|pedal (soft|sinks)/i,
    title: 'Brake problems',
    steps: [
      'Spongy pedal: check the master cylinder fluid level (DOT 4) behind the front panel.',
      'Pulling to one side: clean mud from the callipers and check pad wear.',
    ],
    escalate: 'Do not drive with a soft or sinking brake pedal. Request a pickup or a Repair visit.',
  },
  {
    id: 'water',
    match: /water|wet|flood|river|wash(ed|ing)?/i,
    title: 'After water crossing or washing',
    steps: [
      'Electronics are in IP67 enclosures, safe for splashes and water up to the hub centre.',
      'After deep water, drive slowly and press the brakes lightly to dry the discs.',
      'Never use a pressure washer directly on connectors, the charge port or the motor.',
    ],
    escalate: 'If the vehicle was submerged above the seat base, do not switch on. Request a human agent.',
  },
];

export const safetyPattern = /smok|fire|flame|burn(ing)? smell|melt|swell|swollen|bulg|spark|electric shock|shocked me|hissing|leak(ing)? from battery|explo/i;

export const safetyAdvice = [
  'Stop the vehicle, turn the key OFF and press an emergency kill switch.',
  'Get yourself and others at least 10 metres away. Do not open the battery cage.',
  'If there is fire, use the on-board extinguisher only if it is small and safe to do so, then call 101.',
  'Do not try to charge or drive the vehicle again.',
];

export function productFacts() {
  const perf = performance.map((p) => `${p.label}: ${p.value}${p.unit === '°' ? '°' : ' ' + p.unit}`).join('; ');
  const sheet = specSheet
    .map((g) => `${g.group}: ` + g.rows.map(([k, v]) => `${k} ${v}`).join('; '))
    .join('\n');
  const vars = variants.map((v) => `${v.name} for ${v.segment}, from ${inr(v.price)}: ${v.kit.join(', ')}`).join('\n');
  return `Performance: ${perf}\n${sheet}\nVariants:\n${vars}\nBase ex-showroom price ${inr(price.exShowroom)}.`;
}

export function warrantyText() {
  const t = warrantyTerms;
  return [
    `${t.vehicle.label}: ${t.vehicle.years} years or ${t.vehicle.km.toLocaleString('en-IN')} km, whichever first.`,
    `${t.powertrain.label}: ${t.powertrain.years} years or ${t.powertrain.km.toLocaleString('en-IN')} km.`,
    `${t.battery.label}: ${t.battery.years} years or ${t.battery.cycles} cycles.`,
    `Not covered: ${t.exclusions.join('; ')}.`,
    'Warranty is checked by VIN. Repairs under warranty are free at any E-Falcon centre.',
  ].join('\n');
}

export function maintenanceText() {
  return [
    `Periodic service every ${maintenance.periodicKm.toLocaleString('en-IN')} km or ${maintenance.periodicMonths} months, whichever first.`,
    `Battery health check every ${maintenance.batteryCheckMonths} months.`,
    'Owner checks before each ride: tyre pressure 5 psi, kill switches, brake pedal feel, chain free play 25 to 30 mm, no loose cables.',
    'Weekly: rinse mud from suspension and brakes (no pressure washer on connectors), lubricate the chain.',
    'Store the pack between 40% and 70% charge if parked for more than two weeks.',
    'Service types: ' + serviceTypes.map((s) => `${s.name} (${s.duration}): ${s.detail}`).join(' '),
  ].join('\n');
}

export const faq = [
  ['Can I charge at home?', 'Yes. Any earthed 15 A socket with the supplied charger. 0 to 80% takes about 2.5 hours.'],
  ['Is it road legal?', 'No. The E-Falcon is an off-road vehicle for farms, parks and private estates.'],
  ['Can a 16-year-old drive it?', 'In tourism parks with the speed limiter mode and supervision, as per park rules. Owners must follow local law.'],
  ['How do I swap the battery?', 'Only at an E-Falcon centre or by a trained fleet technician. The cage uses a spring-handle latch and keyed connector.'],
  ['What does RAKSH do with my data?', 'RAKSH reads your vehicle record and service history to answer you. Chats are used only to improve support.'],
];

/*
 * Knowledge sections with retrieval keywords. RAKSH sends the model only the sections that match
 * the conversation (retrieval-augmented generation in its simplest form), which keeps each request
 * small enough for the free-tier token budget. Production swaps this for an embedding index.
 */
export function knowledgeSections() {
  return [
    { id: 'product', keys: /range|speed|torque|power|motor|battery|kwh|charg|tow|payload|grade|climb|spec|weight|price|cost|variant|model|field|trail|patrol|tyre|suspension|brake|compare/i, text: '## Product facts\n' + productFacts() },
    { id: 'warranty', keys: /warrant|cover|guarantee|claim|free repair|exclu/i, text: '## Warranty\n' + warrantyText() },
    { id: 'maintenance', keys: /service|maint|due|schedul|book|slot|check|wash|clean|store|storage|pressure|chain|lubric/i, text: '## Maintenance\n' + maintenanceText() },
    ...troubleshooting.map((t) => ({ id: 'ts-' + t.id, keys: t.match, text: `## ${t.title}\n` + t.steps.map((x, n) => `${n + 1}. ${x}`).join('\n') + `\nIf unresolved: ${t.escalate}` })),
    { id: 'safety', keys: safetyPattern, text: '## Safety (smoke, fire, swelling, sparks, burning smell)\n' + safetyAdvice.join(' ') + ' Then hand over to a human agent immediately.' },
    { id: 'centres', keys: /centre|center|dealer|near|where|city|book|slot|schedul/i, text: '## Service centres (Tamil Nadu)\n' + centres.map((c) => `${c.id}: ${c.name}, ${c.city} (${c.type})`).join('\n') },
    { id: 'faq', keys: /home|road|legal|age|old|swap|data|privacy|license/i, text: '## FAQ\n' + faq.map(([q, a]) => `Q: ${q} A: ${a}`).join('\n') },
  ];
}

/** Sections relevant to the query text; falls back to a short overview when nothing matches. */
export function retrieve(query, max = 4) {
  const q = String(query || '');
  const hits = knowledgeSections().filter((sct) => sct.keys.test(q)).slice(0, max);
  const head = `# ${brand.product} by ${brand.maker}\nContact: phone ${brand.supportPhone}, WhatsApp ${brand.whatsapp}.`;
  const body = hits.length ? hits : knowledgeSections().filter((sct) => ['product', 'maintenance'].includes(sct.id));
  return [head, ...body.map((x) => x.text)].join('\n\n');
}

export function knowledgeBase() {
  return [`# ${brand.product} by ${brand.maker}`, ...knowledgeSections().map((x) => x.text), `## Contact\nPhone ${brand.supportPhone}, WhatsApp ${brand.whatsapp}.`].join('\n\n');
}
