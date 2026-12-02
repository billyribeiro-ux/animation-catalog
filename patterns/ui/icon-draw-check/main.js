/**
 * Icon draw check: uses GSAP DrawSVGPlugin to trace an outer seal ring, draw a crisp SVG
 * checkmark stroke from tail through vertex to tip, and finish with a soft disc bloom and
 * radial accent sparks. Triggered on button click and replayable.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const RING_DURATION = 0.95; // seconds to draw the outer seal ring
const CHECK_DELAY = 0.62; // seconds after start when the checkmark stroke begins
const CHECK_DURATION = 0.85; // seconds for the checkmark path to trace completely
const SPARK_DURATION = 0.55; // seconds for the outer radial ticks to burst and clear
const EASE_RING = 'power2.inOut';
const EASE_CHECK = 'power3.out';
// ---------------------------------------------------------------------------------------------

gsap.ticker.lagSmoothing(0);

const ring = document.querySelector('[data-ring]');
const check = document.querySelector('[data-check]');
const disc = document.querySelector('[data-disc]');
const sparks = [...document.querySelectorAll('[data-spark]')];
const emblemGroup = document.querySelector('[data-emblem-group]');
const statusPill = document.querySelector('[data-status]');
const confirmBtn = document.querySelector('[data-confirm]');

function resetVisuals() {
  gsap.set(ring, { drawSVG: '0%' });
  gsap.set(check, { drawSVG: '0%' });
  gsap.set(disc, { opacity: 0, scale: 0.78, transformOrigin: '76px 76px' });
  gsap.set(sparks, { drawSVG: '0% 0%', opacity: 0 });
  gsap.set(emblemGroup, { scale: 1, transformOrigin: '76px 76px' });
}

resetVisuals();

const tl = gsap.timeline({ paused: true });

tl.call(() => {
  statusPill.textContent = 'Authorizing Transfer...';
  statusPill.classList.remove('confirmed');
  confirmBtn.textContent = 'Authorizing...';
  confirmBtn.classList.remove('confirmed');
}, [], 0);

tl.to(ring, { drawSVG: '100%', duration: RING_DURATION, ease: EASE_RING }, 0);

tl.to(disc, { opacity: 1, scale: 1, duration: 0.55, ease: 'power2.out' }, CHECK_DELAY);

tl.to(check, { drawSVG: '100%', duration: CHECK_DURATION, ease: EASE_CHECK }, CHECK_DELAY);

tl.to(
  emblemGroup,
  { scale: 1.06, duration: 0.2, ease: 'power2.out', yoyo: true, repeat: 1 },
  CHECK_DELAY + CHECK_DURATION * 0.72,
);

tl.fromTo(
  sparks,
  { drawSVG: '0% 0%', opacity: 1 },
  { drawSVG: '0% 100%', duration: SPARK_DURATION * 0.55, ease: 'power2.out', immediateRender: false },
  CHECK_DELAY + CHECK_DURATION * 0.65,
);

tl.to(
  sparks,
  { drawSVG: '100% 100%', opacity: 0, duration: SPARK_DURATION * 0.55, ease: 'power2.in' },
  CHECK_DELAY + CHECK_DURATION * 0.65 + SPARK_DURATION * 0.45,
);

tl.call(() => {
  statusPill.textContent = 'Transfer Settled';
  statusPill.classList.add('confirmed');
  confirmBtn.textContent = 'Transfer Confirmed · Replay';
  confirmBtn.classList.add('confirmed');
}, [], CHECK_DELAY + CHECK_DURATION * 0.85);

confirmBtn.addEventListener('click', () => {
  resetVisuals();
  tl.restart();
});
