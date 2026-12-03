/**
 * Horizontal timeline track: vertical scroll drives a pinned horizontal milestone track,
 * filling the connecting rail between year markers and highlighting each active card.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the horizontal track lags behind vertical scroll
const INACTIVE_OPACITY = 0.56; // opacity of non-active milestone cards
const ACTIVE_LIFT = -10; // vertical lift in px for the active milestone card
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const rail = document.querySelector('[data-rail]');
const railLine = document.querySelector('[data-rail-line]');
const railFill = document.querySelector('[data-rail-fill]');
const scrubFill = document.querySelector('[data-scrub-fill]');
const yearReadout = document.querySelector('[data-year-readout]');
const statusEl = document.querySelector('[data-status]');
const items = [...document.querySelectorAll('[data-item]')];

let startX = 0;
let endX = 0;

function measure() {
  const vw = viewport.clientWidth;
  const first = items[0];
  const last = items[items.length - 1];
  const firstLeft = first.offsetLeft;
  const lastLeft = last.offsetLeft;
  // Position the connecting rail cleanly from the first node center to the last node center.
  railLine.style.left = `${firstLeft + 9}px`;
  railLine.style.width = `${Math.max(1, lastLeft - firstLeft)}px`;

  // Start with the first card near the left reading slot, end with the last card centered-left.
  const anchor = Math.round(vw * 0.14);
  startX = anchor - firstLeft;
  endX = Math.min(startX, Math.round(vw * 0.5 - last.offsetWidth * 0.5) - lastLeft);
}

const state = { progress: 0 };

function apply(p) {
  const x = startX + (endX - startX) * p;
  gsap.set(rail, { x });
  gsap.set(railFill, { scaleX: p });
  gsap.set(scrubFill, { scaleX: p });

  const exact = p * (items.length - 1);
  const active = Math.round(exact);
  const currentYear = items[active].dataset.year;
  yearReadout.textContent = `${currentYear} · ${String(active + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
  statusEl.textContent = `Milestone ${active + 1} of ${items.length} · ${currentYear}`;

  items.forEach((item, i) => {
    const dist = Math.abs(exact - i);
    const focus = Math.max(0, 1 - dist * 0.9);
    const card = item.querySelector('.card');
    item.classList.toggle('is-active', i === active);
    item.classList.toggle('is-passed', i <= active);
    gsap.set(item, { opacity: INACTIVE_OPACITY + (1 - INACTIVE_OPACITY) * focus });
    gsap.set(card, { y: ACTIVE_LIFT * focus, scale: 0.96 + 0.04 * focus });
  });
}

measure();
apply(0);

window.addEventListener('resize', () => {
  measure();
  apply(state.progress);
});

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => apply(state.progress),
});
