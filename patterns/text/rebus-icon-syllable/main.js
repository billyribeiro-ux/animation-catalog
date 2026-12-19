/**
 * Rebus icon syllable. Three pictogram cards — a bee, a leaf and a key — sit face up; each
 * flips in turn to the syllable it sounds like, and the syllables then slide together
 * beneath into the fused phrase BELIEF IS KEY. A repeating master timeline carries the
 * whole sequence; its zero latches when the fonts are ready, so the staged beats land
 * where the captures are scheduled.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DUR = 0.6;    // seconds a card takes to flip to its syllable
const DROP_DUR = 0.4;    // seconds a syllable takes to land in the phrase line
const FUSE_AT = 3.9;     // seconds in, when BE and LIEF slide together
const SETTLE_AT = 4.5;   // seconds in, when the fused phrase is complete
const HOLD_UNTIL = 8.6;  // seconds the finished phrase holds before the reset
const LOOP_AT = 9.1;     // seconds of the whole loop
// ---------------------------------------------------------------------------------------------

const phaseText = document.querySelector('[data-phase] b');
let lastLabel = '';
let t0 = null;

// Idle: the three cards breathe on the spot while they wait.
gsap.to('.card', { y: -7, duration: 1.7, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 0.22 });

document.fonts.ready.then(() => {
  t0 = performance.now();
  const tl = gsap.timeline({ repeat: -1 });
  tl.to('#bee .inner', { rotationY: 180, duration: FLIP_DUR, ease: 'power3.inOut' }, 1.2)
    .fromTo('[data-w="be"]', { autoAlpha: 0, yPercent: -46 }, { autoAlpha: 1, yPercent: 0, duration: DROP_DUR, ease: 'power3.out' }, 1.9)
    .to('#leaf .inner', { rotationY: 180, duration: FLIP_DUR, ease: 'power3.inOut' }, 2.35)
    .fromTo('[data-w="lief"]', { autoAlpha: 0, yPercent: -46 }, { autoAlpha: 1, yPercent: 0, duration: DROP_DUR, ease: 'power3.out' }, 3.05)
    .to('#key .inner', { rotationY: 180, duration: FLIP_DUR, ease: 'power3.inOut' }, 3.4)
    .fromTo('[data-w="key"]', { autoAlpha: 0, yPercent: -46 }, { autoAlpha: 1, yPercent: 0, duration: DROP_DUR, ease: 'power3.out' }, 4.05)
    .to('[data-w="be"]', { marginRight: '0.03em', duration: 0.6, ease: 'power2.inOut' }, FUSE_AT)
    .to('[data-phrase]', { letterSpacing: '-0.012em', duration: 0.6, ease: 'power2.inOut' }, FUSE_AT)
    .fromTo('[data-is]', { autoAlpha: 0, yPercent: 40 }, { autoAlpha: 1, yPercent: 0, duration: 0.4, ease: 'power2.out' }, 4.1)
    .to('[data-w="key"]', { color: '#e2683c', duration: 0.4, ease: 'power2.out' }, 4.1)
    .to('[data-phrase] span', { autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, HOLD_UNTIL)
    .to('.inner', { rotationY: 0, duration: 0.45, ease: 'power2.inOut' }, HOLD_UNTIL + 0.05)
    .set('[data-w="be"]', { marginRight: '0.34em' }, LOOP_AT - 0.05)
    .set('[data-phrase]', { letterSpacing: '0.02em' }, LOOP_AT - 0.05)
    .set('[data-w="key"]', { color: '#f0e7d3' }, LOOP_AT - 0.05);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    tl.progress(SETTLE_AT / LOOP_AT).pause();
  }
});

// The phase chip follows the timeline's clock, never ahead of the drawing.
gsap.ticker.add(() => {
  if (t0 === null) return;
  const t = ((performance.now() - t0) / 1000) % LOOP_AT;
  const label = t < 1.2 ? 'reading the pictures' : t < SETTLE_AT ? 'translating' : t < HOLD_UNTIL ? 'the phrase reads' : 'reading the pictures';
  if (label !== lastLabel) {
    lastLabel = label;
    phaseText.textContent = label;
  }
});
