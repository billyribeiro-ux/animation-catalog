/**
 * Light painting. A brush with inertia follows the pointer (or wanders on its own while the
 * pointer rests) and stamps a soft kernel into additive red, green and blue float buffers as it
 * moves. The buffers decay every frame, like a long exposure that slowly forgets, and a tone
 * map with a soft shoulder turns dense light white-hot. The picture is kept at a low internal
 * resolution and scaled up by CSS, which is what makes the light look soft.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER = 400; // internal width in pixels; the height follows the aspect ratio
const KERNEL_RADIUS = 7; // radius of the brush kernel in buffer pixels
const EMISSION = 12; // light deposited by one stamp: the brightness of a stroke
const HALF_LIFE = 1.7; // seconds for a stroke to lose half its brightness
const FOLLOW = 11; // how tightly the brush follows its target: higher is more responsive
const IDLE_DELAY = 1.1; // seconds without pointer movement before the brush wanders alone
const WANDER = [0.17, 0.12, 0.22, 0.17]; // amplitudes of the two sine pairs steering the wander, as shares of the frame
const HUE_SPEED = 0.035; // colour cycles per second
const WARMUP = 7; // seconds of wandering painted before the first frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const exposure = document.querySelector('[data-exposure]');
const ctx = canvas.getContext('2d');

const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);
const smooth = (from, to, value) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

// A 256-entry colour cycle: gold, coral, rose, violet, teal, mint and back.
const PALETTE = Array.from({ length: 256 }, (_, i) => {
  const hue = (i / 256) * 6;
  const chroma = 0.78;
  const mid = chroma * (1 - Math.abs((hue % 2) - 1));
  const [r, g, b] = [[chroma, mid, 0], [mid, chroma, 0], [0, chroma, mid], [0, mid, chroma], [mid, 0, chroma], [chroma, 0, mid]][hue | 0];
  const lift = 0.62 - chroma / 2;
  return [r + lift, g + lift, b + lift];
});

const K = KERNEL_RADIUS * 2 + 1;
const kernel = new Float32Array(K * K);
let total = 0;
for (let y = -KERNEL_RADIUS; y <= KERNEL_RADIUS; y++) {
  for (let x = -KERNEL_RADIUS; x <= KERNEL_RADIUS; x++) {
    const value = Math.exp(-(x * x + y * y) / (2 * (KERNEL_RADIUS / 2.2) ** 2));
    kernel[(y + KERNEL_RADIUS) * K + x + KERNEL_RADIUS] = value;
    total += value;
  }
}
for (let i = 0; i < kernel.length; i++) kernel[i] /= total;

let BW = 0;
let BH = 0;
let N = 0;
let light;
let image;
let out;

function layout() {
  BW = BUFFER;
  BH = Math.round(clamp((BUFFER * hero.clientHeight) / Math.max(1, hero.clientWidth), 140, 420));
  N = BW * BH;
  light = new Float32Array(N * 3);
  canvas.width = BW;
  canvas.height = BH;
  image = ctx.createImageData(BW, BH);
  out = new Uint32Array(image.data.buffer);
}

function stamp(x, y, energy, color) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  const x0 = Math.max(0, cx - KERNEL_RADIUS);
  const x1 = Math.min(BW - 1, cx + KERNEL_RADIUS);
  const y0 = Math.max(0, cy - KERNEL_RADIUS);
  const y1 = Math.min(BH - 1, cy + KERNEL_RADIUS);
  for (let y = y0; y <= y1; y++) {
    let at = y * BW + x0;
    let k = (y - cy + KERNEL_RADIUS) * K + (x0 - cx + KERNEL_RADIUS);
    for (let x = x0; x <= x1; x++, at++, k++) {
      const value = kernel[k] * energy;
      light[at * 3] += value * color[0];
      light[at * 3 + 1] += value * color[1];
      light[at * 3 + 2] += value * color[2];
    }
  }
}

// Decay and tone map in one pass; pixels that are already black are skipped.
function develop(decay) {
  const black = 0xff000000;
  for (let i = 0, j = 0; i < N; i++, j += 3) {
    let r = light[j] * decay - 0.0015;
    let g = light[j + 1] * decay - 0.0015;
    let b = light[j + 2] * decay - 0.0015;
    if (r < 0) r = 0;
    if (g < 0) g = 0;
    if (b < 0) b = 0;
    light[j] = r;
    light[j + 1] = g;
    light[j + 2] = b;
    if (!(r + g + b) && out[i] === black) continue;
    r *= 2.2;
    g *= 2.2;
    b *= 2.2;
    out[i] = (0xff000000 | (clamp((255 * b) / (1 + b), 0, 255) << 16) | (clamp((255 * g) / (1 + g), 0, 255) << 8) | clamp((255 * r) / (1 + r), 0, 255)) >>> 0;
  }
  ctx.putImageData(image, 0, 0);
}

const STEP = 1.2; // buffer pixels between stamps along the brush path
const brush = { x: BUFFER / 2, y: BUFFER / 4 };
const pointer = { x: 0, y: 0 };
let lastMove = -1e9;
let carry = 0;
let fromX = brush.x;
let fromY = brush.y;
let clock = 0;

// Two pairs of sines with unrelated periods drift through an endless, never-repeating loop.
const wander = (time) => ({
  x: BW * (0.66 + WANDER[0] * Math.sin(time * 1.0 + 1.2) + WANDER[1] * Math.sin(time * 0.52 + 4.1)),
  y: BH * (0.54 + WANDER[2] * Math.sin(time * 0.74 + 2.6) + WANDER[3] * Math.sin(time * 1.27 + 0.4)),
});

function step(dt, alone) {
  const time = (clock += dt);
  const goal = alone ? wander(time) : pointer;
  const ease = 1 - Math.exp(-FOLLOW * dt);
  const x = brush.x + (goal.x - brush.x) * ease;
  const y = brush.y + (goal.y - brush.y) * ease;
  const travel = Math.hypot(x - brush.x, y - brush.y);
  const speed = travel / dt;
  brush.x = x;
  brush.y = y;

  // A brush that is barely moving deposits nothing, so resting never burns a hole.
  const gate = smooth(14, 90, speed);
  carry += travel;
  if (gate > 0 && carry >= STEP) {
    const color = PALETTE[((time * HUE_SPEED * 256) & 255) | 0];
    const energy = EMISSION * STEP * gate * (0.3 + 0.7 / (1 + speed / 260));
    // March along the path the brush just covered, one stamp per step.
    while (carry >= STEP) {
      fromX += ((x - fromX) * STEP) / (carry + STEP);
      fromY += ((y - fromY) * STEP) / (carry + STEP);
      stamp(fromX, fromY, energy, color);
      carry -= STEP;
    }
  }
  if (carry > STEP * 4) {
    carry = 0;
    fromX = x;
    fromY = y;
  }
  develop(Math.pow(0.5, dt / HALF_LIFE));
}

hero.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX * BW) / hero.clientWidth;
  pointer.y = (event.clientY * BH) / hero.clientHeight;
  lastMove = performance.now();
});
hero.addEventListener('pointerdown', (event) => {
  pointer.x = (event.clientX * BW) / hero.clientWidth;
  pointer.y = (event.clientY * BH) / hero.clientHeight;
  lastMove = performance.now();
});

layout();
new ResizeObserver(layout).observe(hero);

// Paint ahead of time on the same clock, so the first frame already holds a finished study.
for (let i = 0; i < WARMUP * 60; i++) step(1 / 60, true);

const started = performance.now();
let last = performance.now();
let shown = -1;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt, now - lastMove > IDLE_DELAY * 1000);
  const tenths = ((now - started) / 100) | 0;
  if (tenths !== shown) {
    shown = tenths;
    exposure.textContent = `${String((tenths / 600) | 0).padStart(2, '0')}:${String(((tenths / 10) | 0) % 60).padStart(2, '0')}.${tenths % 10}`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
