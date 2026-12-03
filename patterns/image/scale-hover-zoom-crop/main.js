/**
 * Hover zoom inside an overflow-hidden frame.
 *
 * Entering a card smoothly magnifies the photograph within its fixed clipped border while subtle
 * pointer tracking shifts the cropped focal region inside the overscanned bounds. Leaving eases
 * the image cleanly back to its uncropped 1.0x framing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOVER_SCALE = 1.38; // magnification reached inside the clipped frame on hover
const ZOOM_IN_DURATION = 1.35; // seconds for the hover magnification to settle
const ZOOM_OUT_DURATION = 0.75; // seconds to return to 1.0x when the pointer leaves
const PAN_PERCENT = 11; // max focal pan offset inside the cropped frame while hovering
const PAN_DURATION = 0.85; // seconds for the focal pan to glide toward the cursor
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-zoom-card]').forEach((card) => {
  const frame = card.querySelector('.frame');
  const img = card.querySelector('[data-zoom-img]');
  const cropUi = card.querySelector('[data-crop-ui]');
  const pill = card.querySelector('[data-zoom-pill]');
  const state = { scale: 1 };

  const updatePill = () => {
    pill.textContent = `${state.scale.toFixed(2)}×`;
  };

  card.addEventListener('pointerenter', () => {
    card.classList.add('is-active');
    gsap.to(img, {
      scale: HOVER_SCALE,
      duration: ZOOM_IN_DURATION,
      ease: 'power2.out',
      overwrite: 'auto',
    });
    gsap.to(state, {
      scale: HOVER_SCALE,
      duration: ZOOM_IN_DURATION,
      ease: 'power2.out',
      overwrite: 'auto',
      onUpdate: updatePill,
    });
    gsap.to(cropUi, { opacity: 1, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
  });

  card.addEventListener('pointermove', (event) => {
    const rect = frame.getBoundingClientRect();
    const nx = gsap.utils.clamp(-1, 1, ((event.clientX - rect.left) / rect.width - 0.5) * 2);
    const ny = gsap.utils.clamp(-1, 1, ((event.clientY - rect.top) / rect.height - 0.5) * 2);
    gsap.to(img, {
      xPercent: -nx * PAN_PERCENT,
      yPercent: -ny * PAN_PERCENT,
      duration: PAN_DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });

  card.addEventListener('pointerleave', () => {
    card.classList.remove('is-active');
    gsap.to(img, {
      scale: 1,
      xPercent: 0,
      yPercent: 0,
      duration: ZOOM_OUT_DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.to(state, {
      scale: 1,
      duration: ZOOM_OUT_DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
      onUpdate: updatePill,
    });
    gsap.to(cropUi, { opacity: 0, duration: 0.35, ease: 'power2.out', overwrite: 'auto' });
  });
});
