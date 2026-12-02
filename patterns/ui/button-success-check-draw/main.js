/**
 * Success check-draw button: clicking collapses a wide pill call-to-action into an emerald
 * circle, traces a confirmation ring around its edge, and draws an SVG checkmark inside via
 * GSAP DrawSVGPlugin with a soft expanding halo.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSE_DURATION = 0.62; // seconds for the pill button to morph into a circle
const RING_DURATION = 0.58; // seconds for the outer verification arc to sweep the circle
const CHECK_DURATION = 0.72; // seconds for the checkmark stroke to draw inside the circle
const START_WIDTH = 360; // initial button width in pixels
const CIRCLE_SIZE = 74; // collapsed diameter in pixels
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-submit-btn]');
const label = document.querySelector('[data-label]');
const ring = document.querySelector('[data-ring]');
const check = document.querySelector('[data-check]');
const pulse = document.querySelector('[data-pulse]');
const pill = document.querySelector('[data-pill]');
const dot = document.querySelector('[data-dot]');
const statusEl = document.querySelector('[data-status]');
const receipt = document.querySelector('[data-receipt]');

let completed = false;
let activeTl = null;

function setIdleState() {
  gsap.set(btn, {
    width: START_WIDTH,
    backgroundColor: '#12151e',
    boxShadow: '0 18px 34px -16px rgba(18, 21, 30, 0.55)',
    scale: 1,
  });
  gsap.set(label, { opacity: 1, y: 0 });
  gsap.set([ring, check], { drawSVG: '0% 0%', opacity: 1 });
  gsap.set(pulse, { scale: 1, opacity: 0 });
  gsap.set(receipt, { opacity: 0, y: 6 });
  gsap.set(pill, { backgroundColor: '#f2f4f8', color: '#4f586b' });
  gsap.set(dot, { backgroundColor: '#94a0b8' });
  statusEl.textContent = 'Pending Approval';
}

setIdleState();

btn.addEventListener('click', () => {
  if (activeTl) activeTl.kill();

  if (completed) {
    completed = false;
    activeTl = gsap.timeline();
    activeTl
      .to([check, ring], { drawSVG: '0% 0%', duration: 0.28, ease: 'power2.in' }, 0)
      .to(receipt, { opacity: 0, y: 6, duration: 0.25 }, 0)
      .to(
        btn,
        {
          width: START_WIDTH,
          backgroundColor: '#12151e',
          boxShadow: '0 18px 34px -16px rgba(18, 21, 30, 0.55)',
          duration: 0.5,
          ease: 'power3.inOut',
        },
        0.15
      )
      .to(label, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 0.42)
      .to(pill, { backgroundColor: '#f2f4f8', color: '#4f586b', duration: 0.3 }, 0.2)
      .to(dot, { backgroundColor: '#94a0b8', duration: 0.3 }, 0.2)
      .call(() => {
        statusEl.textContent = 'Pending Approval';
      });
    return;
  }

  completed = true;
  statusEl.textContent = 'Verifying';

  const checkStart = COLLAPSE_DURATION + 0.14;
  activeTl = gsap.timeline();

  activeTl
    .to(label, { opacity: 0, y: -12, duration: 0.28, ease: 'power2.in' }, 0)
    .to(
      btn,
      {
        width: CIRCLE_SIZE,
        backgroundColor: '#0e9f6e',
        boxShadow: '0 18px 36px -14px rgba(14, 159, 110, 0.65)',
        duration: COLLAPSE_DURATION,
        ease: 'power3.inOut',
      },
      0.08
    )
    .to(dot, { backgroundColor: '#f59e0b', duration: 0.25 }, 0.1)
    .fromTo(
      ring,
      { drawSVG: '0% 0%', opacity: 0.9 },
      { drawSVG: '0% 100%', opacity: 0.38, duration: RING_DURATION, ease: 'power2.inOut' },
      0.34
    )
    .fromTo(
      check,
      { drawSVG: '0% 0%' },
      { drawSVG: '0% 100%', duration: CHECK_DURATION, ease: 'power2.out' },
      checkStart
    )
    .to(btn, { scale: 1.09, duration: 0.18, ease: 'power2.out' }, checkStart + CHECK_DURATION * 0.65)
    .to(btn, { scale: 1, duration: 0.35, ease: 'elastic.out(1, 0.45)' }, checkStart + CHECK_DURATION * 0.83)
    .fromTo(
      pulse,
      { scale: 1, opacity: 0.72 },
      { scale: 1.75, opacity: 0, duration: 0.68, ease: 'power2.out' },
      checkStart + CHECK_DURATION * 0.6
    )
    .to(pill, { backgroundColor: '#e6f7f0', color: '#0b7d56', duration: 0.3 }, checkStart + 0.25)
    .to(dot, { backgroundColor: '#0e9f6e', duration: 0.3 }, checkStart + 0.25)
    .call(
      () => {
        statusEl.textContent = 'Transfer Authorized';
      },
      null,
      checkStart + 0.25
    )
    .to(receipt, { opacity: 1, y: 0, duration: 0.38, ease: 'power2.out' }, checkStart + 0.32);
});
