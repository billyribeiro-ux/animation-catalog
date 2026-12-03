/**
 * Soft vertical pleated theater curtains parting toward the edges on scroll.
 *
 * Left and right curtain wings each hold PLEATS_PER_WING velvet-shaded bands. Scrubbing scroll
 * compresses each wing horizontally toward its proscenium edge (`scaleX` from 1 down to REST_SCALE)
 * with subtle inward drape sway while the spotlighted theatrical act rises into full view behind.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the pleated curtains lag behind scroll
const PLEATS_PER_WING = 8; // vertical velvet folds inside each curtain wing
const REST_SCALE = 0.22; // compressed edge width fraction when curtains are fully parted
const DRAPE_SWAY = 4.5; // gentle fabric shear angle at mid-parting (degrees)
const STAGE_ZOOM = 1.07; // subtle initial scale of the stage scene revealed behind the curtains
// ---------------------------------------------------------------------------------------------

const leftWing = document.querySelector('[data-wing="left"]');
const rightWing = document.querySelector('[data-wing="right"]');
const stageEl = document.querySelector('[data-stage]');
const crest = document.querySelector('[data-crest]');
const openOut = document.querySelector('[data-open]');

// Build vertical pleated velvet bands inside both wings.
[leftWing, rightWing].forEach((wing) => {
  for (let i = 0; i < PLEATS_PER_WING; i++) {
    const pleat = document.createElement('div');
    pleat.className = 'pleat';
    wing.appendChild(pleat);
  }
});

// Set clean closed-curtain state outside the scrubbed timeline.
gsap.set([leftWing, rightWing], { scaleX: 1, skewX: 0 });
gsap.set(stageEl, { scale: STAGE_ZOOM, opacity: 0.45 });
gsap.set(crest, { opacity: 1, y: 0, scale: 1 });

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const eased = p * p * (3 - 2 * p);
  const scaleX = 1 - (1 - REST_SCALE) * eased;
  const sway = Math.sin(p * Math.PI) * DRAPE_SWAY;

  gsap.set(leftWing, { scaleX, skewX: -sway });
  gsap.set(rightWing, { scaleX, skewX: sway });

  const stageScale = STAGE_ZOOM - (STAGE_ZOOM - 1) * eased;
  const stageOpacity = 0.45 + 0.55 * Math.min(1, p * 1.4);
  gsap.set(stageEl, { scale: stageScale, opacity: stageOpacity });

  const crestAlpha = Math.max(0, 1 - p * 3.2);
  gsap.set(crest, { opacity: crestAlpha, y: -26 * (1 - crestAlpha), scale: 1 - 0.06 * (1 - crestAlpha) });

  openOut.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
}

render(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    render(state.progress);
  },
});
