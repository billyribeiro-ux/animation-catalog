/**
 * Radial clock sweep transition.
 *
 * The incoming view sits above the outgoing view and is revealed by an animated CSS
 * conic-gradient mask sweeping 0 to 360 degrees around viewport center, synced with a
 * visible clock-hand hairline and degree readout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // seconds for the full 360-degree radial wipe
const EASE = 'power2.inOut'; // angular velocity curve of the clock hand
const FEATHER_DEG = 0.6; // anti-alias feather width along the sweeping edge in degrees
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const handLayer = document.querySelector('[data-hand-layer]');
const handArm = document.querySelector('[data-hand-arm]');
const button = document.querySelector('[data-transition-btn]');
const readout = document.querySelector('[data-readout]');

let activeIndex = 0;
let busy = false;
const sweep = { angle: 0 };

function applyConicMask(el, deg) {
  const edge = Math.min(360, deg + FEATHER_DEG);
  const grad = `conic-gradient(from 0deg at 50% 50%, #000 0deg, #000 ${deg.toFixed(2)}deg, transparent ${edge.toFixed(2)}deg, transparent 360deg)`;
  el.style.maskImage = grad;
  el.style.webkitMaskImage = grad;
}

function clearMask(el) {
  el.style.maskImage = 'none';
  el.style.webkitMaskImage = 'none';
}

function runTransition() {
  if (busy) return;
  busy = true;

  const outgoing = scenes[activeIndex];
  const nextIndex = (activeIndex + 1) % scenes.length;
  const incoming = scenes[nextIndex];

  outgoing.style.zIndex = '1';
  incoming.style.zIndex = '2';
  clearMask(outgoing);
  applyConicMask(incoming, 0);

  sweep.angle = 0;
  gsap.set(handLayer, { opacity: 1 });
  gsap.set(handArm, { rotation: 0, transformOrigin: '50% 100%' });

  gsap.to(sweep, {
    angle: 360,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      applyConicMask(incoming, sweep.angle);
      gsap.set(handArm, { rotation: sweep.angle });
      readout.textContent = `${String(Math.round(sweep.angle)).padStart(3, '0')}°`;
    },
    onComplete() {
      clearMask(incoming);
      gsap.to(handLayer, { opacity: 0, duration: 0.25 });
      activeIndex = nextIndex;
      button.textContent = activeIndex === 0 ? 'Sweep to Nocturne' : 'Sweep to Meridian';
      busy = false;
    },
  });
}

button.addEventListener('click', runTransition);
