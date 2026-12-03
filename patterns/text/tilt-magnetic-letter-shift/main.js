/**
 * Magnetic letter shift on a tilting typographic plane.
 *
 * Each glyph keeps a ghost outline at its home baseline position. When the pointer enters the
 * hero, the whole typography plane tilts toward the pointer around its own pivot while nearby
 * characters pull magnetically along the vector to the cursor and tint toward the accent color.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 520; // px reach of the magnetic attraction field
const PULL_STRENGTH = 62; // max px a letter shifts toward the pointer
const LIFT_Z = 48; // max px forward Z lift on pulled letters
const TILT_MAX_X = 18; // deg max vertical pitch on the type plane
const TILT_MAX_Y = 20; // deg max horizontal yaw on the type plane
const RESPONSE = 11; // exponential follow rate per second
const BASE_COLOR = [20, 19, 17];
const ACCENT_COLOR = [224, 71, 31];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const plane = document.querySelector('[data-plane]');
const headline = document.querySelector('[data-headline]');
const reticle = document.querySelector('[data-reticle]');
const outRx = document.querySelector('[data-rx]');
const outRy = document.querySelector('[data-ry]');
const outPull = document.querySelector('[data-pull]');

let chars = [];
let origins = [];
let planeCenter = { x: 0, y: 0 };

const target = { x: 0, y: 0, active: 0 };
const state = { x: 0, y: 0, active: 0, rx: 0, ry: 0 };

function measure() {
  plane.style.transform = 'none';
  chars.forEach((el) => {
    el.style.transform = 'none';
  });
  const rect = plane.getBoundingClientRect();
  planeCenter.x = rect.left + rect.width * 0.5;
  planeCenter.y = rect.top + rect.height * 0.5;
  origins = chars.map((el) => {
    const box = el.getBoundingClientRect();
    return { x: box.left + box.width * 0.5, y: box.top + box.height * 0.5 };
  });
}

function onPointerMove(event) {
  const box = hero.getBoundingClientRect();
  target.x = event.clientX - box.left;
  target.y = event.clientY - box.top;
  if (target.active === 0) {
    state.x = target.x;
    state.y = target.y;
  }
  target.active = 1;
}

function onPointerLeave() {
  target.active = 0;
}

hero.addEventListener('pointermove', onPointerMove);
hero.addEventListener('pointerenter', onPointerMove);
hero.addEventListener('pointerleave', onPointerLeave);

const fmtDeg = (v) => `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(1).padStart(4, '0')}°`;

let lastTime = performance.now();

function tick(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-RESPONSE * dt);

  state.active += (target.active - state.active) * alpha;
  state.x += (target.x - state.x) * alpha;
  state.y += (target.y - state.y) * alpha;

  const vw = Math.max(1, hero.clientWidth);
  const vh = Math.max(1, hero.clientHeight);
  const nx = Math.max(-1, Math.min(1, (state.x - planeCenter.x) / (vw * 0.42)));
  const ny = Math.max(-1, Math.min(1, (state.y - planeCenter.y) / (vh * 0.42)));

  const goalRx = -ny * TILT_MAX_X * state.active;
  const goalRy = nx * TILT_MAX_Y * state.active;
  state.rx += (goalRx - state.rx) * alpha;
  state.ry += (goalRy - state.ry) * alpha;

  plane.style.transform = `rotateX(${state.rx.toFixed(2)}deg) rotateY(${state.ry.toFixed(2)}deg)`;

  reticle.style.opacity = (state.active * 0.95).toFixed(3);
  reticle.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0) scale(${(0.75 + 0.25 * state.active).toFixed(3)})`;

  let maxShift = 0;
  for (let i = 0; i < chars.length; i++) {
    const origin = origins[i];
    if (!origin) continue;
    const dx = state.x - origin.x;
    const dy = state.y - origin.y;
    const dist = Math.hypot(dx, dy);
    const falloff = Math.max(0, 1 - dist / RADIUS);
    const influence = falloff * falloff * (3 - 2 * falloff) * state.active;

    const dirX = dist > 0.001 ? dx / dist : 0;
    const dirY = dist > 0.001 ? dy / dist : 0;
    const pull = influence * PULL_STRENGTH * Math.min(1, dist / 95);
    const sx = dirX * pull;
    const sy = dirY * pull;
    const sz = influence * LIFT_Z;
    const rot = (dirX * 10 - dirY * 6) * influence;
    const scale = 1 + influence * 0.12;

    const shiftMag = Math.hypot(sx, sy);
    if (shiftMag > maxShift) maxShift = shiftMag;

    const el = chars[i];
    el.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, ${sz.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;

    const r = Math.round(BASE_COLOR[0] + (ACCENT_COLOR[0] - BASE_COLOR[0]) * influence);
    const g = Math.round(BASE_COLOR[1] + (ACCENT_COLOR[1] - BASE_COLOR[1]) * influence);
    const b = Math.round(BASE_COLOR[2] + (ACCENT_COLOR[2] - BASE_COLOR[2]) * influence);
    el.style.color = `rgb(${r}, ${g}, ${b})`;
  }

  outRx.textContent = fmtDeg(state.rx);
  outRy.textContent = fmtDeg(state.ry);
  outPull.textContent = `${String(Math.round(maxShift)).padStart(3, '0')} px`;

  requestAnimationFrame(tick);
}

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, { type: 'chars', charsClass: 'char' });
  chars = split.chars;
  measure();
  window.addEventListener('resize', measure);
  requestAnimationFrame(tick);
});
