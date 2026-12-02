/**
 * Text curtain: five full-bleed rows of oversized display typography sweep across the
 * viewport from alternating sides, mask the underlying view swap at full coverage, and
 * sweep clear to reveal the incoming edition.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const IN_DURATION = 0.42; // seconds for each typographic band to cover the viewport
const OUT_DURATION = 0.42; // seconds for each band to exit past the opposite edge
const HOLD = 0.24; // seconds the full-screen text curtain holds over the view swap
const BAND_STAGGER = 0.03; // seconds between consecutive rows
const DRIFT_PERCENT = 18; // horizontal kinetic lettering travel across each band
const EASE = 'power3.inOut'; // band sweep easing curve
// ---------------------------------------------------------------------------------------------

const LABELS = [
  ['ARCHIVE 09', 'DAYLIGHT', 'MONOLITH', 'PRINT GRID', 'EDITION 09'],
  ['ARCHIVE 10', 'NOCTURNE', 'MONOLITH', 'NIGHT PRESS', 'EDITION 10'],
];

const views = [...document.querySelectorAll('[data-view]')];
const curtain = document.querySelector('[data-curtain]');
const bands = [...document.querySelectorAll('[data-band]')];
const marquees = [...document.querySelectorAll('[data-marquee]')];

let current = 0;
let busy = false;

function setCurtainCopy(targetIndex) {
  const words = LABELS[targetIndex];
  marquees.forEach((node, index) => {
    const word = words[index % words.length];
    node.innerHTML = `${word}<em>/</em>${word}<em>/</em>${word}<em>/</em>${word}`;
  });
}

function showView(index) {
  views.forEach((view, idx) => {
    const theme = idx === 0 ? 'view--day' : 'view--night';
    view.className = `view ${theme} ${idx === index ? 'is-active' : 'is-hidden'}`;
  });
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  setCurtainCopy(next);
  gsap.set(curtain, { autoAlpha: 1 });
  bands.forEach((band, index) => {
    const dir = index % 2 === 0 ? -1 : 1;
    gsap.set(band, { xPercent: dir * 102 });
    gsap.set(marquees[index], { xPercent: dir * -DRIFT_PERCENT * 0.6 });
  });

  const closeEnd = IN_DURATION + (bands.length - 1) * BAND_STAGGER;
  const openStart = closeEnd + HOLD;
  const total = openStart + OUT_DURATION + (bands.length - 1) * BAND_STAGGER;

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(curtain, { autoAlpha: 0 });
      current = next;
      busy = false;
    },
  });

  bands.forEach((band, index) => {
    const dir = index % 2 === 0 ? -1 : 1;
    const delay = index * BAND_STAGGER;
    tl.to(band, { xPercent: 0, duration: IN_DURATION, ease: EASE }, delay);
    tl.to(band, { xPercent: -dir * 102, duration: OUT_DURATION, ease: EASE }, openStart + delay);
    tl.to(
      marquees[index],
      { xPercent: dir * DRIFT_PERCENT, duration: total, ease: 'none' },
      0,
    );
  });

  tl.call(() => showView(next), null, closeEnd + HOLD * 0.35);
}

document.querySelectorAll('[data-trigger]').forEach((button) => {
  button.addEventListener('click', () => transitionTo(current === 0 ? 1 : 0));
});
