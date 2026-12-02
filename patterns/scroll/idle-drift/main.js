/**
 * Idle drift. The page scrolls normally, but once the visitor has been quiet for IDLE_MS the
 * scroll position starts moving by itself at SPEED px/s in the direction they were going,
 * easing in and out. Any input (wheel, touch, a scroll key, the scrollbar, a programmatic
 * scrollTo) stops the drift at once and restarts the idle timer.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_MS = 1400; // quiet time after the last scroll input before the drift begins
const FIRST_MS = 2600; // quiet time after load before the first drift
const SPEED = 22; // px per second at full drift
const EASE = 2.2; // how quickly the drift eases in and out (higher is snappier)
const KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Space']; // keys that count as scroll input
// ---------------------------------------------------------------------------------------------

const drift = { v: 0, expected: 0, direction: 1 };
let lastInput = performance.now() + FIRST_MS - IDLE_MS; // the first drift waits FIRST_MS, not IDLE_MS
let previous = window.scrollY;
let limit = 0;

const listen = () => {
  drift.v = 0; // the visitor takes over immediately, without a fight
  lastInput = performance.now();
};
window.addEventListener('wheel', listen, { passive: true });
window.addEventListener('touchstart', listen, { passive: true });
window.addEventListener('touchmove', listen, { passive: true });
window.addEventListener('pointerdown', listen, { passive: true });
window.addEventListener('keydown', (event) => {
  if (KEYS.includes(event.code)) listen();
});

// A scroll the drift itself caused lands exactly where it expected; anything else is the
// visitor (or a script) and counts as input.
window.addEventListener(
  'scroll',
  () => {
    const y = window.scrollY;
    const own = Math.abs(y - drift.expected) < 1;
    if (!own && Math.abs(y - previous) > 0.5) drift.direction = y > previous ? 1 : -1;
    previous = y;
    if (!own) listen();
  },
  { passive: true },
);

const measure = () => {
  limit = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
};
window.addEventListener('resize', measure);
window.addEventListener('load', measure);
measure();

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(deltaMS, 250) / 1000; // gsap.ticker hands over milliseconds
  measure();
  const y = window.scrollY;
  const idle = performance.now() - lastInput > IDLE_MS;
  const room = drift.direction > 0 ? y < limit - 1 : y > 1; // drift stops at the ends of the page
  const target = idle && room ? SPEED * drift.direction : 0;
  drift.v += (target - drift.v) * Math.min(1, dt * EASE);
  if (room && Math.abs(drift.v) > 0.2) {
    window.scrollBy(0, drift.v * dt);
    drift.expected = window.scrollY;
  }
  document.body.classList.toggle('is-drifting', Math.abs(drift.v) > 1);
});

// Ordinary entrances; they are driven by the scroll position, so the drift plays them too.
gsap.utils.toArray('.work').forEach((work) => {
  gsap.from(work, { y: 64, autoAlpha: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: work, start: 'top 86%', once: true } });
});
