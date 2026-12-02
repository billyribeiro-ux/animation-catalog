/**
 * Tilt 3D glare card.
 *
 * Maps normalized pointer offset relative to the showcase card's center into smooth X/Y
 * perspective rotation, dynamic drop-shadow shift, and a moving specular glare and rim sheen.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 20; // degrees maximum rotation around X and Y axes
const LERP = 0.16; // smoothing factor for tilt and specular sheen
const LIFT_SCALE = 1.035; // subtle scale lift while pointer interacts with stage
const GLARE_MAX = 0.92; // peak specular glare opacity on active tilt
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const card = document.querySelector('[data-card]');
const angles = document.querySelector('[data-angles]');

const target = { rx: 0, ry: 0, gx: 50, gy: 25, ga: 125, go: 0.06, scale: 1 };
const state = { rx: 0, ry: 0, gx: 50, gy: 25, ga: 125, go: 0.06, scale: 1 };

let cardRect = card.getBoundingClientRect();
function measure() {
  cardRect = card.getBoundingClientRect();
}
measure();
window.addEventListener('resize', measure);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

stage.addEventListener('pointermove', (event) => {
  const cx = cardRect.left + cardRect.width * 0.5;
  const cy = cardRect.top + cardRect.height * 0.5;
  // Normalize over the card's half-size so edges and nearby hover produce crisp dramatic tilt.
  const nx = clamp((event.clientX - cx) / (cardRect.width * 0.52), -1, 1);
  const ny = clamp((event.clientY - cy) / (cardRect.height * 0.52), -1, 1);

  target.ry = nx * MAX_TILT;
  target.rx = -ny * MAX_TILT;
  target.gx = clamp(((event.clientX - cardRect.left) / cardRect.width) * 100, 0, 100);
  target.gy = clamp(((event.clientY - cardRect.top) / cardRect.height) * 100, 0, 100);
  target.ga = 115 + nx * 42 - ny * 26;
  target.go = GLARE_MAX;
  target.scale = LIFT_SCALE;
});

stage.addEventListener('pointerleave', () => {
  target.rx = 0;
  target.ry = 0;
  target.gx = 50;
  target.gy = 25;
  target.ga = 125;
  target.go = 0.06;
  target.scale = 1;
});

function formatAngle(value) {
  const sign = value >= 0 ? '+' : '-';
  return `${sign}${Math.abs(value).toFixed(1).padStart(4, '0')}°`;
}

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const mix = 1 - Math.pow(1 - LERP, dt * 60);
  state.rx += (target.rx - state.rx) * mix;
  state.ry += (target.ry - state.ry) * mix;
  state.gx += (target.gx - state.gx) * mix;
  state.gy += (target.gy - state.gy) * mix;
  state.ga += (target.ga - state.ga) * mix;
  state.go += (target.go - state.go) * mix;
  state.scale += (target.scale - state.scale) * mix;

  gsap.set(card, {
    rotateX: state.rx,
    rotateY: state.ry,
    scale: state.scale,
  });

  const shadowX = (-state.ry * 1.6).toFixed(1);
  const shadowY = (34 + state.rx * 1.4).toFixed(1);
  card.style.boxShadow = `${shadowX}px ${shadowY}px 74px rgba(0, 0, 0, 0.68)`;
  card.style.setProperty('--gx', `${state.gx.toFixed(1)}%`);
  card.style.setProperty('--gy', `${state.gy.toFixed(1)}%`);
  card.style.setProperty('--ga', `${state.ga.toFixed(1)}deg`);
  card.style.setProperty('--go', state.go.toFixed(3));

  angles.textContent = `RX ${formatAngle(state.rx)} · RY ${formatAngle(state.ry)}`;
});
