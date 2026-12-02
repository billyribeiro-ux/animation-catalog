/**
 * Particles morphing between shapes. Each shape is sampled into the same number of points,
 * ordered by angle around the centre with a little noise mixed in, so particle i always takes
 * point i of the next shape: the swarm turns into the new outline instead of scrambling.
 * Flights are staggered and bow sideways, and while a shape holds every particle keeps
 * circling its own place, so the form never goes still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DOTS = 3600; // particles; every shape uses all of them
const HOLD = 1.4; // seconds a shape holds before it breaks
const MORPH = 1.3; // seconds the change takes
const LEAD = 1.15; // seconds the first shape holds before the cycle starts
const RADIUS = 0.3; // shape radius as a share of the hero height
const ORBIT = 4.5; // px: radius each particle circles around its place while holding
const BOW = 70; // px: sideways bow of the longest flights
const STAGGER = 0.35; // share of MORPH between the first and the last departure
const MIX = 0.5; // radians of noise stirred into the angle order; more scrambles the morph
const TINTS = ['#5ee7ff', '#7fb3ff', '#b18cff', '#e38bff', '#ff7ac6']; // cyan to pink, left to right
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const labels = [...document.querySelectorAll('[data-shape]')];
const shown = document.querySelector('[data-shape-name]');
const TAU = Math.PI * 2;
const ease = (q) => (q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2);

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// A convex outline, its corners listed clockwise in screen space (where y grows downward).
const polygon = (corners) => (x, y) => {
  for (let i = 0; i < corners.length; i++) {
    const [ax, ay] = corners[i];
    const [bx, by] = corners[(i + 1) % corners.length];
    if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) < 0) return false;
  }
  return true;
};
const SHAPES = [
  { name: 'Circle', inside: (x, y) => x * x + y * y < 1 },
  { name: 'Square', inside: polygon([[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) },
  { name: 'Triangle', inside: polygon([[0, -1.08], [0.935, 0.54], [-0.935, 0.54]]) },
  {
    name: 'Star',
    inside: (x, y) => {
      // 0 at a point of the star, 0.5 in the valley between two points
      const turn = (((Math.atan2(y, x) + Math.PI / 2) / (TAU / 5)) % 1 + 1) % 1;
      return x * x + y * y < (0.46 + 0.7 * Math.abs(2 * turn - 1)) ** 2;
    },
  },
];

let W = 0;
let H = 0;
let unit = 1;
let dpr = 1;
let cx = 0;
let cy = 0;
let R = 1;
let points = []; // per shape: x and y of every point, in particle order
// Particle state, one array per property.
let px;
let py;
let sx;
let sy;
let hx;
let hy;
let dx;
let dy;
let nx;
let ny;
let bow;
let delay;
let spinA;
let spinB;
let phaseA;
let phaseB;
let dot;
let cycle = -1; // which shape the clock is on, to notice when the next one lands
let armed = true; // whether the flight out of the current shape still has to start
let origin = performance.now(); // the cycle is read off the wall clock, so slow frames never slow it

/** Exactly DOTS points inside a shape, ordered by angle around the centre (with some noise). */
function sample(inside, salt) {
  seed = salt;
  const xs = new Float32Array(DOTS);
  const ys = new Float32Array(DOTS);
  const keys = new Float32Array(DOTS);
  const order = [];
  for (let i = 0; i < DOTS; i++) {
    let x;
    let y;
    do {
      x = random() * 2.6 - 1.3;
      y = random() * 2.6 - 1.3;
    } while (!inside(x, y));
    xs[i] = x;
    ys[i] = y;
    keys[i] = Math.atan2(y, x) + (random() - 0.5) * MIX;
    order.push(i);
  }
  order.sort((a, b) => keys[a] - keys[b]);
  const out = new Float32Array(DOTS * 2);
  for (let rank = 0; rank < DOTS; rank++) {
    out[rank * 2] = xs[order[rank]];
    out[rank * 2 + 1] = ys[order[rank]];
  }
  return out;
}

function build() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  if (w === W && h === H && points.length) return;
  W = w;
  H = h;
  unit = Math.max(0.5, Math.min(H / 720, W / 1280));
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const portrait = W < H * 0.95;
  cx = W * 0.5;
  cy = portrait ? H * 0.5 : H * 0.585;
  R = Math.min(H * RADIUS * (portrait ? 1.1 : 1), W * 0.34);
  points = SHAPES.map((shape, s) => sample(shape.inside, 11 + s * 97));

  px = new Float32Array(DOTS);
  py = new Float32Array(DOTS);
  sx = new Float32Array(DOTS);
  sy = new Float32Array(DOTS);
  hx = new Float32Array(DOTS);
  hy = new Float32Array(DOTS);
  dx = new Float32Array(DOTS);
  dy = new Float32Array(DOTS);
  nx = new Float32Array(DOTS);
  ny = new Float32Array(DOTS);
  bow = new Float32Array(DOTS);
  delay = new Float32Array(DOTS);
  spinA = new Float32Array(DOTS);
  spinB = new Float32Array(DOTS);
  phaseA = new Float32Array(DOTS);
  phaseB = new Float32Array(DOTS);
  dot = new Float32Array(DOTS);
  for (let i = 0; i < DOTS; i++) {
    hx[i] = sx[i] = cx + points[0][i * 2] * R;
    hy[i] = sy[i] = cy + points[0][i * 2 + 1] * R;
    dx[i] = dy[i] = nx[i] = ny[i] = bow[i] = delay[i] = 0;
    spinA[i] = 0.5 + random() * 0.9;
    spinB[i] = 0.5 + random() * 0.9;
    phaseA[i] = random() * TAU;
    phaseB[i] = random() * TAU;
    dot[i] = (1.7 + random() * 1.1) * unit;
  }
  cycle = -1;
  armed = true;
  origin = performance.now();
}

/** Every particle leaves the point it holds for the point with its own rank in the next shape. */
function morphTo(target) {
  const to = points[target];
  for (let i = 0; i < DOTS; i++) {
    sx[i] = hx[i];
    sy[i] = hy[i];
    hx[i] = cx + to[i * 2] * R;
    hy[i] = cy + to[i * 2 + 1] * R;
    const ex = hx[i] - sx[i];
    const ey = hy[i] - sy[i];
    const len = Math.sqrt(ex * ex + ey * ey) + 0.01;
    dx[i] = ex;
    dy[i] = ey;
    nx[i] = -ey / len; // the flight bows along the normal of its own direction
    ny[i] = ex / len;
    bow[i] = (random() - 0.5) * 2 * BOW * unit * Math.min(1, len / R);
    delay[i] = random() * STAGGER * MORPH;
  }
}

function highlight(index) {
  labels.forEach((button, s) => button.classList.toggle('is-active', s === index));
  shown.textContent = SHAPES[index].name;
}

function frame(now) {
  const time = now / 1000;
  const clock = (now - origin) / 1000;

  // Each cycle holds one shape, then flies to the next. The first flight begins at LEAD.
  const span = HOLD + MORPH;
  const t = clock - LEAD + HOLD;
  const round = clock < LEAD ? 0 : Math.floor(t / span);
  const index = round % SHAPES.length;
  const local = clock < LEAD ? 0 : t - round * span;
  if (round !== cycle) {
    cycle = round;
    armed = true;
  }
  const moving = local >= HOLD;
  if (moving && armed) {
    armed = false;
    const target = (index + 1) % SHAPES.length;
    morphTo(target);
    highlight(target);
  }

  const flight = MORPH * (1 - STAGGER);
  const sway = ORBIT * unit;
  for (let i = 0; i < DOTS; i++) {
    let x = hx[i];
    let y = hy[i];
    if (moving) {
      const e = ease(Math.max(0, Math.min(1, (local - HOLD - delay[i]) / flight)));
      const side = Math.sin(Math.PI * e) * bow[i];
      x = sx[i] + dx[i] * e + nx[i] * side;
      y = sy[i] + dy[i] * e + ny[i] * side;
    }
    // The swarm never goes still: every particle circles its own place.
    px[i] = x + Math.cos(time * spinA[i] + phaseA[i]) * sway;
    py[i] = y + Math.sin(time * spinB[i] * 0.9 + phaseB[i]) * sway;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  const left = cx - R * 1.2;
  const band = (R * 2.4) / TINTS.length;
  for (let tint = 0; tint < TINTS.length; tint++) {
    ctx.fillStyle = TINTS[tint];
    ctx.beginPath();
    for (let i = 0; i < DOTS; i++) {
      const at = Math.min(TINTS.length - 1, Math.max(0, ((px[i] - left) / band) | 0));
      if (at !== tint) continue;
      const r = dot[i];
      ctx.moveTo(px[i] + r, py[i]);
      ctx.arc(px[i], py[i], r, 0, TAU);
    }
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  requestAnimationFrame(frame);
}

labels.forEach((button, s) =>
  button.addEventListener('click', () => {
    // Move the origin so that the clock now reads the instant the flight toward this shape begins.
    origin = performance.now() - (LEAD + HOLD + 0.02 + (s - 1 + SHAPES.length) * (HOLD + MORPH)) * 1000;
  }),
);

build();
new ResizeObserver(build).observe(hero);
document.querySelector('[data-dots]').textContent = DOTS.toLocaleString('en-US');
requestAnimationFrame(frame);
