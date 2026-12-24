/**
 * Marking through ghost gray transition.
 *
 * Inspired by dance rehearsal "marking": the current full-colour view drains into a muted,
 * desaturated ghost-gray state with half-energy drift and rehearsal floor markings, holds
 * briefly in the mark, then floods back at full speed and full saturation as the incoming page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_DURATION = 0.45; // seconds to drain colour into ghost-gray marking
const MARK_HOLD = 0.92; // seconds spent in the half-energy ghost-gray state
const FLOOD_DURATION = 0.52; // seconds for full-colour Act II to flood back across the frame
const HALF_ENERGY_DRIFT = 22; // px gentle half-energy drift while marking
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageA = document.querySelector('[data-stage-a]');
const stageB = document.querySelector('[data-stage-b]');
const gridA = document.querySelector('[data-grid-a]');
const gridB = document.querySelector('[data-grid-b]');
const ghostEcho = document.querySelector('[data-ghost-echo]');
const rehearsal = document.querySelector('[data-rehearsal]');
const triggerBtn = document.querySelector('[data-trigger]');
const returnBtn = document.querySelector('[data-return]');

let activeView = 'a';
let busy = false;
let tl = null;

function setSettled(which) {
  activeView = which;
  const isB = which === 'b';
  gsap.set(stageA, {
    filter: 'grayscale(0) contrast(1) brightness(1)',
    pointerEvents: isB ? 'none' : 'auto',
  });
  gsap.set(gridA, { x: 0, scale: 1, opacity: 1 });
  gsap.set(ghostEcho, { opacity: 0, x: 0, y: 0 });
  gsap.set(rehearsal, { opacity: 0 });
  gsap.set(stageB, {
    clipPath: isB ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
    pointerEvents: isB ? 'auto' : 'none',
  });
  gsap.set(gridB, { x: 0, scale: 1 });
  stageA.setAttribute('aria-hidden', String(isB));
  stageB.setAttribute('aria-hidden', String(!isB));
}

function playToB() {
  if (busy || activeView === 'b') return;
  if (tl) tl.kill();

  if (reduced) {
    setSettled('b');
    return;
  }

  busy = true;
  const floodStart = DROP_DURATION + MARK_HOLD; // ~1.37s -> finishes ~1.89s

  gsap.set(stageB, { clipPath: 'inset(0 100% 0 0)', pointerEvents: 'none' });
  gsap.set(gridB, { x: -28, scale: 1.02 });

  tl = gsap.timeline({
    onComplete() {
      busy = false;
      setSettled('b');
    },
  });

  // 1. Drop to ghost-gray rehearsal state (0 -> 0.45s)
  tl.to(
    stageA,
    {
      filter: 'grayscale(1) contrast(0.76) brightness(1.08)',
      duration: DROP_DURATION,
      ease: 'power2.out',
    },
    0
  );
  tl.to(
    gridA,
    {
      scale: 0.965,
      opacity: 0.72,
      duration: DROP_DURATION,
      ease: 'power2.out',
    },
    0
  );
  tl.to(
    rehearsal,
    {
      opacity: 1,
      duration: DROP_DURATION,
      ease: 'power2.out',
    },
    0.08
  );
  tl.to(
    ghostEcho,
    {
      opacity: 1,
      x: 16,
      y: -12,
      duration: DROP_DURATION,
      ease: 'power2.out',
    },
    0.1
  );

  // 2. Half-energy marking drift (0.45s -> 1.37s, squarely visible at ~1.05s capture)
  tl.to(
    gridA,
    {
      x: -HALF_ENERGY_DRIFT,
      duration: MARK_HOLD,
      ease: 'sine.inOut',
    },
    DROP_DURATION
  );
  tl.to(
    ghostEcho,
    {
      x: -14,
      y: 10,
      duration: MARK_HOLD,
      ease: 'sine.inOut',
    },
    DROP_DURATION
  );

  // 3. Real show floods back in full colour and full speed (1.37s -> 1.89s)
  tl.to(
    stageB,
    {
      clipPath: 'inset(0 0% 0 0)',
      duration: FLOOD_DURATION,
      ease: 'power3.inOut',
    },
    floodStart
  );
  tl.to(
    gridB,
    {
      x: 0,
      scale: 1,
      duration: FLOOD_DURATION,
      ease: 'power3.out',
    },
    floodStart
  );
  tl.to(
    rehearsal,
    {
      opacity: 0,
      duration: 0.24,
      ease: 'power2.in',
    },
    floodStart + 0.08
  );
}

function playToA() {
  if (busy || activeView === 'a') return;
  if (tl) tl.kill();

  if (reduced) {
    setSettled('a');
    return;
  }

  busy = true;
  gsap.set(stageA, { filter: 'grayscale(1) contrast(0.78) brightness(1.06)' });
  gsap.set(gridA, { x: 0, scale: 0.97, opacity: 0.8 });

  tl = gsap.timeline({
    onComplete() {
      busy = false;
      setSettled('a');
    },
  });

  tl.to(stageB, { clipPath: 'inset(0 0% 0 100%)', duration: 0.45, ease: 'power3.inOut' }, 0);
  tl.to(
    stageA,
    { filter: 'grayscale(0) contrast(1) brightness(1)', duration: 0.45, ease: 'power2.out' },
    0.25
  );
  tl.to(gridA, { scale: 1, opacity: 1, duration: 0.45, ease: 'power2.out' }, 0.25);
}

triggerBtn.addEventListener('click', playToB);
returnBtn.addEventListener('click', playToA);

setSettled('a');
