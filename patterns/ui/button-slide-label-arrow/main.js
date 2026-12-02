/**
 * Button slide label arrow.
 *
 * Hovering the editorial CTA sweeps a terracotta fill across the capsule, slides the label
 * leftward to open space on the right, glides a directional arrow out from its clipped track,
 * and smoothly tracks a specular highlight and subtle arrow nudge toward the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 1.35; // seconds for the full label slide, fill sweep and arrow entrance
const LABEL_SHIFT = -24; // pixels the label slides left to make room for the arrow
const ARROW_ENTER_X = -42; // starting x offset inside the clipped arrow window
const SHEEN_LAG = 0.55; // seconds the pointer-tracked sheen lags behind cursor movement
const NUDGE_STRENGTH = 6; // pixels of pointer-reactive directional nudge on the arrow
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-trigger]');
const fill = document.querySelector('[data-fill]');
const sheen = document.querySelector('[data-sheen]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
const shaft = document.querySelector('[data-shaft]');

gsap.set(fill, { scaleX: 0, transformOrigin: '0% 50%' });
gsap.set(arrow, { x: ARROW_ENTER_X, autoAlpha: 0 });
gsap.set(shaft, { scaleX: 0.25, transformOrigin: '0% 50%' });
gsap.set(sheen, { autoAlpha: 0, x: 170, y: 41 });

const moveSheenX = gsap.quickTo(sheen, 'x', { duration: SHEEN_LAG, ease: 'power3.out' });
const moveSheenY = gsap.quickTo(sheen, 'y', { duration: SHEEN_LAG, ease: 'power3.out' });
const nudgeArrowY = gsap.quickTo(arrow, 'y', { duration: SHEEN_LAG, ease: 'power3.out' });

const hoverTl = gsap.timeline({ paused: true });
hoverTl
  .to(
    button,
    {
      borderColor: '#ff7d54',
      color: '#140f0c',
      boxShadow: '0 22px 48px rgba(255, 92, 43, 0.34)',
      duration: SLIDE_DURATION * 0.7,
      ease: 'power2.inOut',
    },
    0,
  )
  .to(fill, { scaleX: 1, duration: SLIDE_DURATION * 0.85, ease: 'power2.inOut' }, 0)
  .to(label, { x: LABEL_SHIFT, duration: SLIDE_DURATION * 0.82, ease: 'power3.inOut' }, 0.04)
  .to(
    arrow,
    { x: 0, autoAlpha: 1, duration: SLIDE_DURATION * 0.78, ease: 'power3.out' },
    SLIDE_DURATION * 0.22,
  )
  .to(
    shaft,
    { scaleX: 1, duration: SLIDE_DURATION * 0.7, ease: 'power3.out' },
    SLIDE_DURATION * 0.28,
  );

function trackPointer(event) {
  const rect = button.getBoundingClientRect();
  const localX = event.clientX - rect.left;
  const localY = event.clientY - rect.top;
  moveSheenX(localX);
  moveSheenY(localY);
  const normY = (localY / rect.height - 0.5) * 2;
  nudgeArrowY(normY * NUDGE_STRENGTH);
}

button.addEventListener('pointerenter', (event) => {
  trackPointer(event);
  gsap.to(sheen, { autoAlpha: 1, duration: 0.4, ease: 'power2.out' });
  hoverTl.play();
});

button.addEventListener('pointermove', trackPointer);

button.addEventListener('pointerleave', () => {
  gsap.to(sheen, { autoAlpha: 0, duration: 0.35, ease: 'power2.out' });
  nudgeArrowY(0);
  hoverTl.reverse();
});
