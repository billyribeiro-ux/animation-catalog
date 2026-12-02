/**
 * Hover card lift rotate: hovering an edition card lifts it upward, applies a gentle physical
 * cant and zooms its cover while an independent ground shadow spreads beneath it. Moving the
 * pointer across the lifted card subtly shifts its angle and shadow balance.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_Y = 28; // px the card rises above its resting plane
const LIFT_SCALE = 1.04; // subtle scale boost while lifted
const POINTER_SWAY = 4.6; // extra degrees of rotation steered by pointer X
const POINTER_DRIFT = 12; // px horizontal drift toward the pointer
const COVER_ZOOM = 1.08; // cover image scale on hover
const DURATION = 0.58; // seconds for the lift and settle
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-lift-card]').forEach((slot) => {
  const card = slot.querySelector('[data-card]');
  const shadow = slot.querySelector('[data-shadow]');
  const img = slot.querySelector('[data-img]');
  const baseAngle = Number(slot.dataset.angle) || -3.5;

  const setX = gsap.quickTo(card, 'x', { duration: DURATION, ease: 'power3.out' });
  const setY = gsap.quickTo(card, 'y', { duration: DURATION, ease: 'power3.out' });
  const setRot = gsap.quickTo(card, 'rotation', { duration: DURATION, ease: 'power3.out' });
  const setScale = gsap.quickTo(card, 'scale', { duration: DURATION, ease: 'power3.out' });

  const setShadowX = gsap.quickTo(shadow, 'x', { duration: DURATION, ease: 'power3.out' });
  const setShadowY = gsap.quickTo(shadow, 'y', { duration: DURATION, ease: 'power3.out' });
  const setShadowRot = gsap.quickTo(shadow, 'rotation', { duration: DURATION, ease: 'power3.out' });
  const setShadowOpacity = gsap.quickTo(shadow, 'opacity', { duration: DURATION, ease: 'power2.out' });
  const setImgScale = gsap.quickTo(img, 'scale', { duration: DURATION * 1.15, ease: 'power3.out' });

  slot.addEventListener('pointerenter', () => {
    slot.classList.add('is-lifted');
    setY(-LIFT_Y);
    setRot(baseAngle);
    setScale(LIFT_SCALE);
    setShadowY(26);
    setShadowX(-baseAngle * 2.2);
    setShadowRot(baseAngle * 0.65);
    setShadowOpacity(0.55);
    setImgScale(COVER_ZOOM);
  });

  slot.addEventListener('pointermove', (event) => {
    const rect = slot.getBoundingClientRect();
    const nx = gsap.utils.clamp(-1, 1, ((event.clientX - rect.left) / rect.width - 0.5) * 2);
    const ny = gsap.utils.clamp(-1, 1, ((event.clientY - rect.top) / rect.height - 0.5) * 2);

    const rot = baseAngle + nx * POINTER_SWAY;
    setX(nx * POINTER_DRIFT);
    setY(-LIFT_Y + ny * 8);
    setRot(rot);
    setShadowX(-nx * 16 - rot * 1.8);
    setShadowY(26 - ny * 6);
    setShadowRot(rot * 0.6);
  });

  slot.addEventListener('pointerleave', () => {
    slot.classList.remove('is-lifted');
    setX(0);
    setY(0);
    setRot(0);
    setScale(1);
    setShadowX(0);
    setShadowY(0);
    setShadowRot(0);
    setShadowOpacity(0.25);
    setImgScale(1);
  });
});
