/*
 * E-Falcon site data. Every figure shown on the site comes from this file.
 *
 * Status of each figure:
 *   TEAM    given by the team (keep)
 *   CAD     measured from the team's Blender/CAD model (keep)
 *   PLACEHOLDER  realistic stand-in, the team must confirm or replace before the pitch
 *
 * Search for "PLACEHOLDER" to find everything that still needs a real number.
 */

export const brand = {
  product: 'E-Falcon',
  maker: 'eBAJA Team, Anna University', // PLACEHOLDER: final team / company name
  tagline: 'Electric all-terrain, engineered to work.',
  year: 2027,
  supportPhone: '+91 44 0000 0000', // PLACEHOLDER
  whatsapp: '+91 90000 00000', // PLACEHOLDER
  email: 'support@e-falcon.example', // PLACEHOLDER
};

export const price = {
  exShowroom: 450000, // PLACEHOLDER: ex-showroom price in INR
  currency: 'INR',
  emiFrom: 9800, // PLACEHOLDER: monthly EMI shown on variants
};

export const performance = [
  { key: 'accel', value: 2, unit: 's', label: '0 to 40 km/h', note: 'Full torque from standstill', source: 'TEAM' },
  { key: 'grade', value: 45, unit: '°', label: 'Gradeability', note: 'Climbs what tractors avoid', source: 'TEAM' },
  { key: 'tow', value: 2, unit: 't', label: 'Towing capacity', note: 'Trailer, plough or cart', source: 'TEAM' },
  { key: 'payload', value: 100, unit: 'kg', label: 'Payload', note: 'Rack and hitch rated', source: 'TEAM' },
];

export const specSheet = [
  {
    group: 'Powertrain',
    rows: [
      ['Motor', 'BLDC, 5 kW continuous', 'PLACEHOLDER'],
      ['Controller', '5 kW, field-oriented control', 'CAD'],
      ['Battery', '48 V LFP, 4.8 kWh, swappable cage', 'PLACEHOLDER'],
      ['Charging', '0 to 80% in 2.5 h, 15 A socket', 'PLACEHOLDER'],
      ['Drive', 'Two-stage reduction gearbox, chain final drive', 'CAD'],
    ],
  },
  {
    group: 'Performance',
    rows: [
      ['0 to 40 km/h', '2 s', 'TEAM'],
      ['Top speed', '55 km/h (governed)', 'PLACEHOLDER'],
      ['Range', '70 km mixed terrain', 'PLACEHOLDER'],
      ['Gradeability', '45°', 'TEAM'],
      ['Towing', '2,000 kg', 'TEAM'],
      ['Payload', '100 kg', 'TEAM'],
    ],
  },
  {
    group: 'Chassis',
    rows: [
      ['Frame', 'Steel tube roll cage, single seat', 'CAD'],
      ['Front suspension', 'Double wishbone, AFCO coil-over dampers', 'CAD'],
      ['Rear suspension', 'Trailing arm, Fox Float 3 Evol air shocks', 'CAD'],
      ['Brakes', 'KBX hydraulic callipers, inboard rear disc', 'CAD'],
      ['Tyres', 'Carlisle AT489, 23 x 7-10', 'CAD'],
      ['Wheelbase', '1,280 mm', 'CAD'],
      ['Track (front / rear)', '1,248 / 1,220 mm', 'CAD'],
      ['Kerb weight', '230 kg', 'PLACEHOLDER'],
    ],
  },
  {
    group: 'Safety and electronics',
    rows: [
      ['Isolation', 'Main contactor, emergency kill switches, TSAL', 'CAD'],
      ['Data', 'On-board DAQ and telemetry for RAKSH diagnostics', 'CAD'],
      ['Fire safety', 'On-board extinguisher', 'CAD'],
      ['Ingress', 'IP67 electronics enclosures', 'CAD'],
    ],
  },
];

/* Callouts placed on the 3D model during the scroll story. anchor = node name in efalcon.glb */
export const callouts = {
  performance: [
    { anchor: 'anchor_motor', title: '0 to 40 km/h in 2 s', body: 'Instant electric torque through a two-stage gearbox.' },
    { anchor: 'wheel_FL', title: '45° gradeability', body: 'Carlisle AT489 tyres and a low centre of mass.' },
    { anchor: 'anchor_gearbox', title: '2 t towing', body: 'Rated hitch for trailers, ploughs and carts.' },
    { anchor: 'anchor_seat', title: '100 kg payload', body: 'Rack, toolbox or patrol kit behind the cage.' },
  ],
  powertrain: [
    { anchor: 'anchor_battery', title: 'Battery pack', body: 'LFP cells in a protected cage. Swappable in minutes.' },
    { anchor: 'anchor_controller', title: '5 kW controller', body: 'Sealed IP67 enclosure, logs every fault for RAKSH.' },
    { anchor: 'anchor_shock_front', title: 'AFCO dampers', body: 'Coil-over front suspension, tuned for ruts and stones.' },
    { anchor: 'anchor_brake', title: 'KBX brakes', body: 'Hydraulic callipers front and inboard rear.' },
  ],
};

export const variants = [
  {
    id: 'farm',
    name: 'E-Falcon Field',
    segment: 'Farms and plantations',
    pitch: 'Tows a two-tonne trailer between plots, carries sprayers and sacks, and charges from the pump-house socket.',
    kit: ['Rated tow hitch and trailer wiring', 'Rear cargo rack, 100 kg', 'Sprayer and tool mounts', 'Mud guards'],
    price: 450000, // PLACEHOLDER
    share: 45, // PLACEHOLDER: % of annual units
  },
  {
    id: 'trail',
    name: 'E-Falcon Trail',
    segment: 'Adventure tourism parks',
    pitch: 'Quiet, zero-emission rides that guests can drive themselves. Fleet telematics shows every vehicle and every lap.',
    kit: ['Fleet telematics and geofence', 'Speed limiter modes', 'Five-point harness and guards', 'Fast-swap battery service'],
    price: 485000, // PLACEHOLDER
    share: 35, // PLACEHOLDER
  },
  {
    id: 'patrol',
    name: 'E-Falcon Patrol',
    segment: 'Security, forest and estate patrol',
    pitch: 'Silent approach, low heat signature, and a light bar that runs all night from the main pack.',
    kit: ['LED light bar and siren', 'Radio and comms mount', 'Stealth mode (lights and sound off)', 'Front bush guard'],
    price: 520000, // PLACEHOLDER
    share: 20, // PLACEHOLDER
  },
];

/* Business case. All PLACEHOLDER except the 4,000 units target (event brief). */
export const business = {
  unitsTarget: 4000,
  ramp: [
    { year: 'FY28', units: 600 },
    { year: 'FY29', units: 1800 },
    { year: 'FY30', units: 3200 },
    { year: 'FY31', units: 4000 },
  ],
  market: [
    { label: 'Total addressable', value: '₹6,800 Cr', note: 'Indian off-road utility and leisure vehicles' },
    { label: 'Serviceable', value: '₹1,150 Cr', note: 'Electric single-seat ATV demand, South India' },
    { label: 'Obtainable by FY31', value: '₹185 Cr', note: '4,000 units a year at blended price' },
  ],
  channels: [
    { name: 'Dealer network', share: 50, detail: '12 dealers across Tamil Nadu, each with a service bay' },
    { name: 'B2B fleet', share: 35, detail: 'Direct sales to farms, resorts and patrol agencies' },
    { name: 'Direct online', share: 15, detail: 'Book online, test ride at the nearest dealer' },
  ],
  unitEconomics: [
    { label: 'Bill of materials', value: 238000 },
    { label: 'Assembly and QC', value: 31000 },
    { label: 'Warranty reserve', value: 14000 },
    { label: 'Dealer margin', value: 45000 },
    { label: 'Contribution', value: 122000 },
  ],
  ask: {
    amount: '₹24 Cr',
    equity: '18%',
    use: [
      { label: 'Assembly plant and tooling', pct: 42 },
      { label: 'Dealer and service network', pct: 23 },
      { label: 'Working capital', pct: 20 },
      { label: 'Certification and R&D', pct: 15 },
    ],
    breakEven: 'Month 30',
    payback: '4.2 years',
    irr: '31%',
  },
};

/* Service network, Tamil Nadu first. lat/lng used for the network plot and nearest-centre logic. */
export const centres = [
  { id: 'CHN', city: 'Chennai', name: 'E-Falcon Chennai (Guindy)', type: 'Flagship dealer and service', lat: 13.0067, lng: 80.2206, phone: '+91 44 0000 0101' },
  { id: 'CBE', city: 'Coimbatore', name: 'E-Falcon Coimbatore', type: 'Dealer and service', lat: 11.0168, lng: 76.9558, phone: '+91 422 000 0102' },
  { id: 'MDU', city: 'Madurai', name: 'E-Falcon Madurai', type: 'Dealer and service', lat: 9.9252, lng: 78.1198, phone: '+91 452 000 0103' },
  { id: 'TRY', city: 'Tiruchirappalli', name: 'E-Falcon Trichy', type: 'Dealer and service', lat: 10.7905, lng: 78.7047, phone: '+91 431 000 0104' },
  { id: 'SLM', city: 'Salem', name: 'E-Falcon Salem', type: 'Dealer and service', lat: 11.6643, lng: 78.146, phone: '+91 427 000 0105' },
  { id: 'TEN', city: 'Tirunelveli', name: 'E-Falcon Tirunelveli', type: 'Service point', lat: 8.7139, lng: 77.7567, phone: '+91 462 000 0106' },
  { id: 'ERD', city: 'Erode', name: 'E-Falcon Erode', type: 'Service point', lat: 11.341, lng: 77.7172, phone: '+91 424 000 0107' },
  { id: 'VLR', city: 'Vellore', name: 'E-Falcon Vellore', type: 'Dealer and service', lat: 12.9165, lng: 79.1325, phone: '+91 416 000 0108' },
  { id: 'TNJ', city: 'Thanjavur', name: 'E-Falcon Thanjavur', type: 'Service point', lat: 10.787, lng: 79.1378, phone: '+91 4362 000 109' },
  { id: 'HSR', city: 'Hosur', name: 'E-Falcon Hosur', type: 'Dealer and service', lat: 12.7409, lng: 77.8253, phone: '+91 4344 000 110' },
  { id: 'OTY', city: 'Ooty', name: 'E-Falcon Nilgiris', type: 'Dealer and service', lat: 11.4102, lng: 76.695, phone: '+91 423 000 0111' },
  { id: 'KNY', city: 'Nagercoil', name: 'E-Falcon Kanyakumari', type: 'Dealer and service', lat: 8.1833, lng: 77.4119, phone: '+91 4652 000 112' },
];

export const serviceTypes = [
  { id: 'periodic', name: 'Periodic service', duration: '2 h', detail: 'Every 1,500 km or 6 months. Brakes, suspension, chain, torque checks, software update.' },
  { id: 'battery', name: 'Battery health check', duration: '45 min', detail: 'Cell balance, insulation test, connector torque, state-of-health report.' },
  { id: 'repair', name: 'Repair or diagnosis', duration: 'Varies', detail: 'Something wrong? Describe it and the centre will diagnose from the DAQ log.' },
  { id: 'pdi', name: 'Accessory fitment', duration: '1 h', detail: 'Hitch, rack, light bar or telematics installation.' },
];

export const slots = ['09:30', '11:00', '12:30', '14:30', '16:00', '17:30'];

export const warrantyTerms = {
  vehicle: { years: 2, km: 20000, label: 'Vehicle (chassis, suspension, brakes, wiring)' }, // PLACEHOLDER
  powertrain: { years: 3, km: 30000, label: 'Motor, controller and gearbox' }, // PLACEHOLDER
  battery: { years: 3, cycles: 1500, label: 'Battery pack (above 70% health)' }, // PLACEHOLDER
  exclusions: [
    'Competition or racing use',
    'Water ingress beyond the IP67 rating (submerging the vehicle)',
    'Unauthorised modifications or non-genuine parts',
    'Wear parts: tyres, brake pads, chain and sprockets, seat cushion',
    'Accident or impact damage',
    'Charging with a non-approved charger',
  ],
};

export const maintenance = {
  periodicKm: 1500,
  periodicMonths: 6,
  batteryCheckMonths: 12,
};

export const rakshInfo = {
  languages: ['English', 'தமிழ்', 'हिन्दी'],
  channels: ['Website chat', 'WhatsApp'],
  annualCost: '₹1.1 lakh a year (hosting plus LLM usage at 4,000 owners)', // PLACEHOLDER
  metrics: ['Resolution rate', 'Booking conversion', 'Handover rate'],
};
