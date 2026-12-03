/**
 * Horizontal staggered strips page transition.
 * Full-width horizontal louver bands sweep in from the left in a staggered cascade to cover
 * the outgoing view, swap views at peak cover, and sweep out to the right to reveal the next.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIP_COUNT = 7; // number of horizontal louver strips
const COVER_DURATION = 0.66; // seconds each band takes to slide in across the viewport
const EXIT_DURATION = 0.68; // seconds each band takes to slide out to reveal
const STAGGER = 0.055; // seconds between successive horizontal bands
const HOLD = 0.03; // pause at full cover before sweeping out
const EASE_IN = 'power3.inOut';
const EASE_OUT = 'power2.out';
// ---------------------------------------------------------------------------------------------

const BAND_COLORS = [
  '#111722',
  '#161e2e',
  '#1b2538',
  '#1f2b42',
  '#182235',
  '#131b2b',
  '#0f1522',
];

const views = [...document.querySelectorAll('[data-view]')];
const bandsEl = document.querySelector('[data-bands]');

bandsEl.style.gridTemplateRows = `repeat(${STRIP_COUNT}, 1fr)`;
const bands = [];
for (let i = 0; i < STRIP_COUNT; i++) {
  const band = document.createElement('div');
  band.className = 'band';
  band.style.background = BAND_COLORS[i % BAND_COLORS.length];
  band.innerHTML = `<span class="band-code">BAND 0${i + 1}</span><span class="band-rule"></span><span class="band-label">SWEEP</span>`;
  bandsEl.appendChild(band);
  bands.push(band);
  gsap.set(band, { xPercent: -102 });
}

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % views.length;
  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];
  const goingForward = nextIndex === 1;
  const fromX = goingForward ? -102 : 102;
  const toX = goingForward ? 102 : -102;

  gsap.set(bands, { xPercent: fromX });

  const coverTotal = COVER_DURATION + (STRIP_COUNT - 1) * STAGGER;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  // Phase 1: horizontal bands slide in with top-to-bottom stagger.
  tl.to(
    bands,
    {
      xPercent: 0,
      duration: COVER_DURATION,
      stagger: STAGGER,
      ease: EASE_IN,
    },
    0
  );

  // Swap views under full cover.
  tl.call(
    () => {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      const bg = nextIndex === 0 ? '#0b0e14' : '#ebe7df';
      document.documentElement.style.background = bg;
      document.body.style.background = bg;
      activeIndex = nextIndex;
    },
    null,
    coverTotal
  );

  // Phase 2: horizontal bands exit in the same direction with matching stagger.
  const exitStart = coverTotal + HOLD;
  tl.to(
    bands,
    {
      xPercent: toX,
      duration: EXIT_DURATION,
      stagger: STAGGER,
      ease: EASE_OUT,
    },
    exitStart
  );

  const incomingCopy = incoming.querySelector('.copy-col');
  const incomingImg = incoming.querySelector('.artwork img');
  tl.fromTo(
    incomingCopy,
    { x: goingForward ? -32 : 32, opacity: 0.35 },
    { x: 0, opacity: 1, duration: 0.72, ease: 'power3.out', immediateRender: false },
    exitStart + 0.14
  );
  tl.fromTo(
    incomingImg,
    { scale: 1.08 },
    { scale: 1, duration: 0.85, ease: 'power3.out', immediateRender: false },
    exitStart + 0.08
  );
}

document.querySelectorAll('[data-transition]').forEach((btn) => {
  btn.addEventListener('click', runTransition);
});
