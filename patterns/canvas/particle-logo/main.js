/**
 * Logo assembled from particles. The mark is drawn once with paths on an offscreen canvas and
 * sampled into points; every particle owns one of them and is pulled toward it by a damped
 * spring, so wherever it is thrown it always finds its way back. A click fires an outward
 * impulse from the pointer and switches the springs off for a moment, so the mark bursts, drifts
 * as loose dust and then gathers again. The pointer shoves nearby particles aside, and a weak
 * wave keeps the settled mark breathing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DOTS = 3600; // particles in the mark
const PULL = 11; // per second²: spring constant that draws a particle home
const DAMP = 2.3; // per second: velocity damping; lower lets the mark overshoot and ring
const BLAST = 700; // px/s: impulse given to a particle right under the click
const FLOAT = [0.45, 1.5]; // seconds a thrown particle drifts before its spring eases back in: shortest and longest
const RAMP = 0.5; // seconds the spring takes to reach full strength once it returns
const REACH = 600; // px: distance at which a click no longer moves a particle
const SHOVE = 300; // px/s²: push felt by a particle under the pointer
const TOUCH = 84; // px: radius of the pointer's influence
const WAVE = 26; // px/s²: strength of the ambient wave that keeps the mark breathing
const FIT = 0.66; // width of the mark as a share of the canvas's shorter side
const STEP = 1 / 60; // seconds of spring physics per simulation step
const TINTS = ['#d9ff5c', '#b4f777', '#8aee93', '#62e5b4', '#4fd6e6']; // lime to aqua, left to right
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const mark = document.querySelector('[data-mark]');
const ctx = mark.getContext('2d');
const TAU = Math.PI * 2;

let seed = 13;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Particles: one typed array per property, so the loop allocates nothing.
const px = new Float32Array(DOTS);
const py = new Float32Array(DOTS);
const hx = new Float32Array(DOTS);
const hy = new Float32Array(DOTS);
const vx = new Float32Array(DOTS);
const vy = new Float32Array(DOTS);
const phase = new Float32Array(DOTS);
const freeAt = new Float32Array(DOTS); // wall-clock time at which each spring comes back on
const dot = new Float32Array(DOTS);
const tint = new Uint8Array(DOTS);

const mask = document.createElement('canvas');
mask.width = mask.height = 256;
const mctx = mask.getContext('2d', { willReadFrequently: true });

let W = 0;
let H = 0;
let unit = 1;
let dpr = 1;
let touch = 0;
let touchX = 0;
let touchY = 0;

/** The mark: an orbit that weaves through a ring, with a satellite riding it. */
function drawMark() {
  const c = 128;
  const u = 84;
  const tilt = -0.52;
  const g = mctx;
  const orbit = (from, to, width) => {
    g.lineWidth = u * width;
    g.beginPath();
    g.ellipse(c, c, u * 1.42, u * 0.46, tilt, from, to);
    g.stroke();
  };
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineCap = 'butt';
  orbit(Math.PI / 2, Math.PI * 1.5, 0.1); // the far half of the orbit, behind the ring
  g.lineWidth = u * 0.34;
  g.beginPath();
  g.arc(c, c, u * 0.83, 0, TAU); // the ring
  g.stroke();
  g.globalCompositeOperation = 'destination-out';
  orbit(-Math.PI / 2, Math.PI / 2, 0.22); // open a gap where the near half crosses in front
  g.globalCompositeOperation = 'source-over';
  orbit(-Math.PI / 2, Math.PI / 2, 0.1); // the near half, in front
  g.beginPath();
  g.arc(c + Math.cos(tilt) * u * 1.42, c + Math.sin(tilt) * u * 1.42, u * 0.17, 0, TAU); // the satellite
  g.fill();
}

/** Fills hx and hy with DOTS evenly chosen points of the mark, in mask units, and returns the grid pitch. */
function sample() {
  drawMark();
  const data = mctx.getImageData(0, 0, 256, 256).data;
  let area = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 120) area++;
  const pitch = Math.sqrt((area * 0.9) / DOTS); // a grid that yields a few more spots than needed
  const spots = [];
  for (let y = pitch / 2; y < 256; y += pitch) {
    const row = Math.floor(y) * 256;
    for (let x = pitch / 2; x < 256; x += pitch) {
      if (data[(row + Math.floor(x)) * 4 + 3] > 120) spots.push((x - 128) / 128, (y - 128) / 128);
    }
  }
  // Keep exactly DOTS spots: a partial shuffle picks them evenly out of the grid.
  const found = spots.length / 2;
  for (let i = 0; i < DOTS; i++) {
    const k = found > i ? i + ((random() * (found - i)) | 0) : (random() * found) | 0;
    hx[i] = spots[k * 2];
    hy[i] = spots[k * 2 + 1];
    if (found > i) {
      spots[k * 2] = spots[i * 2];
      spots[k * 2 + 1] = spots[i * 2 + 1];
    }
  }
  return pitch;
}

function build() {
  const w = Math.max(1, mark.clientWidth);
  const h = Math.max(1, mark.clientHeight);
  if (w === W && h === H) return;
  W = w;
  H = h;
  unit = Math.max(0.5, Math.min(H / 720, W / 1280));
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  mark.width = Math.round(W * dpr);
  mark.height = Math.round(H * dpr);
  const pitch = sample();
  const scale = (Math.min(W, H) * FIT) / 2 / 0.92; // the mark spans 0.92 of the mask's half-width
  const left = W / 2 - 0.92 * scale;
  for (let i = 0; i < DOTS; i++) {
    hx[i] = W / 2 + hx[i] * scale;
    hy[i] = H / 2 + hy[i] * scale;
    px[i] = random() * W; // the cloud the mark assembles from
    py[i] = random() * H;
    vx[i] = vy[i] = 0;
    phase[i] = random() * TAU;
    dot[i] = ((pitch / 128) * scale) * (0.56 + random() * 0.14);
    tint[i] = Math.min(TINTS.length - 1, Math.max(0, (((hx[i] - left) / (1.84 * scale)) * TINTS.length) | 0));
  }
}

/**
 * A click throws every particle within reach away from the pointer and switches its spring off for
 * a moment, so the mark bursts, drifts as loose dust and only then gathers again.
 */
function blast(x, y) {
  const reach = REACH * unit;
  const time = performance.now() / 1000;
  for (let i = 0; i < DOTS; i++) {
    const dx = px[i] - x;
    const dy = py[i] - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > reach) continue;
    const force = BLAST * unit * (1 - d / reach) * (0.55 + 0.45 * random());
    const angle = Math.atan2(dy, dx) + (random() - 0.5) * 0.9;
    vx[i] += Math.cos(angle) * force;
    vy[i] += Math.sin(angle) * force;
    freeAt[i] = time + FLOAT[0] + random() * (FLOAT[1] - FLOAT[0]);
  }
}

let last = performance.now();
let owed = 0; // seconds of physics still to run, so slow frames slow nothing down
function frame(now) {
  const started = performance.now();
  const time = now / 1000;
  owed = Math.min(0.5, owed + (now - last) / 1000);
  last = now;
  const wave = WAVE * unit;
  const shove = SHOVE * unit;
  const reach = TOUCH * unit;
  const reach2 = reach * reach;
  while (owed >= STEP && performance.now() - started < 40) {
    owed -= STEP;
    for (let i = 0; i < DOTS; i++) {
      const x = px[i];
      const y = py[i];
      // Spring home, damped, plus a slow wave that travels across the mark and a little private
      // jitter. After a click the spring is off for a while, then eases back in.
      const pull = PULL * Math.max(0, Math.min(1, (time - freeAt[i]) / RAMP));
      let fx = (hx[i] - x) * pull - vx[i] * DAMP + (Math.sin(time * 0.8 + hx[i] * 0.012 + hy[i] * 0.016) + Math.sin(time * 1.3 + phase[i]) * 0.3) * wave;
      let fy = (hy[i] - y) * pull - vy[i] * DAMP + (Math.cos(time * 0.66 + hx[i] * 0.014 - hy[i] * 0.01) * 1.2 + Math.cos(time * 1.1 + phase[i] * 1.7) * 0.3) * wave;
      if (touch) {
        const dx = x - touchX;
        const dy = y - touchY;
        const d2 = dx * dx + dy * dy;
        if (d2 < reach2) {
          const d = Math.sqrt(d2) + 1;
          const push = (shove * (1 - d / reach)) / d;
          fx += dx * push;
          fy += dy * push;
        }
      }
      vx[i] += fx * STEP;
      vy[i] += fy * STEP;
      px[i] = x + vx[i] * STEP;
      py[i] = y + vy[i] * STEP;
    }
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  for (let color = 0; color < TINTS.length; color++) {
    ctx.fillStyle = TINTS[color];
    ctx.beginPath();
    for (let i = 0; i < DOTS; i++) {
      if (tint[i] !== color) continue;
      const r = dot[i];
      ctx.moveTo(px[i] + r, py[i]);
      ctx.arc(px[i], py[i], r, 0, TAU);
    }
    ctx.fill();
  }
  requestAnimationFrame(frame);
}

mark.addEventListener('pointermove', (event) => {
  touch = 1;
  touchX = event.offsetX;
  touchY = event.offsetY;
});
mark.addEventListener('pointerleave', () => (touch = 0));
mark.addEventListener('click', (event) => blast(event.offsetX, event.offsetY));

build();
new ResizeObserver(build).observe(mark);
requestAnimationFrame(frame);
