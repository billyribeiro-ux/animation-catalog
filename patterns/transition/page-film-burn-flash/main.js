/**
 * Film burn transition. A warm light leak sweeps in over the outgoing view and blows out
 * to a white core; at the peak of the overexposure the views swap, and the burn decays
 * while a warm wash clears off the incoming view. Grain runs over the whole page so the
 * frames read as film stock. Works in both directions.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BURN_IN = 0.6; // seconds for the leak to blaze up
const SWAP_AT = 0.66; // seconds in, when the burn peaks and the views swap
const DECAY = 1.15; // seconds for the burn to clear off the incoming view
const FLASH_OPACITY = 0.95; // brightness of the white core at the peak
const WASH = 0.9; // starting strength of the warm veil on the incoming view
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const leak = document.querySelector('[data-leak]');
const flash = document.querySelector('[data-flash]');
const washA = document.querySelector('[data-wash-a]');
const washB = document.querySelector('[data-wash-b]');
const nextBtn = document.querySelector('[data-next]');
const backBtn = document.querySelector('[data-back]');

let busy = false;

function go(dir) {
  if (busy) return;
  busy = true;
  const out = dir > 0 ? viewA : viewB;
  const inn = dir > 0 ? viewB : viewA;
  const wash = dir > 0 ? washB : washA;
  gsap.set(out, { pointerEvents: 'none' });
  gsap
    .timeline({
      onComplete: () => {
        busy = false;
        gsap.set(inn, { pointerEvents: 'auto' });
      },
    })
    .to(leak, { opacity: 1, scale: 1.18, xPercent: -5, yPercent: -4, duration: BURN_IN, ease: 'power2.in' }, 0)
    .to(flash, { opacity: FLASH_OPACITY, duration: 0.26, ease: 'power2.in' }, BURN_IN - 0.2)
    .set(out, { visibility: 'hidden' }, SWAP_AT)
    .set(inn, { visibility: 'visible' }, SWAP_AT)
    .to(flash, { opacity: 0, duration: 0.8, ease: 'power2.out' }, SWAP_AT + 0.04)
    .to(leak, { opacity: 0, scale: 1.6, xPercent: 8, yPercent: 5, duration: DECAY, ease: 'power2.out' }, SWAP_AT)
    .fromTo(wash, { opacity: WASH }, { opacity: 0, duration: 1.0, ease: 'power2.out', immediateRender: false }, SWAP_AT + 0.02);
}

nextBtn.addEventListener('click', () => go(1));
backBtn.addEventListener('click', () => go(-1));
