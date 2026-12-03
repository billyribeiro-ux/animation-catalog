/**
 * Invert flash: clicking the print runs a darkroom flash — the image swings to its full
 * negative over about a second with a contrast kick at the peak, then eases back to the
 * positive while the safelight lamp pulses. Each click restarts the flash.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLASH_IN = 1; // seconds to reach the full negative
const FLASH_BACK = 1.6; // seconds to ease back to the positive
const NEG_CONTRAST = 1.18; // contrast kick at the peak of the flash
// ---------------------------------------------------------------------------------------------

const print = document.querySelector('[data-print]');
const img = print.querySelector('img');
const lamp = document.querySelector('[data-lamp]');
const badge = document.querySelector('[data-badge]');
const count = document.querySelector('[data-count]');

const flash = gsap.timeline({ paused: true });
flash
  .fromTo(
    img,
    { filter: 'invert(0) contrast(1) brightness(1)' },
    { filter: `invert(1) contrast(${NEG_CONTRAST}) brightness(1.06)`, duration: FLASH_IN, ease: 'power2.in' },
    0
  )
  .to(img, { filter: 'invert(0) contrast(1) brightness(1)', duration: FLASH_BACK, ease: 'power3.out' }, FLASH_IN);
flash
  .fromTo(lamp, { opacity: 0.35 }, { opacity: 1, duration: FLASH_IN, ease: 'power2.in' }, 0)
  .to(lamp, { opacity: 0.35, duration: FLASH_BACK, ease: 'power2.out' }, FLASH_IN);
flash
  .fromTo(badge, { autoAlpha: 0 }, { autoAlpha: 1, duration: FLASH_IN * 0.5 }, 0)
  .to(badge, { autoAlpha: 0, duration: FLASH_BACK * 0.4 }, FLASH_IN + FLASH_BACK * 0.35);

let exposures = 0;
print.addEventListener('click', () => {
  exposures += 1;
  count.textContent = String(exposures).padStart(3, '0');
  flash.restart();
});
