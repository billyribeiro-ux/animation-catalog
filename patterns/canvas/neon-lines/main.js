/**
 * Neon traces. Agents run along a fixed set of spline routes and each keeps a short ring
 * buffer of its recent positions. Every frame the history is redrawn as tapering segments whose
 * alpha falls with age, in two passes: thick onto a quarter-resolution glow layer that is
 * scaled up with smoothing, and thin at full size for the hot core.
 */

// --- Tunables ---------------------------------------------------------------------------------
const AGENTS = 34; // probes on the network
const TRAIL = 28; // positions each probe remembers: the length of its tail
const SPACING = 9; // px between remembered positions
const SPEED = [0.09, 0.2]; // share of a route travelled per second: slowest and fastest probe
const COLORS = [[57, 232, 255], [255, 72, 184], [190, 255, 80]]; // express, regional, freight
const GLOW_SCALE = 4; // glow layer is this many times smaller than the frame
const ROUTES = [ // control points of the routes, as shares of the frame
  [[-0.06, 0.2], [0.2, 0.08], [0.46, 0.34], [0.72, 0.1], [1.06, 0.3]],
  [[-0.06, 0.62], [0.24, 0.5], [0.4, 0.8], [0.62, 0.58], [0.82, 0.84], [1.06, 0.64]],
  [[-0.06, 0.44], [0.18, 0.4], [0.3, 0.2], [0.56, 0.52], [0.76, 0.42], [1.06, 0.52]],
  [[-0.06, 0.86], [0.2, 0.92], [0.5, 0.7], [0.8, 0.94], [1.06, 0.8]],
  [[-0.06, 0.06], [0.3, 0.02], [0.6, 0.22], [0.9, 0.04], [1.06, 0.16]],
  [[0.1, -0.06], [0.3, 0.3], [0.5, 0.62], [0.72, 0.9], [0.9, 1.06]],
  [[0.92, -0.06], [0.76, 0.26], [0.5, 0.46], [0.36, 0.76], [0.2, 1.06]],
  [[1.06, 0.4], [0.86, 0.5], [0.66, 0.28], [0.5, 0.7], [0.3, 0.9], [0.1, 1.06]],
];
// ---------------------------------------------------------------------------------------------

const SAMPLES = 300;
const STEPS = TRAIL / 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const load = document.querySelector('[data-load]');
const ctx = canvas.getContext('2d');
const glow = document.createElement('canvas');
const glowCtx = glow.getContext('2d');
const base = document.createElement('canvas');
const baseCtx = base.getContext('2d');

const spline = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);

let routes = [];
function buildRoutes() {
  routes = ROUTES.map((controls) => {
    const points = new Float32Array(SAMPLES * 2);
    for (let i = 0; i < SAMPLES; i++) {
      const at = (i / (SAMPLES - 1)) * (controls.length - 1);
      const k = Math.min(controls.length - 2, Math.floor(at));
      const t = at - k;
      const p = (n) => controls[Math.min(controls.length - 1, k + n)];
      points[i * 2] = spline(p(0)[0], p(1)[0], p(2)[0], p(3)[0], t) * W;
      points[i * 2 + 1] = spline(p(0)[1], p(1)[1], p(2)[1], p(3)[1], t) * H;
    }
    return points;
  });
}
const pointOn = (route, share) => {
  const at = share * (SAMPLES - 1);
  const i = Math.min(SAMPLES - 2, Math.floor(at));
  const t = at - i;
  return [route[i * 2] + (route[i * 2 + 2] - route[i * 2]) * t, route[i * 2 + 1] + (route[i * 2 + 3] - route[i * 2 + 1]) * t];
};

// Per-probe state lives in typed arrays; the trail is one ring buffer per probe.
const routeOf = new Uint8Array(AGENTS);
const share = new Float32Array(AGENTS);
const speed = new Float32Array(AGENTS);
const heading = new Int8Array(AGENTS);
const colorOf = new Uint8Array(AGENTS);
const cursor = new Uint8Array(AGENTS);
const remembered = new Uint8Array(AGENTS);
const trail = new Float32Array(AGENTS * TRAIL * 2);
const lastX = new Float32Array(AGENTS);
const lastY = new Float32Array(AGENTS);
const pulses = Array.from({ length: 12 }, () => ({ x: 0, y: 0, age: 1, color: 0 }));
let pulseAt = 0;

let seed = 73;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function respawn(i) {
  routeOf[i] = (random() * routes.length) | 0;
  heading[i] = random() < 0.5 ? 1 : -1;
  share[i] = heading[i] > 0 ? 0 : 1;
  speed[i] = SPEED[0] + random() * (SPEED[1] - SPEED[0]);
  colorOf[i] = (colorOf[i] + 1 + ((random() * 2) | 0)) % COLORS.length;
  cursor[i] = 0;
  remembered[i] = 0;
  const [x, y] = pointOn(routes[routeOf[i]], share[i]);
  lastX[i] = x;
  lastY[i] = y;
  const pulse = pulses[pulseAt];
  pulseAt = (pulseAt + 1) % pulses.length;
  pulse.x = x;
  pulse.y = y;
  pulse.age = 0;
  pulse.color = colorOf[i];
}

function move(dt) {
  for (let i = 0; i < AGENTS; i++) {
    share[i] += speed[i] * heading[i] * dt;
    if (share[i] < 0 || share[i] > 1) {
      respawn(i);
      continue;
    }
    const [x, y] = pointOn(routes[routeOf[i]], share[i]);
    // Remember points at a fixed spacing, filling in the gaps left by long frames.
    let lx = lastX[i];
    let ly = lastY[i];
    const gap = Math.hypot(x - lx, y - ly);
    const steps = Math.floor(gap / SPACING);
    const base = i * TRAIL * 2;
    for (let step = 0; step < steps && step < TRAIL; step++) {
      lx += ((x - lx) * SPACING) / (gap - step * SPACING);
      ly += ((y - ly) * SPACING) / (gap - step * SPACING);
      trail[base + cursor[i] * 2] = lx;
      trail[base + cursor[i] * 2 + 1] = ly;
      cursor[i] = (cursor[i] + 1) % TRAIL;
      remembered[i] = Math.min(TRAIL, remembered[i] + 1);
    }
    if (steps) {
      lastX[i] = lx;
      lastY[i] = ly;
    }
  }
  for (const pulse of pulses) pulse.age = Math.min(1, pulse.age + dt * 1.6);
}

// Paint strings are built once per colour and age step, not per frame.
let paint = [];
function buildPaint() {
  paint = COLORS.map((color) =>
    Array.from({ length: STEPS }, (_, step) => {
      const fade = (1 - (step * 2 + 2) / TRAIL) ** 1.7;
      return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${fade})`;
    }),
  );
}

function trace(context, width, strength) {
  context.lineCap = 'round';
  for (let step = 0; step < STEPS; step++) {
    for (let color = 0; color < COLORS.length; color++) {
      context.beginPath();
      let drawn = false;
      for (let i = 0; i < AGENTS; i++) {
        if (colorOf[i] !== color || remembered[i] < step * 2 + 3) continue;
        const base = i * TRAIL * 2;
        for (let j = step * 2; j <= step * 2 + 1; j++) {
          const from = (cursor[i] - j - 1 + TRAIL * 2) % TRAIL;
          const to = (cursor[i] - j - 2 + TRAIL * 2) % TRAIL;
          context.moveTo(trail[base + from * 2], trail[base + from * 2 + 1]);
          context.lineTo(trail[base + to * 2], trail[base + to * 2 + 1]);
        }
        drawn = true;
      }
      if (!drawn) continue;
      context.strokeStyle = paint[color][step];
      context.globalAlpha = strength;
      context.lineWidth = width * (0.3 + 0.7 * (1 - step / STEPS));
      context.stroke();
    }
  }
  context.globalAlpha = 1;
}

function heads(context, radius) {
  for (let i = 0; i < AGENTS; i++) {
    const [x, y] = pointOn(routes[routeOf[i]], share[i]);
    context.fillStyle = paint[colorOf[i]][0];
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
}

function draw(dt) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(base, 0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';

  glowCtx.setTransform(1 / GLOW_SCALE, 0, 0, 1 / GLOW_SCALE, 0, 0);
  glowCtx.globalCompositeOperation = 'source-over';
  glowCtx.clearRect(0, 0, W, H);
  glowCtx.globalCompositeOperation = 'lighter';
  trace(glowCtx, 5, 0.5);
  heads(glowCtx, 6);
  ctx.drawImage(glow, 0, 0, W, H);

  trace(ctx, 1.7 * dpr, 0.95);
  heads(ctx, 2.2 * dpr);
  for (const pulse of pulses) {
    if (pulse.age >= 1) continue;
    ctx.strokeStyle = paint[pulse.color][0];
    ctx.globalAlpha = (1 - pulse.age) * 0.7;
    ctx.lineWidth = 1.2 * dpr;
    ctx.beginPath();
    ctx.arc(pulse.x, pulse.y, 4 + pulse.age * 46, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

let W = 0;
let H = 0;
let dpr = 1;
function layout() {
  W = hero.clientWidth;
  H = hero.clientHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  glow.width = Math.ceil(W / GLOW_SCALE);
  glow.height = Math.ceil(H / GLOW_SCALE);
  buildRoutes();
  buildPaint();

  // The dim network the probes run on, drawn once.
  base.width = canvas.width;
  base.height = canvas.height;
  baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  baseCtx.lineWidth = 1;
  baseCtx.strokeStyle = 'rgba(150, 172, 214, 0.2)';
  for (const route of routes) {
    baseCtx.beginPath();
    baseCtx.moveTo(route[0], route[1]);
    for (let i = 1; i < SAMPLES; i++) baseCtx.lineTo(route[i * 2], route[i * 2 + 1]);
    baseCtx.stroke();
    for (const end of [0, SAMPLES - 1]) {
      baseCtx.beginPath();
      baseCtx.arc(route[end * 2], route[end * 2 + 1], 3, 0, Math.PI * 2);
      baseCtx.stroke();
    }
  }
  for (let i = 0; i < AGENTS; i++) {
    respawn(i);
    share[i] = random();
    remembered[i] = 0;
  }
  // No arrivals on the first frame: every pulse starts spent.
  for (const pulse of pulses) pulse.age = 1;
  // A short warm-up gives every probe a full tail before the first frame.
  for (let i = 0; i < 150; i++) move(1 / 60);
}

let last = performance.now();
let clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  move(dt);
  draw(dt);
  if (clock > 0.5) {
    clock = 0;
    load.textContent = `${(1.14 + Math.sin(now * 0.0013) * 0.07 + random() * 0.03).toFixed(2)}k/s`;
  }
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
