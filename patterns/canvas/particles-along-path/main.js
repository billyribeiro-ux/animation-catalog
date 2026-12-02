/**
 * Particles along an SVG path. The routes are authored as <path> elements in a 1280×720 viewBox
 * and sampled once into tables of points and tangents by arc length. A particle is then only a
 * distance along its route: one lookup and a sideways offset put it on the curve, so thousands
 * can ride the same line and braid where the routes cross.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PER_ROUTE = 520; // particles riding each route
const CONVOYS = 5; // bright leaders per route; the other particles trail behind them in trains
const TRAIL_GAP = 70; // mean distance in px between a train and its leader
const SPEED = [320, 250, 350]; // px/s of each route's leaders along the curve
const SPREAD = 9; // px of sideways scatter across a route
const FADE = 0.26; // share of the previous frame erased each time; less gives longer trails
const QUIET = 300; // px radius around the copy where particles dim so the type stays legible
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const copy = document.querySelector('.copy');
const readout = document.querySelector('[data-arrivals]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const VIEW = 1280; // width of the box the paths are authored in; its height is 720
const SAMPLES = 400; // points sampled along each path
const TINTS = [
  [255, 122, 44], // orange
  [244, 241, 234], // cream
  [79, 209, 197], // teal
];

let seed = 31;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// A soft dot per tint, drawn once and stamped for every particle.
const dot = (tint, hard) => {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 48;
  const g = sprite.getContext('2d');
  const shade = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  shade.addColorStop(0, 'rgba(255, 244, 230, 1)');
  shade.addColorStop(hard ? 0.16 : 0.07, `rgba(${tint}, ${hard ? 0.95 : 0.7})`);
  shade.addColorStop(0.5, `rgba(${tint}, ${hard ? 0.3 : 0.16})`);
  shade.addColorStop(1, `rgba(${tint}, 0)`);
  g.fillStyle = shade;
  g.fillRect(0, 0, 48, 48);
  return sprite;
};
const TAILS = TINTS.map((tint) => dot(tint, false));
const HEADS = TINTS.map((tint) => dot(tint, true));

// Sample each path by arc length: x, y and the unit tangent at evenly spaced distances.
const routes = [...document.querySelectorAll('[data-route]')].map((element, index) => {
  const total = element.getTotalLength();
  const table = new Float32Array((SAMPLES + 1) * 4);
  for (let i = 0; i <= SAMPLES; i++) {
    const length = (i / SAMPLES) * total;
    const point = element.getPointAtLength(length);
    const near = element.getPointAtLength(length + (length < total / 2 ? 0.5 : -0.5));
    const span = Math.hypot(near.x - point.x, near.y - point.y) || 1;
    table[i * 4] = point.x;
    table[i * 4 + 1] = point.y;
    table[i * 4 + 2] = (near.x - point.x) / span;
    table[i * 4 + 3] = (near.y - point.y) / span;
  }
  const count = PER_ROUTE;
  const gap = new Float32Array(count); // distance behind its leader
  const off = new Float32Array(count); // sideways offset from the centre of the route
  const size = new Float32Array(count);
  const tone = new Float32Array(count);
  const wave = new Float32Array(count);
  const train = new Uint8Array(count); // which leader a particle follows
  for (let i = 0; i < count; i++) {
    gap[i] = -TRAIL_GAP * Math.log(1 - random() * 0.985);
    off[i] = (random() + random() + random() - 1.5) * SPREAD * 1.6;
    size[i] = 4 + random() * random() * 7;
    tone[i] = 0.3 + random() * 0.7;
    wave[i] = random() * TAU;
    train[i] = i % CONVOYS;
  }
  const head = new Float32Array(CONVOYS);
  const speed = new Float32Array(CONVOYS);
  for (let c = 0; c < CONVOYS; c++) {
    head[c] = (total * (c + index * 0.37)) / CONVOYS;
    speed[c] = SPEED[index] * (0.8 + (0.4 * c) / (CONVOYS - 1));
  }
  return { total, table, gap, off, size, tone, wave, train, head, speed };
});

let width = 0;
let height = 0;
let quietX = 0;
let quietY = 0;
let arrivals = 0;
let shown = -1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const box = copy.getBoundingClientRect();
  const bounds = hero.getBoundingClientRect();
  quietX = box.left - bounds.left + box.width / 2;
  quietY = box.top - bounds.top + box.height / 2;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  const sx = width / VIEW;
  const sy = height / 720;

  // Erase a little of the previous frame rather than all of it, so every dot drags a comet tail.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = FADE;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.025)';
  for (const route of routes) {
    const table = route.table;
    ctx.beginPath();
    ctx.moveTo(table[0] * sx, table[1] * sy);
    for (let i = 8; i <= SAMPLES * 4; i += 8) ctx.lineTo(table[i] * sx, table[i + 1] * sy);
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'lighter';
  routes.forEach((route, index) => {
    const table = route.table;
    for (let c = 0; c < CONVOYS; c++) {
      route.head[c] += route.speed[c] * dt;
      if (route.head[c] > route.total) {
        route.head[c] -= route.total;
        arrivals++;
      }
      const slot = (route.head[c] / route.total) * SAMPLES;
      const i = Math.min(SAMPLES - 1, slot | 0);
      const f = slot - i;
      const x = (table[i * 4] + (table[i * 4 + 4] - table[i * 4]) * f) * sx;
      const y = (table[i * 4 + 1] + (table[i * 4 + 5] - table[i * 4 + 1]) * f) * sy;
      const hush = 0.5 + 0.5 * Math.min(1, Math.max(0, (Math.hypot(x - quietX, y - quietY) / QUIET - 0.35) / 0.65));
      ctx.globalAlpha = hush;
      ctx.drawImage(HEADS[index], x - 22, y - 22, 44, 44);
    }

    const tail = TAILS[index];
    for (let i = 0; i < PER_ROUTE; i++) {
      const along = route.head[route.train[i]] - route.gap[i] + Math.sin(time * 0.9 + route.wave[i]) * 7;
      const slot = (((along / route.total) % 1 + 1) % 1) * SAMPLES;
      const k = Math.min(SAMPLES - 1, slot | 0) * 4;
      const f = slot - (slot | 0);
      const spread = route.off[i] * (1 + 0.35 * Math.sin(time * 1.3 + route.wave[i]));
      const x = (table[k] + (table[k + 4] - table[k]) * f + table[k + 2] * spread) * sx;
      const y = (table[k + 1] + (table[k + 5] - table[k + 1]) * f + table[k + 3] * spread) * sy;
      // Particles near the copy fade back so the type stays on top.
      const hush = 0.22 + 0.78 * Math.min(1, Math.max(0, (Math.hypot(x - quietX, y - quietY) / QUIET - 0.35) / 0.65));
      ctx.globalAlpha = route.tone[i] * hush * (0.8 + 0.2 * Math.sin(time * 3 + route.wave[i]));
      const size = route.size[i];
      ctx.drawImage(tail, x - size, y - size, size * 2, size * 2);
    }
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  if (shown !== arrivals) {
    shown = arrivals;
    readout.textContent = String(arrivals).padStart(6, '0');
  }
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
