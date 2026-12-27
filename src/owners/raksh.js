/* RAKSH chat panel: live mode (Groq via /api/raksh, tools run here) with an offline fallback. */
import { animate } from 'motion';
import { safetyPattern, safetyAdvice } from '../data/knowledge.js';
import * as store from './store.js';
import { tools } from './tools.js';
import { offlineReply } from './offline.js';

const $ = (s, el = document) => el.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#+\s*/gm, '');

const STARTERS = ['Vehicle won’t start', 'When is my next service?', 'Book a battery check', 'What’s the range?', 'Is my motor covered?', 'Battery is smoking'];

export function initRaksh({ onBooking } = {}) {
  const root = $('#raksh');
  const log = $('[data-raksh-log]', root);
  const chipsEl = $('[data-raksh-chips]', root);
  const form = $('[data-raksh-form]', root);
  const input = $('textarea', form);
  const sendBtn = $('button[type=submit]', form);
  const statusEl = $('[data-raksh-status]', root);
  const langSel = $('[data-raksh-lang]', root);
  const fab = $('[data-raksh-open]');

  let mode = 'offline';
  let model = '';
  let busy = false;
  let history = [];

  function setStatus(m, note) {
    mode = m;
    root.dataset.mode = m;
    statusEl.textContent = note || (m === 'live' ? `Live AI · ${model.split('/').pop()}` : 'Offline mode');
  }

  fetch('/api/raksh', { method: 'GET' })
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((s) => { model = s.model; setStatus(s.live ? 'live' : 'offline'); })
    .catch(() => setStatus('offline'));

  function bubble(role, html, extraClass = '') {
    const el = document.createElement('div');
    el.className = `msg msg-${role} ${extraClass}`;
    el.innerHTML = html;
    log.appendChild(el);
    if (!reduce) animate(el, { opacity: [0, 1], y: [10, 0] }, { duration: 0.35, ease: [0.22, 1, 0.36, 1] });
    requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
    return el;
  }

  function card(c) {
    const d = c.data;
    if (c.type === 'booking') {
      return `<div class="rcard rcard-booking"><div class="rcard-top"><span>Service booked</span><b class="mono">${esc(d.id)}</b></div>
        <dl><div><dt>Service</dt><dd>${esc(d.typeName)}</dd></div><div><dt>Centre</dt><dd>${esc(d.centreName)}</dd></div>
        <div><dt>When</dt><dd>${esc(store.fmtDate(d.date))}, ${esc(d.slot)}</dd></div></dl></div>`;
    }
    if (c.type === 'cancelled') {
      return `<div class="rcard"><div class="rcard-top"><span>Booking cancelled</span><b class="mono">${esc(d.id)}</b></div></div>`;
    }
    if (c.type === 'warranty') {
      return `<div class="rcard rcard-warranty ${d.covered ? 'is-ok' : 'is-no'}"><div class="rcard-top"><span>Warranty · ${esc(d.component)}</span><b>${d.covered ? 'Covered' : 'Not covered'}</b></div>
        <p>${esc(d.reason)}</p>${d.usage ? `<p class="mono small">${esc(d.usage)} of ${esc(d.limit)}</p>` : ''}</div>`;
    }
    if (c.type === 'handover') {
      return `<div class="rcard rcard-handover ${d.severity === 'safety' ? 'is-safety' : ''}"><div class="rcard-top"><span>${d.severity === 'safety' ? 'Safety team alerted' : 'Human agent requested'}</span><b class="mono">${esc(d.ticket)}</b></div>
        <p>An agent will call you ${esc(d.agent_callback)}. Urgent? Call <a href="tel:${esc(d.phone.replace(/\s/g, ''))}">${esc(d.phone)}</a>.</p></div>`;
    }
    if (c.type === 'safety') {
      return `<div class="rcard rcard-safety"><div class="rcard-top"><span>Do this now</span><b>Safety</b></div><ol>${safetyAdvice.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>`;
    }
    return '';
  }

  function assistant(text, cards = []) {
    const html = (text ? `<p>${fmt(text)}</p>` : '') + cards.map(card).join('');
    if (html) bubble('bot', html);
  }

  function setChips(list) {
    chipsEl.innerHTML = '';
    (list || []).forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = c;
      b.addEventListener('click', () => send(c));
      chipsEl.appendChild(b);
    });
  }

  function typing() {
    const el = bubble('bot', '<span class="typing" aria-label="RAKSH is typing"><i></i><i></i><i></i></span>', 'is-typing');
    return () => el.remove();
  }

  const cardFor = (name, result) => {
    if (name === 'book_service' && result.ok) return { type: 'booking', data: result.booking };
    if (name === 'reschedule_booking' && result.ok) return { type: 'booking', data: result.booking };
    if (name === 'cancel_booking' && result.ok) return { type: 'cancelled', data: result.booking };
    if (name === 'check_warranty' && !result.error) return { type: 'warranty', data: result };
    if (name === 'escalate_to_human') return { type: 'handover', data: result };
    return null;
  };

  async function live(text) {
    const v = store.current();
    const post = () => fetch('/api/raksh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history, lang: langSel.value, vehicleSummary: v ? store.summary(v) : '' }),
    });
    for (let i = 0; i < 6; i++) {
      let res = await post();
      if (res.status === 429) {
        // Free-tier per-minute limit: wait as long as Groq asks (up to 8 s) and try once more.
        const info = await res.json().catch(() => ({}));
        const wait = Math.min(8, Math.max(1, Number(info.retryAfter) || 3));
        await new Promise((r) => setTimeout(r, wait * 1000));
        res = await post();
      }
      if (!res.ok) throw Object.assign(new Error('upstream'), { status: res.status });
      const { message } = await res.json();
      history.push(message);
      if (message.tool_calls?.length) {
        const cards = [];
        for (const call of message.tool_calls) {
          let args = {};
          try { args = JSON.parse(call.function.arguments || '{}'); } catch { /* keep empty */ }
          const fn = tools[call.function.name];
          const result = fn ? await fn(args) : { error: 'unknown tool' };
          if (/book|cancel|reschedule/.test(call.function.name) && result.ok) onBooking?.();
          const c = cardFor(call.function.name, result);
          if (c) cards.push(c);
          history.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
        }
        if (message.content) assistant(message.content);
        if (cards.length) assistant('', cards);
        continue;
      }
      assistant(message.content || 'Sorry, I did not catch that. Could you rephrase?');
      return;
    }
    assistant('That took more steps than expected. A service agent can take it from here.', []);
  }

  async function send(raw) {
    const text = String(raw || '').trim();
    if (!text || busy) return;
    busy = true;
    sendBtn.disabled = true;
    setChips([]);
    bubble('user', `<p>${esc(text)}</p>`);
    input.value = '';
    autosize();

    // Safety is deterministic: never wait for a model to decide a burning battery matters.
    if (safetyPattern.test(text)) {
      const r = tools.escalate_to_human({ reason: text, severity: 'safety' });
      assistant('This could be a battery or electrical fault. Please follow these steps now.', [{ type: 'safety' }, { type: 'handover', data: r }]);
      history.push({ role: 'user', content: text }, { role: 'assistant', content: `Safety steps given and safety ticket ${r.ticket} opened; agent calls ${r.agent_callback}.` });
      busy = false; sendBtn.disabled = false;
      return;
    }

    const mark = history.length;
    history.push({ role: 'user', content: text });
    const stop = typing();
    try {
      if (mode !== 'live') throw new Error('offline');
      await live(text);
      stop();
    } catch (e) {
      stop();
      if (mode === 'live' && e.status) {
        setStatus('offline', e.status === 429 ? 'Live AI busy · offline answers' : 'Live AI unavailable · offline answers');
        setTimeout(() => setStatus('live'), 60000);
      }
      const r = offlineReply(text);
      if (/Booked\./.test(r.text)) onBooking?.();
      assistant(r.text, r.cards || []);
      history.length = mark; // drop any half-finished tool exchange
      history.push({ role: 'user', content: text }, { role: 'assistant', content: r.text });
      setChips(r.chips);
    }
    busy = false;
    sendBtn.disabled = false;
    if (matchMedia('(pointer: fine)').matches) input.focus();
  }

  function greet() {
    log.innerHTML = '';
    history = [];
    const v = store.current();
    assistant(`Vanakkam${v ? ' ' + v.owner.name.split(' ')[0] : ''}. I am RAKSH, your E-Falcon assistant. I can see your ${v ? v.model : 'vehicle'} record, so ask me about faults, service, warranty or bookings.`);
    setChips(STARTERS);
  }

  function autosize() { input.style.height = 'auto'; input.style.height = Math.min(140, input.scrollHeight) + 'px'; }
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); } });
  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
  $('[data-raksh-clear]', root).addEventListener('click', greet);

  // Mobile sheet
  const open = () => {
    root.dataset.open = 'true';
    fab.setAttribute('aria-expanded', 'true');
    document.body.classList.add('sheet-open');
    if (!reduce) animate(root, { y: ['100%', '0%'] }, { duration: 0.45, ease: [0.22, 1, 0.36, 1] });
    setTimeout(() => input.focus(), 50);
  };
  const close = async () => {
    if (!reduce) await animate(root, { y: ['0%', '100%'] }, { duration: 0.3, ease: [0.76, 0, 0.24, 1] });
    root.dataset.open = 'false';
    root.style.transform = '';
    fab.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('sheet-open');
    fab.focus();
  };
  fab?.addEventListener('click', open);
  $('[data-raksh-close]', root).addEventListener('click', close);
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.dataset.open === 'true') close(); });

  greet();
  return { ask: (q) => { if (matchMedia('(max-width: 1099px)').matches) open(); send(q); }, reset: greet };
}
