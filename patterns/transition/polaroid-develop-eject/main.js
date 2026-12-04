/**
 * Polaroid develop and eject. Clicking the shutter fires the camera's double flash, an
 * instant print slides up out of the slot still bright and out of focus, develops into
 * the photograph (blur, brightness and saturation resolving together), then scales away
 * as the full-bleed page. The print is clipped by an overflow-hidden wrapper that ends at
 * the slot line; once it is fully out the wrapper stops clipping so it can grow past it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEV_TIME = 1.25; // seconds the photo takes to develop
const EJECT_AT = 0.34; // seconds after the shutter when the print starts rising
// ---------------------------------------------------------------------------------------------

const eject = document.querySelector('[data-eject]');
const polaroid = document.querySelector('[data-polaroid]');
const photo = document.querySelector('[data-photo]');
const bloom = document.querySelector('[data-bloom]');
const cam = document.querySelector('[data-cam]');
const viewb = document.querySelector('[data-viewb]');
const vbEls = [...document.querySelectorAll('[data-vb]')];
const shutter = document.querySelector('[data-shutter]');
const again = document.querySelector('[data-again]');
const flasho = document.querySelector('[data-flasho]');

gsap.set(photo, { filter: 'brightness(2.6) saturate(0.15) blur(13px)' });
gsap.set(polaroid, { y: 384, transformOrigin: '150px 137px' }); // parked below the clip edge; origin at photo centre
gsap.set(viewb, { autoAlpha: 0 });

let playing = false;
const tl = gsap.timeline({
  paused: true,
  onComplete: () => {
    playing = false;
  },
});
tl
  // shutter: double flash and a small camera dip
  .to(flasho, { opacity: 0.9, duration: 0.07, ease: 'power1.in' }, 0)
  .to(flasho, { opacity: 0, duration: 0.16, ease: 'power1.out' }, 0.07)
  .to(flasho, { opacity: 0.4, duration: 0.06, ease: 'power1.in' }, 0.27)
  .to(flasho, { opacity: 0, duration: 0.18, ease: 'power1.out' }, 0.33)
  .to(cam, { y: 3, duration: 0.1, yoyo: true, repeat: 1, ease: 'power1.out' }, 0)
  // the print rises out of the slot
  .to(polaroid, { y: 10, duration: 0.8, ease: 'power1.out' }, EJECT_AT)
  .to(polaroid, { rotation: 2.4, duration: 0.5, ease: 'power1.out' }, 0.8)
  .set(eject, { overflow: 'visible' }, 1.2)
  .set(eject, { overflow: 'hidden' }, 0.01)
  // the image develops out of the white bloom
  .to(photo, { filter: 'brightness(1) saturate(1) blur(0px)', duration: DEV_TIME, ease: 'power1.inOut' }, 0.8)
  .to(bloom, { opacity: 0, duration: 1.0, ease: 'power1.inOut' }, 0.8)
  .to(polaroid, { rotation: -1.2, duration: 0.45, ease: 'sine.inOut' }, 1.45)
  // the print becomes the page: it scales about the photo centre until the photograph
  // alone fills the viewport, pushing border and caption off-screen, and the copy fades
  // over it. One layer carries the final page, so there is no full-bleed repaint.
  .to(viewb, { autoAlpha: 1, duration: 0.7, ease: 'none' }, 2.0)
  .to(polaroid, { scale: 4.75, y: 105, duration: 0.8, ease: 'power2.inOut' }, 2.0)
  .to(cam, { y: 420, autoAlpha: 0, duration: 0.6, ease: 'power2.in' }, 2.0)
  .from(vbEls, { y: 36, autoAlpha: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out' }, 2.3);

shutter.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  tl.play(0);
});
again.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  tl.play(0);
});
