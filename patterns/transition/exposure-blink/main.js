/**
 * Exposure blink transition.
 *
 * Mimics a camera shutter and auto-exposure metering pulse: dual mechanical shutter curtains
 * blink closed while the viewfinder locks, the film frame swaps in darkness, and the curtains
 * reopen into a bright blown-out overexposure wash that smoothly meters back down to EV +0.0.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHUTTER_CLOSE = 0.28; // seconds for the top and bottom shutter blades to close
const DARK_HOLD = 0.18; // seconds held closed while the frame swaps
const SHUTTER_OPEN = 0.52; // seconds for the shutter blades to retract smoothly
const EXPOSURE_SETTLE = 0.96; // seconds for the blown-out overexposure to meter down to EV +0.0
const PEAK_EV = 3.4; // exposure-value surge displayed on the viewfinder meter
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const blades = [...document.querySelectorAll('[data-blade]')];
const wash = document.querySelector('[data-wash]');
const finder = document.querySelector('[data-finder]');
const evReadout = document.querySelector('[data-ev]');

let current = 0;
let busy = false;

function formatEv(value) {
  const sign = value >= 0 ? '+' : '-';
  return `EV ${sign}${Math.abs(value).toFixed(1)}`;
}

function goTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const fromView = views[current];
  const toView = views[nextIndex];
  const openAt = SHUTTER_CLOSE + DARK_HOLD;
  const meter = { ev: 0 };

  gsap.set(blades, { scaleY: 0 });
  gsap.set(wash, { opacity: 0 });
  gsap.set(finder, { opacity: 0, scale: 1.03 });
  evReadout.textContent = formatEv(0);

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(blades, { scaleY: 0 });
      gsap.set(wash, { opacity: 0 });
      gsap.set(finder, { opacity: 0, scale: 1 });
      evReadout.textContent = formatEv(0);
      current = nextIndex;
      busy = false;
    },
  });

  // 1. Viewfinder engages and shutter curtains blink closed over a brief exposure spike.
  tl.to(finder, { opacity: 1, scale: 1, duration: SHUTTER_CLOSE * 0.7, ease: 'power2.out' }, 0);
  tl.to(wash, { opacity: 0.72, duration: SHUTTER_CLOSE * 0.65, ease: 'power2.in' }, 0);
  tl.to(blades, { scaleY: 1, duration: SHUTTER_CLOSE, ease: 'power3.in' }, 0.04);

  // 2. Swap frames while curtains are closed and spike exposure to high key.
  tl.call(
    () => {
      fromView.classList.remove('is-active');
      toView.classList.add('is-active');
      gsap.set(wash, { opacity: 0.92 });
      meter.ev = PEAK_EV;
      evReadout.textContent = formatEv(meter.ev);
    },
    null,
    SHUTTER_CLOSE + DARK_HOLD * 0.5
  );

  // 3. Curtains retract smoothly while blown-out exposure meters back down to normal EV.
  tl.to(blades, { scaleY: 0, duration: SHUTTER_OPEN, ease: 'power2.out' }, openAt);
  tl.to(wash, { opacity: 0, duration: EXPOSURE_SETTLE, ease: 'power2.inOut' }, openAt + 0.06);
  tl.to(
    meter,
    {
      ev: 0,
      duration: EXPOSURE_SETTLE,
      ease: 'power2.out',
      onUpdate() {
        evReadout.textContent = formatEv(meter.ev);
      },
    },
    openAt + 0.06
  );
  tl.to(finder, { opacity: 0, scale: 1.02, duration: 0.28, ease: 'power2.in' }, openAt + EXPOSURE_SETTLE - 0.24);
}

document.querySelector('[data-trigger]').addEventListener('click', () => goTo(1));
document.querySelector('[data-trigger-back]').addEventListener('click', () => goTo(0));
