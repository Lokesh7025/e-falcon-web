import './styles/base.css';
import './styles/home.css';
import Lenis from 'lenis';
import { animate } from 'motion';
import { brand, price, performance, specSheet, callouts, variants, business, centres, rakshInfo } from './config.js';
import { gsap, ScrollTrigger, $, $$, reduceMotion, isSmall, inr, lakh, initNav, initShutter, odometer, initDimRules, toast } from './lib/ui.js';
import { createViewer } from './lib/viewer.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

/* ---------------- Smooth scroll ---------------- */
let lenis;
if (!reduceMotion) {
  lenis = new Lenis({ lerp: 0.11, anchors: { offset: -64 } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

initNav();
initShutter();

/* ---------------- Content from config ---------------- */
$('.price-from').textContent = lakh(price.exShowroom);
$('[data-maker]').textContent = `${brand.product} by ${brand.maker}. Built for BAJA SAEINDIA ${brand.year}.`;

// Performance readouts with mechanical odometers
const readouts = $('[data-readouts]');
performance.forEach((p, i) => {
  const el = document.createElement('div');
  el.className = 'readout';
  el.innerHTML = `
    <div class="readout-code">PERF-0${i + 1}</div>
    <div class="readout-value"><span class="readout-num num"></span><span class="readout-unit">${p.unit}</span></div>
    <div class="readout-label">${p.label}</div>
    <div class="readout-note">${p.note}</div>`;
  readouts.appendChild(el);
  odometer($('.readout-num', el), p.value);
});

// Spec sheet
const sheet = $('[data-sheet]');
specSheet.forEach((g, gi) => {
  const el = document.createElement('div');
  el.className = 'sheet-group';
  el.innerHTML = `<h3>${g.group}<small>SHEET ${gi + 1}/${specSheet.length}</small></h3><dl>${g.rows
    .map(([k, v]) => `<div class="sheet-row"><dt>${k}</dt><dd>${v}</dd></div>`)
    .join('')}</dl>`;
  sheet.appendChild(el);
});
if (!reduceMotion) {
  $$('.sheet-group').forEach((g) => {
    gsap.from($$('.sheet-row', g), { opacity: 0, x: -12, duration: 0.6, ease: 'power3.out', stagger: 0.04, scrollTrigger: { trigger: g, start: 'top 85%', once: true } });
  });
}

// Variants: tabs + panel with a clip-path wipe like a garage shutter
const tabs = $('[data-variant-tabs]');
const panel = $('[data-variant-panel]');
function renderVariant(v) {
  panel.innerHTML = `
    <div>
      <p class="seg">${v.segment}</p>
      <h3>${v.name}</h3>
      <p class="pitch">${v.pitch}</p>
    </div>
    <ul aria-label="Included kit">${v.kit.map((k) => `<li>${k}</li>`).join('')}</ul>
    <div class="variant-price">
      <div><div class="k">Ex-showroom from</div><div class="v">${lakh(v.price)}</div></div>
      <div><div class="k">Share of annual units</div><div class="v">${v.share}%</div></div>
      <a class="btn btn-ghost btn-small" href="#enquire" data-pick="${v.id}">Enquire about ${v.name.replace('E-Falcon ', '')}</a>
    </div>`;
  $('[data-pick]', panel).addEventListener('click', () => { $('[data-variant-select]').value = v.id; });
}
variants.forEach((v, i) => {
  const b = document.createElement('button');
  b.className = 'variant-tab';
  b.type = 'button';
  b.setAttribute('role', 'tab');
  b.setAttribute('aria-selected', String(i === 0));
  b.id = `vt-${v.id}`;
  b.innerHTML = `<span class="vt-idx">0${i + 1}</span><span class="vt-name">${v.name.replace('E-Falcon ', '')}</span><span class="vt-seg">${v.segment}</span>`;
  b.addEventListener('click', () => {
    if (b.getAttribute('aria-selected') === 'true') return;
    $$('.variant-tab', tabs).forEach((t) => t.setAttribute('aria-selected', String(t === b)));
    panel.setAttribute('aria-labelledby', b.id);
    if (reduceMotion) return renderVariant(v);
    animate(panel, { clipPath: ['inset(0 0 0 0)', 'inset(0 0 100% 0)'] }, { duration: 0.28, ease: [0.76, 0, 0.24, 1] }).then(() => {
      renderVariant(v);
      animate(panel, { clipPath: ['inset(100% 0 0 0)', 'inset(0 0 0 0)'] }, { duration: 0.45, ease: [0.22, 1, 0.36, 1] });
      animate($$('li', panel), { opacity: [0, 1], x: [-10, 0] }, { delay: (i) => 0.15 + i * 0.05, duration: 0.4 });
    });
  });
  tabs.appendChild(b);
});
renderVariant(variants[0]);
panel.setAttribute('aria-labelledby', `vt-${variants[0].id}`);

// Business: units odometer, market, ramp, channels, economics
odometer($('[data-units]'), business.unitsTarget);

const parseCr = (s) => Number(String(s).replace(/[^\d.]/g, '')) || 1;
const tam = parseCr(business.market[0].value);
$('[data-market]').innerHTML = business.market
  .map((m) => `<div class="market-row"><span class="lbl">${m.label}</span><b class="num">${m.value}</b><span class="bar"><span style="width:${Math.max(4, Math.sqrt(parseCr(m.value) / tam) * 100)}%"></span></span><span class="note">${m.note}</span></div>`)
  .join('');

(function rampChart() {
  const host = $('[data-ramp]');
  const W = 560, H = 260, pad = { l: 8, r: 8, t: 30, b: 28 };
  const max = business.unitsTarget * 1.08;
  const n = business.ramp.length;
  const bw = (W - pad.l - pad.r) / n;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Units per year: ' + business.ramp.map((r) => `${r.year} ${r.units}`).join(', ') });
  const y = (v) => H - pad.b - (v / max) * (H - pad.t - pad.b);
  svg.appendChild(svgEl('line', { x1: 0, x2: W, y1: H - pad.b, y2: H - pad.b }));
  const ty = y(business.unitsTarget);
  svg.appendChild(svgEl('line', { class: 'target-line', x1: 0, x2: W, y1: ty, y2: ty }));
  const tl = svgEl('text', { x: 4, y: ty - 8, 'text-anchor': 'start' });
  tl.textContent = `Target ${business.unitsTarget.toLocaleString('en-IN')} a year`;
  svg.appendChild(tl);
  business.ramp.forEach((r, i) => {
    const x = pad.l + i * bw + bw * 0.18;
    const w = bw * 0.64;
    const rect = svgEl('rect', { class: 'bar' + (r.units >= business.unitsTarget ? ' is-target' : ''), x, width: w, y: y(r.units), height: H - pad.b - y(r.units), rx: 1 });
    rect.style.transformBox = 'fill-box';
    rect.style.transformOrigin = 'bottom';
    svg.appendChild(rect);
    const v = svgEl('text', { class: 'val', x: x + w / 2, y: y(r.units) - 8, 'text-anchor': 'middle' });
    v.textContent = r.units.toLocaleString('en-IN');
    svg.appendChild(v);
    const lb = svgEl('text', { x: x + w / 2, y: H - 8, 'text-anchor': 'middle' });
    lb.textContent = r.year;
    svg.appendChild(lb);
  });
  host.appendChild(svg);
  if (!reduceMotion) {
    gsap.from($$('rect', svg), { scaleY: 0, duration: 1.1, ease: 'expo.out', stagger: 0.12, scrollTrigger: { trigger: host, start: 'top 80%', once: true } });
    gsap.from($$('text.val', svg), { opacity: 0, duration: 0.4, stagger: 0.12, delay: 0.5, scrollTrigger: { trigger: host, start: 'top 80%', once: true } });
  }
})();

function stack(host, items, fmt) {
  const total = items.reduce((a, b) => a + b.v, 0);
  host.innerHTML = `<div class="stack" role="img" aria-label="${items.map((i) => `${i.label} ${fmt(i.v, total)}`).join(', ')}">${items
    .map((i) => `<span style="flex:${i.v}">${i.v / total >= 0.12 ? Math.round((i.v / total) * 100) + '%' : ''}</span>`)
    .join('')}</div><ul class="legend">${items.map((i) => `<li><i></i><span>${i.label}${i.detail ? `<small>${i.detail}</small>` : ''}</span><span class="v">${fmt(i.v, total)}</span></li>`).join('')}</ul>`;
  if (!reduceMotion) gsap.from($$('.stack span', host), { scaleX: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: host, start: 'top 85%', once: true } });
}
stack($('[data-channels]'), business.channels.map((c) => ({ label: c.name, detail: c.detail, v: c.share })), (v) => `${v}%`);
stack($('[data-economics]'), business.unitEconomics.map((u) => ({ label: u.label, v: u.value })), (v) => inr(v));

// Service: RAKSH functions and network plot
const fnList = [
  ['Troubleshooting', '“Vehicle won’t start”'],
  ['Maintenance', '“When is my next service?”'],
  ['Service booking', '“Book a battery check”'],
  ['Product information', '“What’s the range?”'],
  ['Warranty', '“Is my motor covered?”'],
  ['Human handover', '“Battery is smoking”'],
];
$('[data-raksh-functions]').innerHTML = fnList.map(([t, q]) => `<li><b>${t}</b><span>${q}</span></li>`).join('');
$('[data-raksh-cost]').textContent = `Website chat and WhatsApp. ${rakshInfo.annualCost}. Tracked: ${rakshInfo.metrics.join(', ').toLowerCase()}.`;

(function networkPlot() {
  const svg = $('[data-network]');
  const lat0 = 11 * (Math.PI / 180);
  const pts = centres.map((c) => ({ ...c, x: c.lng * Math.cos(lat0), y: -c.lat }));
  const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y)), maxY = Math.max(...pts.map((p) => p.y));
  const W = 520, H = 560, pad = 56;
  const s = Math.min((W - 2 * pad) / (maxX - minX), (H - 2 * pad) / (maxY - minY));
  pts.forEach((p) => { p.px = pad + (p.x - minX) * s; p.py = pad + (p.y - minY) * s; });
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  for (let i = 1; i < 6; i++) {
    svg.appendChild(svgEl('line', { class: 'gridline', x1: 0, x2: W, y1: (H / 6) * i, y2: (H / 6) * i, 'stroke-dasharray': '2 6' }));
  }
  const hub = pts.find((p) => p.id === 'CHN');
  const links = pts.filter((p) => p !== hub).map((p) => {
    const mx = (hub.px + p.px) / 2, my = (hub.py + p.py) / 2 - 30;
    const path = svgEl('path', { class: 'link', d: `M${hub.px},${hub.py} Q${mx},${my} ${p.px},${p.py}`, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 0 });
    svg.appendChild(path);
    return path;
  });
  const nodes = pts.map((p) => {
    const g = svgEl('g');
    const isHub = p === hub;
    g.appendChild(svgEl('circle', { class: 'node' + (isHub ? ' hub' : '') + (p.type === 'Service point' ? ' point' : ''), cx: p.px, cy: p.py, r: isHub ? 8 : 5 }));
    const place = { TRY: 'left', VLR: 'below', TNJ: 'right' }[p.id] || (p.px > W * 0.62 ? 'left' : 'right');
    const pos = place === 'below' ? { x: p.px, y: p.py + 20, a: 'middle' } : place === 'left' ? { x: p.px - 11, y: p.py + 4, a: 'end' } : { x: p.px + 11, y: p.py + 4, a: 'start' };
    const t = svgEl('text', { class: isHub ? 'hub' : '', x: pos.x, y: pos.y, 'text-anchor': pos.a });
    t.textContent = p.city;
    g.appendChild(t);
    svg.appendChild(g);
    return g;
  });
  if (!reduceMotion) {
    const desk = (v) => () => (isSmall() ? 0 : v);
  const tl = gsap.timeline({ scrollTrigger: { trigger: svg, start: 'top 75%', once: true } });
    tl.from(nodes, { opacity: 0, scale: 0.4, transformOrigin: 'center', duration: 0.5, ease: 'back.out(2)', stagger: 0.04 })
      .from(links, { attr: { 'stroke-dashoffset': 1 }, duration: 1, ease: 'power3.inOut', stagger: 0.03 }, 0.2);
  }
})();

// Ask
$('[data-ask-amount]').textContent = business.ask.amount;
$('[data-ask-equity]').textContent = `for ${business.ask.equity} equity, to take the E-Falcon from prototype to ${business.unitsTarget.toLocaleString('en-IN')} units a year.`;
$('[data-ask-use]').innerHTML = business.ask.use.map((u) => `<div class="use-row"><span>${u.label}</span><span class="pct">${u.pct}%</span><span class="track"><span style="width:${u.pct * 2}%"></span></span></div>`).join('');
$('[data-ask-returns]').innerHTML = [['Break-even', business.ask.breakEven], ['Payback', business.ask.payback], ['Projected IRR', business.ask.irr]]
  .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
if (!reduceMotion) {
  gsap.from('.ask-amount', { yPercent: 40, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.ask', start: 'top 70%', once: true } });
  gsap.from('.use-row .track span', { scaleX: 0, duration: 1, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: '.ask-use', start: 'top 85%', once: true } });
}

// Lead form
(function leadForm() {
  const form = $('[data-lead-form]');
  const centreSel = $('[data-centre-select]', form);
  centreSel.innerHTML = centres.map((c) => `<option value="${c.id}">${c.city}</option>`).join('');
  $('[data-variant-select]', form).innerHTML = variants.map((v) => `<option value="${v.id}">${v.name} (${v.segment})</option>`).join('');
  let kind = 'individual';
  $$('.segmented button', form).forEach((b) => b.addEventListener('click', () => {
    kind = b.dataset.kind;
    $$('.segmented button', form).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $$('.fleet-only', form).forEach((f) => { f.hidden = kind !== 'fleet'; });
  }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const err = $('[data-lead-error]', form);
    const phone = String(data.phone || '').replace(/\D/g, '').slice(-10);
    $('#l-name').setAttribute('aria-invalid', String(!data.name?.trim()));
    $('#l-phone').setAttribute('aria-invalid', String(phone.length !== 10));
    if (!data.name?.trim()) { err.textContent = 'Please add your name.'; return $('#l-name').focus(); }
    if (phone.length !== 10) { err.textContent = 'Please enter a 10-digit mobile number.'; return $('#l-phone').focus(); }
    err.textContent = '';
    const id = 'EF-L-' + Math.random().toString(36).slice(2, 7).toUpperCase();
    const leads = JSON.parse(localStorage.getItem('ef-leads') || '[]');
    leads.push({ id, kind, ...data, phone, at: new Date().toISOString() });
    localStorage.setItem('ef-leads', JSON.stringify(leads));
    const centre = centres.find((c) => c.id === data.centre);
    form.innerHTML = `<div class="lead-done" role="status"><p class="mono muted">Enquiry logged</p><p class="ticket">${id}</p><p>Thanks, ${data.name.trim().split(' ')[0]}. ${centre.name} will call you on ${phone.replace(/(\d{5})(\d{5})/, '$1 $2')} within one working day${kind === 'fleet' ? ' with a fleet quote' : ' to fix a test ride'}.</p><p class="muted">Demo build: enquiries are stored on this device. In production they go straight to the dealer CRM.</p></div>`;
    if (!reduceMotion) animate(form, { opacity: [0, 1], y: [12, 0] }, { duration: 0.5 });
    toast('Enquiry sent');
  });
})();

initDimRules();

/* ---------------- Scroll story ---------------- */
const story = $('.story');
const canvas = $('.story-canvas');
const loaderBar = $('.loader-bar span');
const lineSvg = $('.callout-lines');
const layer = $('.callout-layer');

// Chapter lists (used on mobile and in static mode; mirror the on-model callouts)
['performance', 'powertrain'].forEach((k) => {
  $(`[data-list="${k}"]`).innerHTML = callouts[k].map((c) => `<li><div><b>${c.title}</b><span>${c.body}</span></div></li>`).join('');
});

function buildCalloutSet(key) {
  const items = callouts[key].map((c, i) => {
    const g = svgEl('g', { opacity: 0 });
    const path = svgEl('path', { pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 });
    const ring = svgEl('circle', { class: 'ring', r: 11 });
    const dot = svgEl('circle', { class: 'dot', r: 8 });
    const num = svgEl('text');
    num.textContent = i + 1;
    g.append(path, ring, dot, num);
    lineSvg.appendChild(g);
    const label = document.createElement('div');
    label.className = 'callout';
    label.innerHTML = `<i>0${i + 1}</i><b>${c.title}</b><span>${c.body}</span>`;
    label.style.opacity = 0;
    layer.appendChild(label);
    return { ...c, g, path, ring, dot, num, label };
  });
  return { items, vis: 0 };
}

async function initStory() {
  let viewer;
  try {
    viewer = await createViewer(canvas, {
      onProgress: (e) => { if (e.total) loaderBar.style.transform = `scaleX(${e.loaded / e.total})`; },
    });
  } catch (err) {
    console.error(err);
    story.classList.add('is-failed', 'is-static');
    $('.loader-text').textContent = '3D view needs WebGL. Specs and the full story are below.';
    return;
  }
  story.classList.add('is-ready');
  if (import.meta.env.DEV) window.__viewer = viewer;
  const S = viewer.state;
  const sets = { performance: buildCalloutSet('performance'), powertrain: buildCalloutSet('powertrain') };

  // Fit the car to the screen shape: keep it inside the centre band on desktop, the top half on phones.
  function fit() {
    const r = canvas.getBoundingClientRect();
    const aspect = r.width / r.height;
    const halfH = Math.tan((S.fov * Math.PI) / 360);
    const share = isSmall() ? 0.68 : r.width < 1100 ? 0.36 : 0.42;
    const needDist = 1.15 / (share * halfH * aspect);
    S.distScale = Math.max(1, needDist / 6.4);
    S.tyOffset = isSmall() ? -0.45 * S.distScale : 0;
  }
  fit();
  addEventListener('resize', fit);

  // Leader lines and labels follow the projected anchors every frame.
  function drawSet(set, side) {
    const small = isSmall();
    const r = canvas.getBoundingClientRect();
    const pts = set.items.map((it) => ({ it, p: viewer.project(it.anchor) })).filter((x) => x.p);
    const order = [...pts].sort((a, b) => a.p.y - b.p.y);
    const n = order.length;
    order.forEach(({ it, p }, idx) => {
      const vis = set.vis;
      it.g.setAttribute('opacity', vis > 0.01 ? 1 : 0);
      for (const c of [it.ring, it.dot]) { c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); }
      it.num.setAttribute('x', p.x); it.num.setAttribute('y', p.y + 0.5);
      const s = Math.min(1, vis * 1.6);
      it.dot.setAttribute('r', 8 * s); it.ring.setAttribute('r', 11 * s);
      it.num.setAttribute('opacity', s);
      if (small) { it.path.setAttribute('d', ''); it.label.style.opacity = 0; return; }
      const lw = 230, gutter = Math.max(24, r.width * 0.035);
      const lx = side === 'left' ? gutter : r.width - gutter - lw;
      const top = r.height * 0.2, span = r.height * 0.62;
      const ly = top + (span / Math.max(1, n - 1)) * idx;
      const edge = side === 'left' ? lx + lw : lx;
      const elbow = side === 'left' ? edge + 36 : edge - 36;
      it.path.setAttribute('d', `M${p.x},${p.y} L${elbow},${ly} L${edge},${ly}`);
      it.path.setAttribute('stroke-dashoffset', 1 - Math.min(1, vis * 1.2));
      it.label.style.transform = `translate(${lx}px, ${ly - 30}px)`;
      it.label.style.opacity = Math.max(0, Math.min(1, (vis - 0.35) * 2.2));
    });
  }
  viewer.onFrame(() => { drawSet(sets.performance, 'left'); drawSet(sets.powertrain, 'left'); });

  if (reduceMotion) {
    story.classList.add('is-static');
    Object.assign(S, { carX: 0, az: 38, el: 12, dist: 5.6 });
    $$('.story-chapter').forEach((c) => { c.style.visibility = 'visible'; });
    viewer.renderOnce();
    return;
  }

  // Starting pose: car parked off-screen left, side-on camera.
  Object.assign(S, { carX: -7.5, az: 0, el: 3, dist: 6.4, ty: 0.6, panel: 1 });
  const chapters = Object.fromEntries($$('.story-chapter').map((c) => [c.dataset.ch, c]));
  gsap.set(Object.values(chapters), { autoAlpha: 0, y: 24 });

  const desk = (v) => () => (isSmall() ? 0 : v);
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: story, start: 'top top', end: () => '+=' + innerHeight * (isSmall() ? 4.2 : 5), pin: true, scrub: 0.9, anticipatePin: 1, invalidateOnRefresh: true },
  });

  // A. Roll in and brake (ease-out so the body dives as it stops)
  tl.to(S, { carX: 0, duration: 2.2, ease: 'power3.out' }, 0)
    .to('.story-intro', { autoAlpha: 0, y: -40, duration: 0.8, ease: 'power2.in' }, 0.5)
    .to('.story-wordmark span', { xPercent: -8, duration: 2.2 }, 0)
    .to('.scroll-cue', { autoAlpha: 0, duration: 0.3 }, 0)
    // B. Orbit up to a three-quarter view, performance callouts draw in
    .to(S, { az: 28, el: 9, dist: 6, shift: desk(0.07), duration: 1.4, ease: 'power2.inOut' }, 2.2)
    .to(chapters.perf, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 2.7)
    .to(sets.performance, { vis: 1, duration: 0.9 }, 2.8)
    .to({}, { duration: 0.9 })
    // C. Swing round the back, panels go transparent to show the powertrain
    .to(sets.performance, { vis: 0, duration: 0.5 }, 4.6)
    .to(chapters.perf, { autoAlpha: 0, y: -24, duration: 0.5 }, 4.6)
    .to(S, { az: -42, el: 24, dist: 5.3, ty: 0.55, shift: desk(0.09), duration: 1.6, ease: 'power2.inOut' }, 4.7)
    .to(S, { panel: 0.12, duration: 0.8 }, 5.3)
    .to(chapters.power, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 5.6)
    .to(sets.powertrain, { vis: 1, duration: 0.9 }, 5.8)
    .to({}, { duration: 0.9 })
    // D. Panels close, camera sweeps to the front three-quarter hero view
    .to(sets.powertrain, { vis: 0, duration: 0.5 }, 7.6)
    .to(chapters.power, { autoAlpha: 0, y: -24, duration: 0.5 }, 7.6)
    .to(S, { panel: 1, duration: 0.6 }, 7.7)
    .to(S, { az: 48, el: 10, dist: 5.8, shift: desk(0.08), duration: 1.8, ease: 'power2.inOut' }, 7.7)
    .to('.story-wordmark', { autoAlpha: 0.35, duration: 1 }, 7.7)
    .to(chapters.build, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 8.6)
    .to({}, { duration: 1 });

  // Entrance before any scroll: wordmark and headline settle in.
  gsap.from('.story-wordmark span', { opacity: 0, scale: 1.06, duration: 1.6, ease: 'expo.out' });
  gsap.from('.story-intro > *', { opacity: 0, y: 24, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 0.15 });

  ScrollTrigger.refresh();
}

initStory();
