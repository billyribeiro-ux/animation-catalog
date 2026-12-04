/**
 * Slider thumb with a particle trail.
 *
 * Dragging the fader sheds glowing particles from the thumb. The spawn rate and the lateral
 * spread both rise with the instantaneous drag speed, and a slow base emission keeps fresh
 * motes around the thumb while it is simply held, so the trail reads at any pace. Particles
 * are drawn on a canvas overlay with additive compositing and integrate in wall-clock time.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START = 32; // value when the page opens, percent
const BASE_RATE = 26; // particles per second shed while the thumb is held
const SPEED_RATE = 0.16; // extra particles per second for each px/s of drag speed
const SPEED_TO_SPREAD = 0.045; // px of lateral spread per px/s of drag speed
const LIFE = [0.7, 1.5]; // particle lifetime range, seconds
const SIZE = [1.2, 3.2]; // particle core radius range, px
const DRIFT = -26; // px/s the particles rise while they fade
const MAX_PARTICLES = 260;
// ---------------------------------------------------------------------------------------------

const slider = document.querySelector('[data-slider]');
const thumb = document.querySelector('[data-thumb]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-value]');
const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const sizeCanvas = () => {
  const box = canvas.parentElement.getBoundingClientRect();
  width = Math.max(1, box.width);
  height = Math.max(1, box.height);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
};
sizeCanvas();
window.addEventListener('resize', sizeCanvas);

const state = { value: START, pressed: false };
const particles = [];
let lastX = 0;
let lastT = 0;
let speed = 0;
let moveDir = 1;
let spawnAcc = 0;
let lastShown = -1;

const place = () => {
  const x = (state.value / 100) * slider.clientWidth;
  gsap.set(thumb, { x });
  gsap.set(fill, { scaleX: state.value / 100, transformOrigin: '0 50%' });
  const shown = Math.round(state.value);
  if (shown !== lastShown) {
    lastShown = shown;
    readout.textContent = String(shown);
    gsap.fromTo(readout, { scale: 1.18 }, { scale: 1, duration: 0.35, ease: 'power2.out' });
  }
  return x;
};

const thumbCenter = () => {
  const x = slider.offsetLeft + (state.value / 100) * slider.clientWidth;
  const y = slider.offsetTop + slider.offsetHeight / 2;
  return [x, y];
};

const spawn = (x, y) => {
  if (particles.length >= MAX_PARTICLES) return;
  const spd = Math.min(2400, speed);
  const spread = 14 + Math.min(120, spd * SPEED_TO_SPREAD);
  const angle = (Math.random() - 0.5) * (0.9 + Math.min(1.6, spd / 900));
  const v = 26 + Math.random() * 60 + Math.min(340, spd * 0.14);
  particles.push({
    x: x + (Math.random() - 0.5) * 26,
    y: y + (Math.random() - 0.5) * 40,
    vx: -moveDir * v * Math.cos(angle) + (Math.random() - 0.5) * spread,
    vy: DRIFT + (Math.random() - 0.5) * spread,
    age: 0,
    life: LIFE[0] + Math.random() * (LIFE[1] - LIFE[0]),
    size: SIZE[0] + Math.random() * (SIZE[1] - SIZE[0]) + Math.min(2.4, spd / 1400),
    hue: 168 + Math.random() * 26,
  });
};

slider.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  try {
    slider.setPointerCapture(event.pointerId);
  } catch {}
  state.pressed = true;
  slider.classList.add('is-pressed');
  const rect = slider.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const w = slider.clientWidth;
  const jumped = Math.min(100, Math.max(0, (x / w) * 100));
  const jumpPx = Math.abs(jumped - state.value) * (w / 100);
  speed = Math.min(2400, jumpPx / 0.016);
  moveDir = jumped >= state.value ? 1 : -1;
  state.value = jumped;
  lastX = x;
  lastT = performance.now();
  place();
  const [tx, ty] = thumbCenter();
  for (let i = 0; i < 22; i++) spawn(tx, ty);
});

slider.addEventListener('pointermove', (event) => {
  if (!state.pressed) return;
  const rect = slider.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const now = performance.now();
  const dt = Math.max(0.001, (now - lastT) / 1000);
  speed = Math.min(2400, Math.abs(x - lastX) / dt);
  if (x !== lastX) moveDir = x > lastX ? 1 : -1;
  state.value = Math.min(100, Math.max(0, (x / slider.clientWidth) * 100));
  lastX = x;
  lastT = now;
  place();
});

const release = () => {
  if (!state.pressed) return;
  state.pressed = false;
  speed = 0;
  slider.classList.remove('is-pressed');
};
slider.addEventListener('pointerup', release);
slider.addEventListener('pointercancel', release);

const frame = (nowMs) => {
  const dt = Math.min(0.25, Math.max(0.001, (nowMs - (frame.last || nowMs)) / 1000));
  frame.last = nowMs;

  if (state.pressed) {
    const rate = BASE_RATE + speed * SPEED_RATE;
    spawnAcc += rate * dt;
    const [tx, ty] = thumbCenter();
    while (spawnAcc >= 1) {
      spawn(tx, ty);
      spawnAcc -= 1;
    }
  } else {
    spawnAcc = 0;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const decay = Math.exp(-2.2 * dt);
    p.vx *= decay;
    p.vy *= Math.exp(-1.2 * dt);
    const a = (1 - p.age / p.life) ** 2;
    ctx.fillStyle = 'hsla(' + p.hue.toFixed(0) + ', 85%, 60%, ' + (0.1 * a).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'hsla(' + p.hue.toFixed(0) + ', 90%, 72%, ' + (0.85 * a).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  requestAnimationFrame(frame);
};
place();
requestAnimationFrame(frame);
