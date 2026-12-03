/**
 * Vertical ribbons stagger-up transition.
 * Nine vertical color ribbons rise from the bottom edge in a staggered wave, swap the active
 * view at full coverage, and continue upward out of the top of the viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RIBBON_COUNT = 9; // number of vertical color ribbons across the viewport
const RISE_DURATION = 0.62; // seconds for one ribbon to rise from bottom to cover
const EXIT_DURATION = 0.62; // seconds for one ribbon to continue upward out of view
const STAGGER = 0.068; // seconds between adjacent ribbons in the wave
const HOLD_BEAT = 0.04; // short overlap beat before the exit wave lifts away
const COLORS = [
  '#b83b28',
  '#d95d2b',
  '#e69435',
  '#d8b63e',
  '#4c9472',
  '#1f7382',
  '#244e8c',
  '#563c7a',
  '#1c2430',
];
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const container = document.querySelector('[data-ribbons]');

container.style.gridTemplateColumns = `repeat(${RIBBON_COUNT}, 1fr)`;

const ribbons = [];
for (let i = 0; i < RIBBON_COUNT; i++) {
  const el = document.createElement('div');
  el.className = 'ribbon';
  el.style.background = COLORS[i % COLORS.length];
  el.innerHTML = `<span class="ribbon-index">${String(i + 1).padStart(2, '0')}</span><span class="ribbon-index">↑</span>`;
  container.appendChild(el);
  ribbons.push(el);
}

gsap.set(ribbons, { yPercent: 104, autoAlpha: 0 });

let activeIndex = 0;
let busy = false;

function swapScene(nextIndex) {
  scenes.forEach((scene, index) => {
    scene.classList.toggle('is-active', index === nextIndex);
  });
  activeIndex = nextIndex;
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % scenes.length;
  const waveSpan = (RIBBON_COUNT - 1) * STAGGER;
  const coveredAt = RISE_DURATION + waveSpan;
  const exitStart = coveredAt * 0.96 + HOLD_BEAT;

  gsap.set(ribbons, { yPercent: 104, autoAlpha: 1 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(ribbons, { yPercent: 104, autoAlpha: 0 });
      busy = false;
    },
  });

  tl.to(
    ribbons,
    {
      yPercent: 0,
      duration: RISE_DURATION,
      stagger: STAGGER,
      ease: 'power2.inOut',
    },
    0,
  )
    .call(() => swapScene(nextIndex), null, coveredAt * 0.94)
    .to(
      ribbons,
      {
        yPercent: -104,
        duration: EXIT_DURATION,
        stagger: STAGGER,
        ease: 'power2.inOut',
      },
      exitStart,
    );
}

triggers.forEach((button) => {
  button.addEventListener('click', runTransition);
});
