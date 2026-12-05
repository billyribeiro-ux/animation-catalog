/**
 * Twelve-bar staggered horizontal scale curtain transition. Twelve vertical columns scale
 * from 0 to 100% width in a left-to-right stagger to cover the outgoing view, flip their
 * transform origin to the right edge as the scene swaps underneath, and shrink away cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 12; // number of vertical bars spanning the viewport width
const BAR_DURATION = 0.3; // seconds for a single bar to scale from 0 to 1 (or 1 to 0)
const STAGGER = 0.025; // seconds between successive bars starting their motion
const HOLD = 0.025; // brief beat at full coverage while views swap
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const grid = document.querySelector('[data-grid]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');

const LABELS = ['View Main Hall Program', 'Return to Festival Hero'];

grid.style.gridTemplateColumns = `repeat(${BAR_COUNT}, 1fr)`;
const bars = Array.from({ length: BAR_COUNT }, () => {
  const bar = document.createElement('div');
  bar.className = 'bar';
  grid.appendChild(bar);
  return bar;
});

let current = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % scenes.length;

  gsap.set(bars, { scaleX: 0, transformOrigin: 'left center' });

  const coverEnd = BAR_DURATION + (BAR_COUNT - 1) * STAGGER;

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      gsap.set(bars, { scaleX: 0, transformOrigin: 'left center' });
      busy = false;
    },
  });

  // Phase 1: bars grow horizontally from 0 to 100% width across the screen
  tl.to(bars, { scaleX: 1, duration: BAR_DURATION, stagger: STAGGER, ease: EASE }, 0);

  // Midpoint: swap visible scene and switch transformOrigin so bars retract forward
  tl.call(
    () => {
      scenes[current].classList.remove('is-current');
      scenes[next].classList.add('is-current');
      labelEl.textContent = LABELS[next];
      gsap.set(bars, { transformOrigin: 'right center' });
    },
    [],
    coverEnd,
  );

  // Phase 2: bars shrink horizontally from 100% back to 0% width to unveil incoming scene
  tl.to(bars, { scaleX: 0, duration: BAR_DURATION, stagger: STAGGER, ease: EASE }, coverEnd + HOLD);
}

trigger.addEventListener('click', runTransition);
