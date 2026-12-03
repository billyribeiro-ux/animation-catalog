/**
 * Pixel flow field. Particles advect through a layered-sine vector field whose angle evolves
 * with time; inside the pointer's radius a particle gains a speed multiplier and a tangential
 * swirl component, so the stream visibly accelerates and curls around the hand. Everything is
 * drawn as small rects over a fading cover rect, bucketed into three palettes so the frame
 * loop sets fillStyle only three times.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLES = 2600;
const DRIFT = 30; // base field speed, px/s
const FIELD_SCALE = 0.0048; // spatial frequency of the flow field
const POINTER_RADIUS = 230; // radius of the pointer's influence, px
const BOOST = 3.6; // extra speed multiplier at the core
const SWIRL = 240; // tangential speed at the core, px/s
const COVER = 0.3; // alpha of the fade rect; lower means longer trails
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const countEl = document.querySelector('[data-count]');
const xyEl = document.querySelector('[data-xy]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const px = new Float32Array(PARTICLES);
const py = new Float32Array(PARTICLES);
const age = new Float32Array(PARTICLES);
const life = new Float32Array(PARTICLES);
const bucket = new Uint8Array(PARTICLES); // 0 dim, 1 warm, 2 hot
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
let W = 1;
let H = 1;
let time = 0;
let r2 = 1;
let hud = 0;

function reset(i) {
  px[i] = Math.random() * W;
  py[i] = Math.random() * H;
  age[i] = 0;
  life[i] = 5 + Math.random() * 9;
}

function resize() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#0a0a0d';
  ctx.fillRect(0, 0, W, H);
  r2 = POINTER_RADIUS * POINTER_RADIUS;
  pointer.x = W / 2;
  pointer.y = H / 2;
  for (let i = 0; i < PARTICLES; i++) reset(i);
}

function step(dt) {
  const fs = FIELD_SCALE;
  for (let i = 0; i < PARTICLES; i++) {
    const x = px[i];
    const y = py[i];
    let a = Math.sin(x * fs + time * 0.38) * 1.8 +
      Math.cos(y * fs * 1.35 - time * 0.27) * 1.8 +
      Math.sin((x - y) * fs * 0.6 + time * 0.15) * 1.1;
    a *= 0.95;
    let vx = Math.cos(a) * DRIFT;
    let vy = Math.sin(a) * DRIFT;
    const dx = x - pointer.sx;
    const dy = y - pointer.sy;
    const d2 = dx * dx + dy * dy;
    let fall = 0;
    if (d2 < r2) {
      fall = Math.exp(-d2 / r2);
      const d = Math.sqrt(d2) + 1;
      vx += (-dy / d) * SWIRL * fall;
      vy += (dx / d) * SWIRL * fall;
      vx *= 1 + BOOST * fall;
      vy *= 1 + BOOST * fall;
    }
    px[i] = x + vx * dt;
    py[i] = y + vy * dt;
    age[i] += dt;
    bucket[i] = fall > 0.6 ? 2 : fall > 0.15 ? 1 : 0;
    if (age[i] > life[i] || px[i] < -12 || px[i] > W + 12 || py[i] < -12 || py[i] > H + 12) reset(i);
  }
}

function draw() {
  ctx.fillStyle = `rgba(10, 10, 13, ${COVER})`;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#8a857b';
  for (let i = 0; i < PARTICLES; i++) {
    if (bucket[i] === 0) ctx.fillRect(px[i], py[i], 1.5, 1.5);
  }
  ctx.fillStyle = '#ff9a4a';
  for (let i = 0; i < PARTICLES; i++) {
    if (bucket[i] === 1) ctx.fillRect(px[i], py[i], 2, 2);
  }
  ctx.fillStyle = '#ffd9a0';
  for (let i = 0; i < PARTICLES; i++) {
    if (bucket[i] === 2) ctx.fillRect(px[i], py[i], 2.8, 2.8);
  }
}

window.addEventListener('pointermove', (event) => {
  const box = hero.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
});

new ResizeObserver(resize).observe(hero);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  time += dt;
  pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-9 * dt));
  pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-9 * dt));
  step(dt);
  draw();
  hud += dt;
  if (hud > 0.12) {
    hud = 0;
    let energized = 0;
    for (let i = 0; i < PARTICLES; i++) if (bucket[i] > 0) energized++;
    countEl.textContent = String(energized);
    xyEl.textContent =
      'x ' + String(Math.round(pointer.sx)).padStart(4, '0') +
      ' y ' + String(Math.round(pointer.sy)).padStart(4, '0');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
