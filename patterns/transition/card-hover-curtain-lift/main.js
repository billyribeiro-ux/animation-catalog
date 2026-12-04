/**
 * Curtain lift card hover. A matte colour cover rests over each case study; on hover it
 * lifts away like a curtain while the image eases off its zoom and a metadata strip rises
 * from the base. The image also drifts a few pixels toward the pointer, so the card keeps
 * answering the cursor after the curtain has settled.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_DURATION = 1.5; // seconds for the cover curtain to fully lift
const LIFT_EASE = 'power3.inOut';
const DROP_DURATION = 0.85; // seconds for the cover to fall back into place
const IMAGE_REST = 1.26; // image scale while the cover is down
const IMAGE_SHOWN = 1.08; // image scale once revealed
const DRIFT_X = 14; // px the image drifts horizontally toward the pointer
const DRIFT_Y = 8; // px the image drifts vertically toward the pointer
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('.card').forEach((card) => {
  const cover = card.querySelector('[data-cover]');
  const img = card.querySelector('img');
  const scrim = card.querySelector('[data-scrim]');
  const meta = card.querySelector('[data-meta]');
  const state = { p: 0 };
  const driftX = gsap.quickTo(img, 'x', { duration: 0.9, ease: 'power2.out' });
  const driftY = gsap.quickTo(img, 'y', { duration: 0.9, ease: 'power2.out' });

  const apply = () => {
    const p = state.p;
    gsap.set(cover, { yPercent: -102 * p });
    gsap.set(img, { scale: IMAGE_REST + (IMAGE_SHOWN - IMAGE_REST) * p });
    gsap.set(scrim, { opacity: p });
    gsap.set(meta, { opacity: Math.max(0, (p - 0.35) / 0.65), y: (1 - p) * 18 });
  };
  apply();

  card.addEventListener('pointerenter', () => {
    gsap.to(state, { p: 1, duration: LIFT_DURATION, ease: LIFT_EASE, overwrite: true, onUpdate: apply });
  });
  card.addEventListener('pointermove', (event) => {
    const box = card.getBoundingClientRect();
    driftX(-((event.clientX - box.left) / box.width - 0.5) * DRIFT_X * 2);
    driftY(-((event.clientY - box.top) / box.height - 0.5) * DRIFT_Y * 2);
  });
  card.addEventListener('pointerleave', () => {
    gsap.to(state, { p: 0, duration: DROP_DURATION, ease: LIFT_EASE, overwrite: true, onUpdate: apply });
    driftX(0);
    driftY(0);
  });
});
