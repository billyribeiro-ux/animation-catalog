/**
 * Aperture octagon iris: a dark full-viewport overlay with an eight-sided polygon cutout
 * (evenodd clip-path) contracts to the center, swaps scenes, and expands wide again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_DURATION = 0.45; // seconds for the octagon iris to contract to center
const OPEN_DURATION = 0.48; // seconds for the octagon iris to expand wide
const SIDES = 8; // geometric blade count
const TWIST_RAD = 0.42; // radians the octagon rotates while closing and opening
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const iris = document.querySelector('[data-iris]');
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

const state = { open: 1, angle: Math.PI / SIDES };
let current = 0;
let busy = false;

gsap.set(scenes[0], { zIndex: 2, autoAlpha: 1 });
gsap.set(scenes[1], { zIndex: 1, autoAlpha: 0 });

function renderIris() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cx = w / 2;
  const cy = h / 2;
  const maxR = Math.hypot(cx, cy) * 1.15;
  const r = state.open * maxR;

  if (state.open >= 0.999) {
    iris.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
    return;
  }

  const outer = `0px 0px, ${w}px 0px, ${w}px ${h}px, 0px ${h}px, 0px 0px`;
  const inner = [];
  for (let i = 0; i <= SIDES; i++) {
    const a = state.angle + (i / SIDES) * Math.PI * 2;
    inner.push(`${(cx + Math.cos(a) * r).toFixed(1)}px ${(cy + Math.sin(a) * r).toFixed(1)}px`);
  }
  iris.style.clipPath = `polygon(evenodd, ${outer}, ${inner.join(', ')})`;
}

renderIris();

function run() {
  if (busy) return;
  busy = true;
  const next = 1 - current;
  trigger.textContent = next === 1 ? 'Return to Exp 01' : 'Close & Open Iris';
  status.textContent = next === 1 ? 'EXP 02' : 'EXP 01';

  const tl = gsap.timeline({
    onUpdate: renderIris,
    onComplete: () => {
      current = next;
      busy = false;
    },
  });

  tl.to(state, {
    open: 0,
    angle: Math.PI / SIDES + TWIST_RAD,
    duration: CLOSE_DURATION,
    ease: EASE,
  })
    .add(() => {
      gsap.set(scenes[current], { zIndex: 1, autoAlpha: 0 });
      gsap.set(scenes[next], { zIndex: 2, autoAlpha: 1 });
    })
    .to(state, {
      open: 1,
      angle: Math.PI / SIDES,
      duration: OPEN_DURATION,
      ease: EASE,
    }, '+=0.03');
}

trigger.addEventListener('click', run);
window.addEventListener('resize', renderIris);
