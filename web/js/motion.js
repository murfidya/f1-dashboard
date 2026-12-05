import { onLeave } from './ui.js';

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

// Animate everything in a freshly rendered view.
export function animateIn(root) {
  const q = (s) => [...root.querySelectorAll(s)];
  countUp(root);
  if (reduced) {
    q('.meter i').forEach((i) => (i.style.transform = `scaleX(${i.style.getPropertyValue('--w')})`));
    return;
  }
  gsap.fromTo(q('[data-reveal]'), { y: 28, opacity: 0 }, {
    y: 0, opacity: 1, duration: 0.75, stagger: 0.08, ease: 'power3.out', clearProps: 'transform',
  });
  const items = q('[data-scroll]');
  gsap.set(items, { opacity: 0, y: 24 });
  ScrollTrigger.batch(items, {
    start: 'top 94%', once: true,
    onEnter: (b) => gsap.to(b, { opacity: 1, y: 0, duration: 0.55, stagger: 0.05, ease: 'power2.out', overwrite: true }),
  });
  q('.meter i').forEach((i) => {
    gsap.fromTo(i, { scaleX: 0 }, {
      scaleX: parseFloat(i.style.getPropertyValue('--w')), duration: 1.1, ease: 'power3.out',
      scrollTrigger: { trigger: i, start: 'top 98%', once: true },
    });
  });
  q('[data-slide]').forEach((el) => {
    gsap.fromTo(el, { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'power4.out', delay: +el.dataset.slide * 0.1 });
  });
  onLeave(() => ScrollTrigger.getAll().forEach((t) => t.kill()));
}

export function countUp(root) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const n = +el.dataset.count;
    const dec = +el.dataset.dec || 0;
    const show = (v) => (el.textContent = v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }));
    if (reduced) return show(n);
    const o = { v: 0 };
    gsap.to(o, { v: n, duration: 1.3, ease: 'power2.out', onUpdate: () => show(o.v), onComplete: () => show(n) });
  });
}

// Cross-fade content change inside a container (reactive updates).
export function swap(el, html, after) {
  if (reduced) { el.innerHTML = html; after?.(el); return; }
  gsap.to(el, {
    opacity: 0, y: 8, duration: 0.15, onComplete: () => {
      el.innerHTML = html;
      after?.(el);
      gsap.to(el, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' });
    },
  });
}

export function routeProgress() {
  const bar = document.getElementById('progress');
  if (reduced) return;
  gsap.fromTo(bar, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.5, ease: 'power2.out' });
  gsap.to(bar, { opacity: 0, delay: 0.5, duration: 0.3 });
}
