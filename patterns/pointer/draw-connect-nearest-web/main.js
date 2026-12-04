/**
 * Nearest-neighbour web.
 *
 * Every SAMPLE_DIST px of pointer travel drops an amber node. On landing, each node sorts
 * the existing nodes by distance and stitches itself to its nearest few within LINK_RADIUS;
 * every CROSS_EVERY-th node also throws one longer cross-link for depth. Links draw
 * themselves from their new node with an ease-out grow, then shimmer slowly; nodes pop in
 * and drift a couple of pixels on a slow sine so the whole web breathes. Everything is
 * redrawn each frame from the node list — a small constellation is pre-seeded near the
 * centre-right so the page opens composed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SAMPLE_DIST = 26;     // px of travel before a node is dropped
const LINK_RADIUS = 150;    // max distance for an auto-link
const LINKS_PER_NODE = 3;   // nearest neighbours each new node stitches to
const CROSS_EVERY = 7;      // every Nth node also throws a longer cross-link
const CROSS_RADIUS = 240;   // reach of the cross-link
const DRIFT = 1.8;          // px of ambient drift per node
const GROW = 0.38;          // seconds for a link to draw itself
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('.scene');
const web = document.querySelector('[data-web]');
const ctx = web.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;

const nodes = [];
const links = [];
const linked = new Set();
const linkKey = (a, b) => (a < b ? a + ':' + b : b + ':' + a);

function makeRadialSprite(radius, stops) {
  const size = Math.ceil(radius * 2);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(radius, radius, 0, radius, radius, radius);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
const halo = makeRadialSprite(7, [[0, 'rgba(242,165,76,0.5)'], [0.55, 'rgba(242,165,76,0.14)'], [1, 'rgba(242,165,76,0)']]);
const glow = makeRadialSprite(260, [[0, 'rgba(242,165,76,0.1)'], [0.5, 'rgba(242,165,76,0.04)'], [1, 'rgba(242,165,76,0)']]);

function addNode(x, y, born) {
  const id = nodes.length;
  nodes.push({ x, y, ph: Math.random() * Math.PI * 2, born });
  const cand = [];
  for (let i = 0; i < id; i++) {
    const d = Math.hypot(nodes[i].x - x, nodes[i].y - y);
    if (d < LINK_RADIUS) cand.push([d, i]);
  }
  cand.sort((p, q) => p[0] - q[0]);
  let made = 0;
  for (const [d, i] of cand) {
    if (made >= LINKS_PER_NODE) break;
    const key = linkKey(i, id);
    if (linked.has(key)) continue;
    linked.add(key);
    links.push({ a: i, b: id, len: d, born });
    made++;
  }
  if (id > 0 && id % CROSS_EVERY === 0) {
    let best = -1;
    let bd = CROSS_RADIUS;
    for (let i = 0; i < id; i++) {
      const key = linkKey(i, id);
      if (linked.has(key)) continue;
      const d = Math.hypot(nodes[i].x - x, nodes[i].y - y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    if (best >= 0) {
      linked.add(linkKey(best, id));
      links.push({ a: best, b: id, len: bd, born });
    }
  }
}

function pos(i, t) {
  const n = nodes[i];
  return {
    x: n.x + Math.sin(t * 0.55 + n.ph) * DRIFT,
    y: n.y + Math.cos(t * 0.48 + n.ph * 1.7) * DRIFT,
  };
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

// --- Pointer ----------------------------------------------------------------------------------
let lastP = null;
let acc = 0;
let tx = 0;
let ty = 0;
let sx = 0;
let sy = 0;
let seen = false;

window.addEventListener('pointermove', (e) => {
  const r = scene.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  tx = x;
  ty = y;
  if (!seen) {
    sx = x;
    sy = y;
    seen = true;
  }
  if (!lastP) {
    lastP = { x, y };
    return;
  }
  const d = Math.hypot(x - lastP.x, y - lastP.y);
  if (d > 0) {
    const tNow = performance.now() / 1000;
    let placed = SAMPLE_DIST - acc;
    while (placed <= d) {
      const k = placed / d;
      addNode(lastP.x + (x - lastP.x) * k, lastP.y + (y - lastP.y) * k, tNow);
      placed += SAMPLE_DIST;
    }
    acc = d - (placed - SAMPLE_DIST);
    lastP = { x, y };
  }
});

let shownNodes = -1;
let shownLinks = -1;

function resize() {
  w = Math.max(1, scene.clientWidth);
  h = Math.max(1, scene.clientHeight);
  web.width = Math.round(w * DPR);
  web.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(scene);
resize();

// pre-seeded constellation so the page opens composed
{
  const t0 = performance.now() / 1000;
  const cx = w * 0.68;
  const cy = h * 0.4;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.4;
    const r = 70 + ((i * 37) % 70);
    addNode(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, t0 + 0.1 + i * 0.08);
  }
}

let prev = performance.now();
function frame(now) {
  const t = now / 1000;
  sx += (tx - sx) * 0.12;
  sy += (ty - sy) * 0.12;

  ctx.clearRect(0, 0, w, h);

  // warm field that trails the pointer
  if (seen) ctx.drawImage(glow, sx - 260, sy - 260, 520, 520);

  // links
  ctx.lineWidth = 1;
  for (const l of links) {
    const age = t - l.born;
    if (age < 0) continue;
    const grow = easeOutCubic(clamp01(age / GROW));
    const shimmer = 0.5 + 0.28 * Math.sin(t * 0.9 + nodes[l.a].ph * 3.1);
    const fade = Math.max(0.3, 1 - (l.len / LINK_RADIUS) * 0.45);
    const alpha = Math.max(0.22, shimmer * fade * 0.8);
    const pa = pos(l.a, t);
    const pb = pos(l.b, t);
    ctx.strokeStyle = `rgba(208,219,234,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pa.x + (pb.x - pa.x) * grow, pa.y + (pb.y - pa.y) * grow);
    ctx.stroke();
  }

  // nodes
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const age = t - n.born;
    if (age < 0) continue;
    const pop = Math.max(0.25, easeOutBack(clamp01(age / 0.32)));
    const p = pos(i, t);
    const hs = 14 * pop;
    ctx.drawImage(halo, p.x - hs / 2, p.y - hs / 2, hs, hs);
    ctx.fillStyle = '#f2a54c';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.9 * pop, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,220,0.9)';
    ctx.fillRect(p.x - 0.5, p.y - 0.5, 1, 1);
  }

  if (nodes.length !== shownNodes || links.length !== shownLinks) {
    shownNodes = nodes.length;
    shownLinks = links.length;
    readout.textContent = `NODES ${String(shownNodes).padStart(3, '0')} · LINKS ${String(shownLinks).padStart(3, '0')}`;
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
