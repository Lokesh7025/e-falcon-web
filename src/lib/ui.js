import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isSmall = () => matchMedia('(max-width: 760px)').matches;
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const lakh = (n) => '₹' + (n / 100000).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' lakh';

/* Navigation: solid on scroll, mobile drawer, scroll progress bar. */
export function initNav() {
  const nav = $('.nav');
  if (!nav) return;
  const toggle = $('.nav-toggle', nav);
  const bar = $('.nav-progress span', nav);
  const onScroll = () => {
    nav.classList.toggle('is-solid', window.scrollY > 40);
    if (bar) {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  toggle?.addEventListener('click', () => {
    const open = nav.dataset.open !== 'true';
    nav.dataset.open = String(open);
    toggle.setAttribute('aria-expanded', String(open));
  });
  $$('.nav-links a', nav).forEach((a) => a.addEventListener('click', () => { nav.dataset.open = 'false'; toggle?.setAttribute('aria-expanded', 'false'); }));
}

/* Shutter: red slats close over the page when leaving for the other page, open on arrival. */
export function initShutter() {
  const el = $('.shutter');
  if (!el) return;
  const slats = $$('span', el);
  if (sessionStorage.getItem('ef-shutter') === '1' && !reduceMotion) {
    sessionStorage.removeItem('ef-shutter');
    gsap.set(slats, { scaleY: 1, transformOrigin: 'bottom' });
    gsap.to(slats, { scaleY: 0, duration: 0.55, ease: 'expo.inOut', stagger: 0.045, delay: 0.05 });
  }
  $$('a[data-shutter]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || reduceMotion) return;
      e.preventDefault();
      sessionStorage.setItem('ef-shutter', '1');
      gsap.set(slats, { transformOrigin: 'top' });
      gsap.to(slats, { scaleY: 1, duration: 0.5, ease: 'expo.inOut', stagger: 0.04, onComplete: () => { location.href = a.href; } });
    });
  });
  addEventListener('pageshow', (e) => { if (e.persisted) gsap.set(slats, { scaleY: 0 }); });
}

/* Mechanical odometer: each digit is a drum of 0-9 that rolls into place. */
export function odometer(el, value, { decimals = 0 } = {}) {
  const text = Number(value).toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  el.setAttribute('aria-label', text);
  el.classList.add('odo');
  el.innerHTML = '';
  const drums = [];
  for (const ch of text) {
    if (/\d/.test(ch)) {
      const d = document.createElement('span');
      d.className = 'odo-digit';
      d.setAttribute('aria-hidden', 'true');
      const strip = document.createElement('span');
      strip.className = 'odo-strip';
      strip.innerHTML = Array.from({ length: 20 }, (_, i) => `<span>${i % 10}</span>`).join('');
      d.appendChild(strip);
      el.appendChild(d);
      drums.push({ strip, digit: Number(ch) });
    } else {
      const s = document.createElement('span');
      s.className = 'odo-sep';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = ch;
      el.appendChild(s);
    }
  }
  const land = (d) => -((10 + d.digit) / 20) * 100;
  if (reduceMotion) {
    drums.forEach((d) => gsap.set(d.strip, { yPercent: land(d) }));
    return;
  }
  gsap.set(drums.map((d) => d.strip), { yPercent: 0 });
  ScrollTrigger.create({
    trigger: el,
    start: 'top 88%',
    once: true,
    onEnter: () => {
      drums.slice().reverse().forEach((d, i) => {
        gsap.to(d.strip, { yPercent: land(d), duration: 1.4 + i * 0.12, ease: 'power4.out', delay: i * 0.05 });
      });
    },
  });
}

/* Dimension-line rules extend like a CAD dimension when they enter. */
export function initDimRules() {
  $$('.dim-rule').forEach((r) => {
    const line = $('.dim-line', r);
    const label = $('.dim-label', r);
    if (reduceMotion || !line) return;
    gsap.from(line, { scaleX: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: r, start: 'top 90%', once: true } });
    if (label) gsap.from(label, { opacity: 0, duration: 0.5, delay: 0.5, scrollTrigger: { trigger: r, start: 'top 90%', once: true } });
  });
}

let toastTimer;
export function toast(msg) {
  let t = $('.toast');
  if (!t) {
    t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = msg;
  gsap.fromTo(t, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'expo.out' });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => gsap.to(t, { y: 20, opacity: 0, duration: 0.3 }), 3200);
}

export { gsap, ScrollTrigger };
