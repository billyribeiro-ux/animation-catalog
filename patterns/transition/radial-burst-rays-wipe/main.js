/**
 * Radial burst rays wipe: sixteen thin radial wedges emanate from the viewport center and
 * widen simultaneously via a repeating conic-gradient mask until they fill all 360 degrees.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RAY_COUNT = 16; // number of radial wedges widening simultaneously around 360 degrees
const DURATION = 1.15; // seconds for all sixteen wedges to widen from 0 to a full sector
const TWIST_DEG = 18; // subtle rotational sweep in degrees as the rays widen
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const reticle = document.querySelector('[data-reticle]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Burst · Helios 360°', 'Burst · Prismatic Array'];
const SECTOR = 360 / RAY_COUNT;

let current = 0;
let busy = false;

function applyConicMask(el, progress) {
  if (progress <= 0.001) {
    el.style.visibility = 'hidden';
    el.style.maskImage = 'none';
    el.style.webkitMaskImage = 'none';
    return;
  }
  el.style.visibility = 'visible';
  if (progress >= 0.999) {
    el.style.maskImage = 'none';
    el.style.webkitMaskImage = 'none';
    return;
  }
  const halfWedge = (progress * SECTOR) * 0.5;
  const center = SECTOR * 0.5;
  const a = Math.max(0, center - halfWedge).toFixed(3);
  const b = Math.min(SECTOR, center + halfWedge).toFixed(3);
  const rotation = (progress * TWIST_DEG - TWIST_DEG * 0.5).toFixed(3);
  const gradient = `repeating-conic-gradient(from ${rotation}deg at 50% 50%, transparent 0deg ${a}deg, #000 ${a}deg ${b}deg, transparent ${b}deg ${SECTOR}deg)`;
  el.style.maskImage = gradient;
  el.style.webkitMaskImage = gradient;
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outgoing = scenes[current];
  const incoming = scenes[next];
  incoming.classList.add('is-incoming');

  const state = { p: 0 };
  applyConicMask(incoming, 0);

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-current');
      incoming.classList.remove('is-incoming');
      incoming.classList.add('is-current');
      applyConicMask(incoming, 1);
      current = next;
      label.textContent = LABELS[current];
      trigger.classList.toggle('is-cobalt', current === 1);
      busy = false;
    },
  });

  tl.to(
    state,
    {
      p: 1,
      duration: DURATION,
      ease: EASE,
      onUpdate: () => applyConicMask(incoming, state.p),
    },
    0
  )
    .fromTo(
      reticle,
      { opacity: 0, scale: 0.35, rotate: 0 },
      { opacity: 0.9, scale: 1.35, rotate: 45, duration: DURATION * 0.45, ease: 'power2.out' },
      0
    )
    .to(
      reticle,
      { opacity: 0, scale: 2.2, rotate: 90, duration: DURATION * 0.5, ease: 'power2.in' },
      DURATION * 0.45
    );
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});
