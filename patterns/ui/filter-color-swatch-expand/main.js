/**
 * Filter color swatch expand.
 *
 * Hovering a swatch in the pigment bar expands it smoothly into a labeled pill while its
 * neighbors return to circular tokens and the preview glaze tint updates to match.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_WIDTH = 44; // collapsed circular swatch width in px
const EXPANDED_WIDTH = 132; // expanded pill width in px
const DURATION = 0.45; // seconds for the expand/collapse transition
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-swatch-bar]');
const swatches = [...document.querySelectorAll('[data-swatch]')];
const activeLabel = document.querySelector('[data-active-label]');
const tint = document.querySelector('[data-tint]');

let current = null;

function activate(target) {
  if (target === current) return;
  current = target;

  swatches.forEach((swatch) => {
    const isTarget = swatch === target;
    const label = swatch.querySelector('.swatch-name');
    gsap.to(swatch, {
      width: isTarget ? EXPANDED_WIDTH : BASE_WIDTH,
      duration: DURATION,
      ease: EASE,
      overwrite: 'auto',
    });
    gsap.to(label, {
      opacity: isTarget ? 1 : 0,
      duration: isTarget ? DURATION * 0.8 : DURATION * 0.35,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  });

  if (target) {
    activeLabel.textContent = `${target.dataset.name} · ${target.dataset.hex}`;
    gsap.to(tint, { backgroundColor: target.dataset.hex, duration: DURATION, ease: 'power2.out', overwrite: 'auto' });
  }
}

swatches.forEach((swatch) => {
  swatch.addEventListener('pointerenter', () => activate(swatch));
  swatch.addEventListener('focus', () => activate(swatch));
});

bar.addEventListener('pointermove', (event) => {
  const rect = bar.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(0.999, (event.clientX - rect.left) / rect.width));
  const index = Math.floor(ratio * swatches.length);
  activate(swatches[index]);
});

bar.addEventListener('pointerleave', () => activate(null));
