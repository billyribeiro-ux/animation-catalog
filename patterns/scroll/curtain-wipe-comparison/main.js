/**
 * Curtain Wipe Comparison: scroll scrubs a diagonal polygon clip-path across a wireframe
 * topology layer to progressively unveil the full-bleed rendered artwork beneath, with a
 * synchronized diagonal seam line and live percentage badge tracking the split.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the wipe lags behind scroll
const SLANT = 16; // horizontal % delta between top and bottom of the diagonal edge
const START_CENTER = 86; // % position of the diagonal center at scroll 0 (mostly wireframe)
const END_CENTER = 14; // % position of the diagonal center at scroll 100% (mostly rendered)
// ---------------------------------------------------------------------------------------------

const wireframe = document.querySelector('[data-wireframe]');
const seamLine = document.querySelector('[data-seam-line]');
const seamGlow = document.querySelector('[data-seam-glow]');
const badge = document.querySelector('[data-badge]');
const pctEl = document.querySelector('[data-pct]');

const wipe = { progress: 0 };

function applyWipe(progress) {
  const center = START_CENTER + (END_CENTER - START_CENTER) * progress;
  const topX = Math.max(0, Math.min(100, center + SLANT * 0.5));
  const botX = Math.max(0, Math.min(100, center - SLANT * 0.5));

  wireframe.style.clipPath = `polygon(0% 0%, ${topX.toFixed(2)}% 0%, ${botX.toFixed(2)}% 100%, 0% 100%)`;

  seamLine.setAttribute('x1', topX.toFixed(2));
  seamLine.setAttribute('x2', botX.toFixed(2));
  seamGlow.setAttribute('x1', topX.toFixed(2));
  seamGlow.setAttribute('x2', botX.toFixed(2));

  const renderedPct = Math.round((1 - center / 100) * 100);
  badge.style.left = `${center.toFixed(2)}%`;
  pctEl.textContent = `${String(renderedPct).padStart(2, '0')}%`;
}

// Render initial diagonal comparison split synchronously
applyWipe(0);

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(
  wipe,
  {
    progress: 1,
    ease: 'none',
    duration: 1,
    onUpdate() {
      applyWipe(wipe.progress);
    },
  },
  0,
);
