/**
 * Neuron spike propagation. Two ganglia of neurones are wired by curved axons; spikes ride
 * the axons as glowing comets, each arrival flashes the soma and can fire the downstream
 * cell after a synaptic delay, and cells also fire spontaneously between refractory windows.
 * Spikes come from a fixed pool, the wiring is generated once, and the sim is warm-started
 * so the page opens with traffic already in flight.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CLUSTERS = [
  { x: 0.35, y: 0.56, n: 7, spread: 0.12 },
  { x: 0.73, y: 0.44, n: 8, spread: 0.14 },
];
const SPIKE_SPEED = 0.52;   // curve lengths crossed per second
const FIRE_DELAY = 0.09;    // synaptic delay before the downstream cell fires
const PROPAGATE = 0.85;     // chance an arriving spike makes the next cell fire
const REFRACTORY = 1.2;     // seconds a cell stays quiet after firing
const SPONT_MIN = 2.4;      // earliest spontaneous fire per cell
const SPONT_RANGE = 6.0;    // spread of spontaneous fire times
const FLASH_DECAY = 0.9;    // seconds a soma glow takes to fade
const MAX_SPIKES = 70;      // pooled spikes
const TRAIL_K = 3;          // trail segments per spike
const WARMUP = 4.2;         // seconds of traffic already run when the page opens
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countReadout = document.querySelector('[data-count]');
const rateReadout = document.querySelector('[data-rate]');
const nodesReadout = document.querySelector('[data-nodes]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1;

let seed = 20240915;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const gauss = () => (rand() + rand() + rand() + rand() - 2) * 0.7;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Wiring: two clusters chained left-to-right inside, plus inter-cluster axons and one
// feedback axon so activity can loop.
const nodes = [];
const ranges = [];
for (const cl of CLUSTERS) {
  const start = nodes.length;
  for (let i = 0; i < cl.n; i++) {
    nodes.push({
      nx: clamp(cl.x + gauss() * cl.spread, 0.06, 0.96),
      ny: clamp(cl.y + gauss() * cl.spread * 1.5, 0.12, 0.9),
      out: [],
      flash: 0,
      fireAt: -1,
      refractUntil: -1,
      nextSpont: rand() * SPONT_RANGE,
    });
  }
  ranges.push({ start, end: nodes.length });
}
const edges = [];
for (const range of ranges) {
  const order = [];
  for (let i = range.start; i < range.end; i++) order.push(i);
  order.sort((a, b) => nodes[a].nx - nodes[b].nx);
  for (let p = 0; p < order.length; p++) {
    if (p + 1 < order.length) addEdge(order[p], order[p + 1]);
    if (p + 2 < order.length && rand() < 0.45) addEdge(order[p], order[p + 2]);
  }
}
const aOrder = [];
for (let i = ranges[0].start; i < ranges[0].end; i++) aOrder.push(i);
const bOrder = [];
for (let i = ranges[1].start; i < ranges[1].end; i++) bOrder.push(i);
aOrder.sort((a, b) => nodes[a].nx - nodes[b].nx);
bOrder.sort((a, b) => nodes[b].nx - nodes[a].nx);
addEdge(aOrder[aOrder.length - 1], bOrder[bOrder.length - 1]);
addEdge(aOrder[aOrder.length - 2], bOrder[bOrder.length - 2]);
addEdge(bOrder[bOrder.length - 1], aOrder[2]);

function addEdge(a, b) {
  const na = nodes[a];
  const nb = nodes[b];
  const mx = (na.nx + nb.nx) / 2;
  const my = (na.ny + nb.ny) / 2;
  const dx = nb.nx - na.nx;
  const dy = nb.ny - na.ny;
  const len = Math.hypot(dx, dy) || 1;
  const bend = (rand() - 0.5) * 0.14;
  const edge = {
    a,
    b,
    cx: mx + (-dy / len) * bend,
    cy: my + (dx / len) * bend,
    len,
  };
  edges.push(edge);
  na.out.push(edges.length - 1);
}

// Spike pool.
const spikeE = new Int16Array(MAX_SPIKES);
const spikeT = new Float32Array(MAX_SPIKES);
const spikeS = new Float32Array(MAX_SPIKES);
const spikeFrom = new Uint8Array(MAX_SPIKES);
const spikeA = new Uint8Array(MAX_SPIKES);
const freeSpikes = [];
for (let i = MAX_SPIKES - 1; i >= 0; i--) freeSpikes.push(i);

function spawnSpike(edgeIndex, from) {
  if (!freeSpikes.length) return;
  const i = freeSpikes.pop();
  spikeE[i] = edgeIndex;
  spikeT[i] = 0;
  spikeFrom[i] = from;
  spikeS[i] = SPIKE_SPEED * (0.85 + Math.random() * 0.4);
  spikeA[i] = 1;
}

function fire(node, t) {
  node.refractUntil = t + REFRACTORY;
  node.flash = 1;
  firedTimes.push(t);
  for (const e of node.out) spawnSpike(e, 0);
}

const firedTimes = [];

function update(dt, t) {
  for (const node of nodes) {
    if (node.flash > 0) node.flash = Math.max(0, node.flash - dt / FLASH_DECAY);
    if (t >= node.nextSpont) {
      if (t >= node.refractUntil) {
        fire(node, t);
        node.nextSpont = t + SPONT_MIN + Math.random() * SPONT_RANGE;
      } else {
        node.nextSpont = t + 0.8;
      }
    }
    if (node.fireAt >= 0 && t >= node.fireAt) {
      node.fireAt = -1;
      fire(node, t);
    }
  }
  for (let i = 0; i < MAX_SPIKES; i++) {
    if (!spikeA[i]) continue;
    spikeT[i] += spikeS[i] * dt;
    if (spikeT[i] >= 1) {
      spikeA[i] = 0;
      freeSpikes.push(i);
      const edge = edges[spikeE[i]];
      const node = spikeFrom[i] ? nodes[edge.a] : nodes[edge.b];
      node.flash = 1;
      if (t > node.refractUntil && Math.random() < PROPAGATE) node.fireAt = t + FIRE_DELAY;
    }
  }
  while (firedTimes.length && firedTimes[0] < t - 3) firedTimes.shift();
}

const pt = { x: 0, y: 0 };
function qpoint(edge, t) {
  const na = nodes[edge.a];
  const nb = nodes[edge.b];
  const u = 1 - t;
  pt.x = (u * u * na.nx + 2 * u * t * edge.cx + t * t * nb.nx) * W;
  pt.y = (u * u * na.ny + 2 * u * t * edge.cy + t * t * nb.ny) * H;
}

function makeGlow(size, r, g, b, inner) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${inner})`);
  grad.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${inner * 0.35})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, size, size);
  return c;
}
const spikeGlow = makeGlow(48, 255, 186, 100, 0.9);
const somaGlow = makeGlow(64, 255, 196, 120, 0.75);

const dust = [];
for (let i = 0; i < 14; i++) {
  dust.push({ x: Math.random(), y: Math.random(), s: 0.006 + Math.random() * 0.016 });
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);

  // Axons: one path, one stroke.
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(148, 130, 200, 0.17)';
  ctx.lineWidth = 1.2 * unit;
  ctx.beginPath();
  for (const edge of edges) {
    const na = nodes[edge.a];
    const nb = nodes[edge.b];
    ctx.moveTo(na.nx * W, na.ny * H);
    ctx.quadraticCurveTo(edge.cx * W, edge.cy * H, nb.nx * W, nb.ny * H);
  }
  ctx.stroke();

  // Dust.
  ctx.fillStyle = '#cbbfe8';
  for (const d of dust) {
    const dy = ((d.y - t * d.s) % 1 + 1) % 1;
    ctx.globalAlpha = 0.08;
    ctx.fillRect(d.x * W, dy * H, 1.5 * unit, 1.5 * unit);
  }

  // Trails as short polylines, heads as glow blits.
  ctx.lineCap = 'round';
  let inFlight = 0;
  for (let i = 0; i < MAX_SPIKES; i++) {
    if (!spikeA[i]) continue;
    inFlight++;
    const edge = edges[spikeE[i]];
    qpoint(edge, spikeT[i]);
    const hx = pt.x;
    const hy = pt.y;
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = '#ffc987';
    ctx.lineWidth = 2 * unit;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    for (let k = 1; k <= TRAIL_K; k++) {
      const tt = spikeT[i] - 0.06 * k;
      if (tt < 0) break;
      qpoint(edge, tt);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    const s = 30 * unit;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(spikeGlow, hx - s / 2, hy - s / 2, s, s);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff3d9';
    ctx.fillRect(hx - 1.2 * unit, hy - 1.2 * unit, 2.4 * unit, 2.4 * unit);
  }

  // Somas: base dot, glow while flashing, expanding ring on arrival.
  for (const node of nodes) {
    const x = node.nx * W;
    const y = node.ny * H;
    if (node.flash > 0.03) {
      const s = (26 + 44 * node.flash) * unit;
      ctx.globalAlpha = node.flash * 0.9;
      ctx.drawImage(somaGlow, x - s / 2, y - s / 2, s, s);
      if (node.flash < 0.97) {
        ctx.globalAlpha = node.flash * 0.5;
        ctx.strokeStyle = '#ffd9a0';
        ctx.lineWidth = 1.2 * unit;
        ctx.beginPath();
        ctx.arc(x, y, 6 + (1 - node.flash) * 22 * unit, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 0.32 + 0.6 * node.flash;
    ctx.fillStyle = '#e6dcff';
    ctx.beginPath();
    ctx.arc(x, y, (2.4 + 2 * node.flash) * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  countReadout.textContent = String(inFlight);
  rateReadout.textContent = (firedTimes.length / 3).toFixed(1);
  nodesReadout.textContent = String(nodes.length);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
}

new ResizeObserver(layout).observe(hero);
layout();

// Warm start: half a minute of light traffic so the first frame already carries spikes.
let simT = 0;
const warmStep = 1 / 60;
for (let i = 0; i < Math.round(WARMUP / warmStep); i++) {
  simT += warmStep;
  update(warmStep, simT);
}
draw(simT);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  simT += dt;
  update(dt, simT);
  draw(simT);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
