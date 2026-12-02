/**
 * Button press-and-hold progress ring.
 *
 * Holding the circular authorization button draws an SVG progress ring with DrawSVGPlugin,
 * builds a warm radial glow and live percentage readout, and flips into a verified emerald
 * confirmation state with a drawn checkmark once the hold duration completes. Releasing early
 * cancels and rewinds smoothly to zero.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_DURATION = 1.6; // seconds the visitor must hold to confirm
const CANCEL_DURATION = 0.42; // seconds to rewind if released early
const PRESS_SCALE = 0.955; // tactile compression while pressed
const CHARGE_COLOR = '#f0b429'; // ring colour while charging
const CONFIRM_COLOR = '#2dd488'; // ring colour once authorized
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-trigger]');
const core = document.querySelector('[data-core]');
const ringProgress = document.querySelector('[data-ring-progress]');
const halo = document.querySelector('[data-halo]');
const pulse = document.querySelector('[data-pulse]');
const lockSvg = document.querySelector('[data-lock]');
const checkSvg = document.querySelector('[data-check-svg]');
const checkPath = document.querySelector('[data-check-path]');
const holdTitle = document.querySelector('[data-hold-title]');
const holdPct = document.querySelector('[data-hold-pct]');
const statusPill = document.querySelector('[data-status-pill]');
const statusText = document.querySelector('[data-status-text]');
const kicker = document.querySelector('[data-kicker]');
const hintText = document.querySelector('[data-hint-text]');
const resetBtn = document.querySelector('[data-reset]');

const charge = { value: 0 };
let isHolding = false;
let isConfirmed = false;
let holdTween = null;

function initState() {
  isHolding = false;
  isConfirmed = false;
  charge.value = 0;
  if (holdTween) holdTween.kill();

  gsap.set(ringProgress, { drawSVG: '0%', stroke: CHARGE_COLOR });
  gsap.set(checkPath, { drawSVG: '0%' });
  gsap.set(checkSvg, { autoAlpha: 0, scale: 0.7 });
  gsap.set(lockSvg, { autoAlpha: 1, scale: 1 });
  gsap.set(core, {
    scale: 1,
    borderColor: 'rgba(237, 241, 248, 0.12)',
    background: 'radial-gradient(120% 120% at 50% 25%, #1c2333 0%, #111622 72%)',
  });
  gsap.set(halo, {
    scale: 0.88,
    opacity: 0.2,
    background: 'radial-gradient(circle, rgba(240, 180, 41, 0.24) 0%, rgba(240, 180, 41, 0) 70%)',
  });
  gsap.set(pulse, { scale: 0.92, autoAlpha: 0 });
  gsap.set(statusPill, {
    backgroundColor: 'rgba(240, 180, 41, 0.12)',
    borderColor: 'rgba(240, 180, 41, 0.34)',
    color: '#f6c453',
  });
  gsap.set(kicker, { color: CHARGE_COLOR });
  gsap.set(resetBtn, { autoAlpha: 0 });

  holdTitle.textContent = 'Hold to confirm';
  holdPct.textContent = '00%';
  statusText.textContent = 'Awaiting signature';
  hintText.textContent = 'Press and hold for 1.6s to sign';
}

function renderCharge() {
  const pct = Math.round(charge.value * 100);
  gsap.set(ringProgress, { drawSVG: `0% ${pct}%` });
  holdPct.textContent = `${String(pct).padStart(2, '0')}%`;
  gsap.set(halo, {
    scale: 0.88 + charge.value * 0.34,
    opacity: 0.2 + charge.value * 0.65,
  });
}

function confirmHold() {
  isHolding = false;
  isConfirmed = true;
  charge.value = 1;
  renderCharge();

  holdTitle.textContent = 'Authorized';
  holdPct.textContent = '100% · Signed';
  statusText.textContent = 'Authorized · Batch #409';
  hintText.textContent = 'Transfer queued for settlement';

  const tl = gsap.timeline();
  tl.to(core, {
    scale: 1,
    borderColor: 'rgba(45, 212, 136, 0.55)',
    background: 'radial-gradient(120% 120% at 50% 25%, #123326 0%, #0d1d17 76%)',
    duration: 0.42,
    ease: 'back.out(2)',
  }, 0);
  tl.to(ringProgress, { stroke: CONFIRM_COLOR, duration: 0.3 }, 0);
  tl.to(halo, {
    scale: 1.25,
    opacity: 0.72,
    background: 'radial-gradient(circle, rgba(45, 212, 136, 0.32) 0%, rgba(45, 212, 136, 0) 70%)',
    duration: 0.45,
  }, 0);
  tl.fromTo(pulse, { scale: 0.96, autoAlpha: 0.9 }, { scale: 1.38, autoAlpha: 0, duration: 0.75, ease: 'power2.out' }, 0);
  tl.to(lockSvg, { autoAlpha: 0, scale: 0.5, duration: 0.2, ease: 'power2.in' }, 0);
  tl.to(checkSvg, { autoAlpha: 1, scale: 1.05, duration: 0.3, ease: 'back.out(2)' }, 0.1);
  tl.to(checkPath, { drawSVG: '0% 100%', duration: 0.4, ease: 'power2.out' }, 0.14);
  tl.to(statusPill, {
    backgroundColor: 'rgba(45, 212, 136, 0.14)',
    borderColor: 'rgba(45, 212, 136, 0.45)',
    color: CONFIRM_COLOR,
    duration: 0.35,
  }, 0);
  tl.to(kicker, { color: CONFIRM_COLOR, duration: 0.35 }, 0);
  tl.to(resetBtn, { autoAlpha: 1, duration: 0.35 }, 0.25);
}

function startHold() {
  if (isConfirmed || isHolding) return;
  isHolding = true;
  if (holdTween) holdTween.kill();

  holdTitle.textContent = 'Authorizing…';
  gsap.to(core, {
    scale: PRESS_SCALE,
    borderColor: 'rgba(240, 180, 41, 0.5)',
    duration: 0.22,
    ease: 'power2.out',
  });

  const remaining = Math.max(0.05, (1 - charge.value) * HOLD_DURATION);
  holdTween = gsap.to(charge, {
    value: 1,
    duration: remaining,
    ease: 'none',
    onUpdate: renderCharge,
    onComplete: confirmHold,
  });
}

function cancelHold() {
  if (!isHolding || isConfirmed) return;
  isHolding = false;
  if (holdTween) holdTween.kill();

  holdTitle.textContent = 'Hold to confirm';
  gsap.to(core, {
    scale: 1,
    borderColor: 'rgba(237, 241, 248, 0.12)',
    duration: 0.28,
    ease: 'power2.out',
  });

  holdTween = gsap.to(charge, {
    value: 0,
    duration: Math.max(0.12, charge.value * CANCEL_DURATION),
    ease: 'power2.out',
    onUpdate: renderCharge,
  });
}

initState();

button.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  startHold();
});
window.addEventListener('pointerup', cancelHold);
window.addEventListener('pointercancel', cancelHold);

button.addEventListener('keydown', (event) => {
  if ((event.code === 'Space' || event.code === 'Enter') && !event.repeat) {
    event.preventDefault();
    startHold();
  }
});
button.addEventListener('keyup', (event) => {
  if (event.code === 'Space' || event.code === 'Enter') {
    cancelHold();
  }
});

resetBtn.addEventListener('click', initState);
