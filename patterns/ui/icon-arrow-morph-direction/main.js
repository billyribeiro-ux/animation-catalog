/**
 * Directional arrow morph: the shaft flexes into an arc while the chevron head folds through
 * a vertical midpoint and unfolds facing the opposite direction, keeping motion continuous
 * across the swap.
 */
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(MorphSVGPlugin, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const HALF_DURATION = 0.85; // seconds for each half of the morph (total = 2x)
const ARC_LIFT = 18; // px vertical bow of the shaft at the midpoint
const EASE_IN = 'power2.inOut';
const EASE_OUT = 'back.out(1.4)';
// ---------------------------------------------------------------------------------------------

const PATHS = {
  shaftRight: 'M 22 48 Q 48 48 70 48',
  shaftMid: `M 32 48 Q 48 ${48 - ARC_LIFT} 64 48`,
  shaftLeft: 'M 74 48 Q 48 48 26 48',
  headRight: 'M 52 30 L 72 48 L 52 66',
  headMid: 'M 48 30 L 48 48 L 48 66',
  headLeft: 'M 44 30 L 24 48 L 44 66',
};

const btn = document.querySelector('[data-arrow-btn]');
const shaft = document.querySelector('[data-shaft]');
const head = document.querySelector('[data-head]');
const ring = document.querySelector('[data-ring]');
const flow = document.querySelector('[data-flow]');
const badge = document.querySelector('[data-badge]');
const leg = document.querySelector('[data-leg]');
const leftRole = document.querySelector('[data-left-role]');
const rightRole = document.querySelector('[data-right-role]');
const heading = document.querySelector('[data-heading]');
const transit = document.querySelector('[data-transit]');
const slot = document.querySelector('[data-slot]');

gsap.set(ring, { drawSVG: '0% 25%' });
gsap.set(flow, { scaleX: 1, transformOrigin: 'left center' });

let reversed = false;
let activeTl = null;

function applyDirection(toLeft) {
  if (activeTl) activeTl.kill();

  const tl = gsap.timeline();
  activeTl = tl;

  // Phase 1: shaft arches upward and compresses while the chevron folds to center.
  tl.to(btn, { scale: 0.94, duration: 0.3, ease: 'power2.out' }, 0)
    .to(
      shaft,
      {
        morphSVG: PATHS.shaftMid,
        stroke: '#c84b22',
        duration: HALF_DURATION,
        ease: EASE_IN,
      },
      0
    )
    .to(
      head,
      {
        morphSVG: PATHS.headMid,
        stroke: '#c84b22',
        duration: HALF_DURATION,
        ease: EASE_IN,
      },
      0
    )
    .to(
      ring,
      {
        drawSVG: toLeft ? '0% 65%' : '35% 100%',
        duration: HALF_DURATION,
        ease: 'power2.inOut',
      },
      0
    )
    .to(
      flow,
      {
        scaleX: 0.12,
        transformOrigin: toLeft ? 'right center' : 'left center',
        duration: HALF_DURATION,
        ease: 'power2.inOut',
      },
      0
    )
    .call(
      () => {
        badge.classList.toggle('is-reversed', toLeft);
        badge.textContent = toLeft ? 'Return' : 'Outbound';
        leg.textContent = toLeft ? 'Leg 02 · Westbound' : 'Leg 01 · Eastbound';
        leftRole.textContent = toLeft ? 'Destination' : 'Origin';
        rightRole.textContent = toLeft ? 'Origin' : 'Destination';
        heading.textContent = toLeft ? '294° WNW' : '062° ENE';
        transit.textContent = toLeft ? '13h 15m' : '11h 40m';
        slot.textContent = toLeft ? 'Bay 03 → Bay 14' : 'Bay 14 → Bay 03';
      },
      null,
      HALF_DURATION
    )
    // Phase 2: arrow extends into the opposite bearing and settles.
    .to(btn, { scale: 1, duration: 0.55, ease: 'elastic.out(1, 0.55)' }, HALF_DURATION)
    .to(
      shaft,
      {
        morphSVG: toLeft ? PATHS.shaftLeft : PATHS.shaftRight,
        stroke: '#191714',
        duration: HALF_DURATION,
        ease: EASE_OUT,
      },
      HALF_DURATION
    )
    .to(
      head,
      {
        morphSVG: toLeft ? PATHS.headLeft : PATHS.headRight,
        stroke: '#191714',
        duration: HALF_DURATION,
        ease: EASE_OUT,
      },
      HALF_DURATION
    )
    .to(
      ring,
      {
        drawSVG: toLeft ? '50% 100%' : '0% 25%',
        duration: HALF_DURATION,
        ease: 'power2.out',
      },
      HALF_DURATION
    )
    .to(
      flow,
      {
        scaleX: 1,
        transformOrigin: toLeft ? 'right center' : 'left center',
        duration: HALF_DURATION,
        ease: 'power3.out',
      },
      HALF_DURATION
    );
}

btn.addEventListener('click', () => {
  reversed = !reversed;
  applyDirection(reversed);
});
