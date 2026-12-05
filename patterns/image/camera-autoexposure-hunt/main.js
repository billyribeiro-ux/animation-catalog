/**
 * Autoexposure hunt. One repeating GSAP timeline plays the meter's whole story: the scene
 * opens under-exposed, the needle ticks through stepped corrections, overshoots once, then
 * the AE-LOCK lamp comes on for a hold before the light drops and the hunt starts over.
 * An onUpdate applies exposure to the photo, the ISO grain, the needle and the readouts,
 * so brightness, gain and the meter always agree.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EV_START = -1.75; // EV the scene opens at
const OVERSHOOT = 0.52; // EV of the one over-correction
const RELIGHT_TO = -1.45; // EV the scene relights to before the next hunt
const GAIN_TO_BRIGHTNESS = 0.85; // brightness stops per EV
const EV_RANGE = 2.2; // EV span mapped across the meter scale
const LOOP_TAIL = 0.35; // seconds of drift that close the loop
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const grain = document.querySelector('[data-grain]');
const needle = document.querySelector('[data-needle]');
const scale = document.querySelector('[data-scale]');
const evEl = document.querySelector('[data-ev]');
const isoEl = document.querySelector('[data-iso]');
const fEl = document.querySelector('[data-fstop]');
const lockEl = document.querySelector('[data-lock]');
const GSTOPS = ['ƒ2.0', 'ƒ2.8', 'ƒ4.0', 'ƒ5.6', 'ƒ8.0'];

const state = { ev: EV_START, lock: 0 };

function apply() {
  const ev = state.ev;
  const bright = Math.pow(2, ev * GAIN_TO_BRIGHTNESS);
  photo.style.filter =
    'brightness(' + bright.toFixed(3) + ') contrast(' + (1 + Math.max(0, -ev) * 0.06).toFixed(3) + ')';
  const iso = Math.round(gsap.utils.clamp(100, 3200, 100 * Math.pow(2, -ev * 1.05)) / 10) * 10;
  isoEl.textContent = 'ISO ' + iso;
  grain.style.opacity = gsap.utils.clamp(0, 0.55, ((iso - 100) / 3100) * 0.6).toFixed(3);
  evEl.textContent = (ev >= 0 ? '+' : '') + ev.toFixed(1);
  const fi = Math.round(gsap.utils.clamp(0, 4, (ev + 1.8) / 0.9));
  fEl.textContent = GSTOPS[fi];
  const half = (scale.clientWidth - 4) / 2;
  const nx = gsap.utils.clamp(-1, 1, ev / EV_RANGE) * half;
  needle.style.transform = 'translateX(' + nx.toFixed(1) + 'px)';
  lockEl.style.opacity = state.lock.toFixed(2);
}

const tl = gsap.timeline({ repeat: -1, defaults: { ease: 'sine.inOut' }, onUpdate: apply });
tl.to(state, { ev: -1.3, duration: 0.5 }, 0)
  .to(state, { ev: -0.72, duration: 0.3, ease: 'power2.out' }, 0.62)
  .to(state, { ev: -0.22, duration: 0.3, ease: 'power2.out' }, 0.98)
  .to(state, { ev: OVERSHOOT, duration: 0.34, ease: 'power2.in' }, 1.34)
  .to(state, { ev: 0.12, duration: 0.3 }, 1.74)
  .to(state, { ev: 0, duration: 0.34 }, 2.1)
  .to(state, { lock: 1, duration: 0.16, ease: 'back.out(2.2)' }, 2.54)
  .to(state, { ev: 0.02, duration: 1.9, ease: 'none' }, 2.7)
  .to(state, { lock: 0, duration: 0.2 }, 4.9)
  .to(state, { ev: RELIGHT_TO, duration: 0.5, ease: 'power2.in' }, 4.95)
  .to(state, { ev: EV_START, duration: LOOP_TAIL, ease: 'power1.in' }, 5.45);
apply();

window.addEventListener('resize', apply);
