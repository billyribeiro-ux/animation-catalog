/**
 * Animated toggle switch pack: three tactile switches (pill, day/night, vault lock) animate
 * between states with spring knob travel, mid-flight squish and bespoke iconography.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRAVEL = 54; // px horizontal travel distance of each switch knob
const KNOB_DURATION = 0.85; // seconds for the spring knob to complete its travel
const SPRING_EASE = 'elastic.out(1, 0.62)'; // overshoot curve for tactile seating
const SQUISH_X = 1.24; // horizontal stretch factor applied mid-travel
const PACK_STAGGER = 0.34; // seconds between switches when triggering the full pack
// ---------------------------------------------------------------------------------------------

const state = { pill: false, sky: false, lock: false };

const swPill = document.querySelector('[data-sw-pill]');
const knobPill = document.querySelector('[data-knob-pill]');
const pillDot = document.querySelector('[data-pill-dot]');
const statePill = document.querySelector('[data-state-pill]');

const swSky = document.querySelector('[data-sw-sky]');
const knobSky = document.querySelector('[data-knob-sky]');
const cloud = document.querySelector('[data-cloud]');
const stars = document.querySelector('[data-stars]');
const moonCut = document.querySelector('[data-moon-cut]');
const stateSky = document.querySelector('[data-state-sky]');

const swLock = document.querySelector('[data-sw-lock]');
const knobLock = document.querySelector('[data-knob-lock]');
const shackle = document.querySelector('[data-shackle]');
const stateLock = document.querySelector('[data-state-lock]');

const toggleAllBtn = document.querySelector('[data-toggle-all]');

// Start lock shackle visibly lifted in unlocked state.
gsap.set(shackle, { y: -3.2, rotation: -14, transformOrigin: '16px 11px' });

function setPill(on) {
  state.pill = on;
  swPill.setAttribute('aria-checked', String(on));
  statePill.textContent = on ? 'ACTIVE' : 'OFF';
  statePill.style.background = on ? '#dcfce7' : '#e7e5df';
  statePill.style.color = on ? '#15803d' : '#52525b';

  const tl = gsap.timeline();
  tl.to(swPill, { backgroundColor: on ? '#10b981' : '#cbd5e1', duration: 0.45, ease: 'power2.out' }, 0)
    .to(knobPill, { x: on ? TRAVEL : 0, duration: KNOB_DURATION, ease: SPRING_EASE }, 0)
    .to(knobPill, { scaleX: SQUISH_X, scaleY: 0.86, duration: 0.16, ease: 'power2.out' }, 0)
    .to(knobPill, { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'elastic.out(1, 0.5)' }, 0.16)
    .to(
      pillDot,
      { backgroundColor: on ? '#10b981' : '#94a3b8', scale: on ? 1.25 : 1, duration: 0.4 },
      0.1
    );
}

function setSky(night) {
  state.sky = night;
  swSky.setAttribute('aria-checked', String(night));
  stateSky.textContent = night ? 'NIGHT' : 'DAY';
  stateSky.style.background = night ? '#e0e7ff' : '#e7e5df';
  stateSky.style.color = night ? '#3730a3' : '#52525b';

  const tl = gsap.timeline();
  tl.to(swSky, { backgroundColor: night ? '#1e1b4b' : '#38bdf8', duration: 0.55, ease: 'power2.inOut' }, 0)
    .to(
      knobSky,
      {
        x: night ? TRAVEL : 0,
        rotation: night ? 210 : 0,
        backgroundColor: night ? '#e2e8f0' : '#fbbf24',
        duration: KNOB_DURATION,
        ease: SPRING_EASE,
      },
      0
    )
    .to(moonCut, { scale: night ? 1 : 0, duration: 0.42, ease: 'power2.out' }, night ? 0.18 : 0)
    .to(cloud, { y: night ? 26 : 0, opacity: night ? 0 : 1, duration: 0.42, ease: 'power2.inOut' }, 0)
    .to(stars, { y: night ? 0 : -14, opacity: night ? 1 : 0, duration: 0.48, ease: 'power2.out' }, night ? 0.22 : 0);
}

function setLock(locked) {
  state.lock = locked;
  swLock.setAttribute('aria-checked', String(locked));
  stateLock.textContent = locked ? 'LOCKED' : 'OPEN';
  stateLock.style.background = locked ? '#ccfbf1' : '#fef3c7';
  stateLock.style.color = locked ? '#0f766e' : '#b45309';

  const tl = gsap.timeline();
  tl.to(swLock, { backgroundColor: locked ? '#0f766e' : '#f59e0b', duration: 0.48, ease: 'power2.out' }, 0)
    .to(knobLock, { x: locked ? TRAVEL : 0, duration: KNOB_DURATION, ease: SPRING_EASE }, 0)
    .to(knobLock, { scaleX: SQUISH_X * 0.96, scaleY: 0.9, duration: 0.16, ease: 'power2.out' }, 0)
    .to(knobLock, { scaleX: 1, scaleY: 1, duration: 0.52, ease: 'elastic.out(1, 0.55)' }, 0.16)
    .to(
      shackle,
      {
        y: locked ? 0 : -3.2,
        rotation: locked ? 0 : -14,
        duration: 0.45,
        ease: locked ? 'bounce.out' : 'back.out(1.6)',
      },
      0.22
    );
}

swPill.addEventListener('click', () => setPill(!state.pill));
swSky.addEventListener('click', () => setSky(!state.sky));
swLock.addEventListener('click', () => setLock(!state.lock));

toggleAllBtn.addEventListener('click', () => {
  const next = !(state.pill && state.sky && state.lock);
  setPill(next);
  gsap.delayedCall(PACK_STAGGER, () => setSky(next));
  gsap.delayedCall(PACK_STAGGER * 2, () => setLock(next));
});
