/**
 * Darkroom enlarger dodge. A click opens the shutter: the enlarger lamp floods the tray,
 * the dodging hand rides the cursor and holds back the light in one patch of the paper,
 * then the print develops out of the blank sheet — fading up through sepia to full
 * contrast with a burned edge and a wet sheen. A GSAP timeline plays the whole pass; the
 * dodge patch keeps its place in the finished print.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EXPOSE_END = 1.35; // click-time seconds when the shutter closes
const DEV_END = 2.3; // click-time seconds when development completes
const EXPOSE_READ = 9; // seconds of exposure shown on the timer
const DODGE_RADIUS = 110; // px of the held-back circle on the paper
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const stage = document.querySelector('.stage');
const beam = document.querySelector('[data-beam]');
const hand = document.querySelector('[data-hand]');
const lensglow = document.querySelector('[data-lensglow]');
const latent = document.querySelector('[data-latent]');
const dodge = document.querySelector('[data-dodge]');
const flash = document.querySelector('[data-flash]');
const burn = document.querySelector('[data-burn]');
const timerEl = document.querySelector('[data-timer]');
const statusEl = document.querySelector('[data-status]');
const hint = document.querySelector('[data-hint]');
const print = document.querySelector('.print');

// The hand and the held-back patch ride the pointer.
stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  hand.style.transform = `translate(${x - 95}px, ${y - 85}px)`;
  const pr = print.getBoundingClientRect();
  const dx = Math.max(0, Math.min(pr.width, e.clientX - pr.left));
  const dy = Math.max(0, Math.min(pr.height, e.clientY - pr.top));
  stage.style.setProperty('--dx', `${dx.toFixed(0)}px`);
  stage.style.setProperty('--dy', `${dy.toFixed(0)}px`);
});

const clock = { v: 0 };
const tl = gsap.timeline({
  paused: true,
  onComplete() {
    statusEl.textContent = 'fixed \u00B7 f/8';
    stage.classList.add('done');
  },
});

tl.call(() => {
  statusEl.textContent = 'exposing';
  hint.classList.add('off');
}, null, 0);
tl.to(clock, {
  v: EXPOSE_READ,
  duration: EXPOSE_END,
  ease: 'power1.inOut',
  onUpdate: () => {
    timerEl.textContent = clock.v.toFixed(1);
  },
}, 0);
tl.fromTo(lensglow, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: 'power1.out' }, 0);
tl.fromTo(beam, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power1.out' }, 0);
tl.fromTo(hand, { opacity: 0 }, { opacity: 1, duration: 0.22 }, 0);
tl.fromTo(flash, { opacity: 0 }, { opacity: 0.95, duration: 0.3 }, 0.04);
tl.to([lensglow, beam, hand, flash], { opacity: 0, duration: 0.26, ease: 'power1.in' }, EXPOSE_END - 0.26);
tl.call(() => {
  statusEl.textContent = 'developing';
}, null, EXPOSE_END);
tl.fromTo(
  latent,
  { opacity: 0, filter: 'sepia(1) contrast(0.35) brightness(1.3)' },
  { opacity: 1, filter: 'sepia(0.14) contrast(1.06) brightness(1)', duration: DEV_END - EXPOSE_END, ease: 'power1.inOut' },
  EXPOSE_END
);
tl.fromTo(dodge, { opacity: 0 }, { opacity: 1, duration: 0.5 }, EXPOSE_END + 0.12);
tl.fromTo(burn, { opacity: 0 }, { opacity: 0.9, duration: 0.55 }, EXPOSE_END + 0.08);

let started = false;
stage.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (tl.isActive()) return;
  if (started) stage.classList.remove('done');
  started = true;
  clock.v = 0;
  timerEl.textContent = '0.0';
  tl.restart();
});
