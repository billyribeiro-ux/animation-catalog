/**
 * Pullcord light reveal.
 *
 * The photograph sits under a darkness veil whose only opening is a radial gradient hole
 * centred on the bulb. Clicking yanks the cord, lets the pendant drop to its hang height,
 * flickers the filament awake, then floods the hole open while the pendant swings. The veil
 * hole tracks the swinging bulb every frame, so the lit pool moves with the pendulum.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0); // keep tweens on the wall clock under slow software rendering

// --- Tunables ---------------------------------------------------------------------------------
const PLATES = [
  '/assets/abstract-04.jpg',
  '/assets/abstract-01.jpg',
  '/assets/abstract-05.jpg',
];
const REST_HEIGHT = 40; // px of cord showing before the pull
const DROP_TIME = 0.5; // seconds for the pendant to fall to its hang height
const FLOOD_TIME = 1.25; // seconds for the light pool to fill the frame
const SWING_SET = 12; // degrees of the first swing out
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const veil = document.querySelector('[data-veil]');
const warm = document.querySelector('[data-warm]');
const art = document.querySelector('[data-art]');
const pendant = document.querySelector('[data-pendant]');
const cord = document.querySelector('[data-cord]');
const glow = document.querySelector('[data-glow]');
const cone = document.querySelector('[data-cone]');

let cur = 0;
let lit = false;
let busy = false;
let W = 1;
let H = 1;
let anchorX = 0;
let hangHeight = 300;
let cover = 800;
const state = { ch: REST_HEIGHT, rad: 0.004 };

PLATES.forEach((src) => {
  const img = new Image();
  img.src = src;
});

function applyCord() {
  cord.style.height = `${state.ch}px`;
  pendant.style.setProperty('--ch', `${state.ch}px`);
}

function sync() {
  const rot = (gsap.getProperty(pendant, 'rotation') * Math.PI) / 180;
  const reach = state.ch + 7;
  veil.style.setProperty('--bx', (anchorX + Math.sin(rot) * reach).toFixed(1));
  veil.style.setProperty('--by', (44 + Math.cos(rot) * reach).toFixed(1));
  veil.style.setProperty('--r', (state.rad * cover).toFixed(1));
}

function measure() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  anchorX = W * 0.52;
  pendant.style.left = `${anchorX}px`;
  hangHeight = Math.round(H * 0.56);
  cover = (Math.hypot(W, H) / 2) * 1.18;
  if (!lit && !busy) {
    state.ch = REST_HEIGHT;
    applyCord();
  }
  sync();
}

function reveal() {
  busy = true;
  lit = true;
  art.src = PLATES[cur];
  const tl = gsap.timeline({
    onUpdate: sync,
    onComplete() {
      busy = false;
    },
  });
  tl.to(pendant, { y: 12, duration: 0.09, ease: 'power2.in' }, 0)
    .to(pendant, { y: 0, duration: 0.14, ease: 'power2.out' }, 0.09)
    .to(state, { ch: hangHeight, duration: DROP_TIME, ease: 'power2.out', onUpdate: applyCord }, 0.12)
    .to(state, { rad: 0.15, duration: 0.3, ease: 'power2.out' }, 0.52)
    .to([glow, cone], { opacity: 0.85, duration: 0.05 }, 0.64)
    .to([glow, cone], { opacity: 0.18, duration: 0.06 }, 0.69)
    .to([glow, cone], { opacity: 1, duration: 0.05 }, 0.75)
    .to([glow, cone], { opacity: 0.4, duration: 0.07 }, 0.8)
    .to([glow, cone], { opacity: 1, duration: 0.1 }, 0.87)
    .to(pendant, { rotation: SWING_SET, duration: 0.6, ease: 'power1.out' }, 0.7)
    .to(pendant, { rotation: -9, duration: 0.62, ease: 'sine.inOut' }, 1.3)
    .to(pendant, { rotation: 6, duration: 0.56, ease: 'sine.inOut' }, 1.92)
    .to(pendant, { rotation: -3, duration: 0.5, ease: 'sine.inOut' }, 2.48)
    .to(pendant, { rotation: 0, duration: 0.7, ease: 'sine.inOut' }, 2.98)
    .to(state, { rad: 1, duration: FLOOD_TIME, ease: 'power2.inOut' }, 0.95)
    .to(warm, { opacity: 1, duration: 1.1, ease: 'power1.inOut' }, 1.0);
}

function snuff(onDone) {
  busy = true;
  const tl = gsap.timeline({
    onUpdate: sync,
    onComplete() {
      busy = false;
      onDone();
    },
  });
  tl.to([glow, cone], { opacity: 0, duration: 0.28 }, 0)
    .to(state, { rad: 0.004, duration: 0.45, ease: 'power2.in' }, 0)
    .to(warm, { opacity: 0, duration: 0.4 }, 0)
    .to(state, { ch: REST_HEIGHT, duration: 0.5, ease: 'power3.inOut', onUpdate: applyCord }, 0.15);
}

function advance() {
  if (busy) return;
  if (lit) {
    snuff(() => {
      cur = (cur + 1) % PLATES.length;
      reveal();
    });
  } else {
    reveal();
  }
}

stage.addEventListener('click', advance);
window.addEventListener('resize', measure);
measure();
