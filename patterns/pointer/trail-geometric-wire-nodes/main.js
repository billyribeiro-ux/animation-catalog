/**
 * Wireframe node trail: the pointer pins small wireframe polygons to the drawing every time
 * it has travelled a set distance. Each node spins slowly on its own axis, and a new node
 * ties itself to the nearest earlier nodes within reach with fine hairline struts. Nodes
 * fade and shrink away after a few seconds, so the sketch follows the most recent path.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_DISTANCE = 76; // px of pointer travel between nodes
const CONNECT = 180; // px within which a new node ties back to earlier ones
const MAX_LINKS = 2; // struts a new node makes at most
const NODE_LIFE = 4.8; // seconds a node lives
const MAX_NODES = 26; // nodes kept at once; making room removes the oldest
const AMBIENT_EVERY = 2.4; // seconds between idle nodes pinning themselves
const SIDES = [3, 4, 5, 6]; // polygon shapes a node may take
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const hud = document.querySelector('[data-hud]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

const rand = (min, max) => min + Math.random() * (max - min);
const nodes = [];
const edges = [];
let last = null;
let travelled = 0;
let ambientAt = 1.6;
let lastFrameMs = performance.now();

function pad(value) {
  return String(Math.max(0, Math.round(value))).padStart(4, '0');
}

function spawn(x, y) {
  const node = {
    x,
    y,
    r: rand(14, 36),
    sides: SIDES[Math.floor(Math.random() * SIDES.length)],
    rot: rand(0, Math.PI * 2),
    spin: rand(-0.5, 0.5),
    born: performance.now() / 1000,
    life: NODE_LIFE * rand(0.85, 1.15),
  };
  nodes.push(node);

  // Tie the new node to the nearest earlier nodes still alive and within reach.
  const near = nodes
    .filter((other) => other !== node)
    .map((other) => ({ other, d: Math.hypot(other.x - x, other.y - y) }))
    .filter(({ d }) => d <= CONNECT)
    .sort((a, b) => a.d - b.d)
    .slice(0, MAX_LINKS);
  near.forEach(({ other }) => edges.push({ a: node, b: other }));

  if (nodes.length > MAX_NODES) {
    const oldest = nodes.shift();
    for (let i = edges.length - 1; i >= 0; i--) {
      if (edges[i].a === oldest || edges[i].b === oldest) edges.splice(i, 1);
    }
  }
  hud.textContent = `x ${pad(x)} · y ${pad(y)} · nodes ${String(nodes.length).padStart(3, '0')}`;
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (last) travelled += Math.hypot(x - last.x, y - last.y);
  last = { x, y };
  if (travelled >= SPAWN_DISTANCE) {
    travelled = 0;
    spawn(x, y);
  }
});

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  if (now >= ambientAt) {
    ambientAt = now + AMBIENT_EVERY;
    spawn(rand(0.2, 0.8) * width, rand(0.2, 0.8) * height);
  }

  ctx.clearRect(0, 0, width, height);
  const alive = [];
  for (const node of nodes) {
    const t = (now - node.born) / node.life;
    if (t < 1) alive.push({ node, t });
  }

  // Hairline struts first, so node outlines sit on top.
  ctx.lineWidth = 1;
  for (const edge of edges) {
    const a = alive.find(({ node }) => node === edge.a);
    const b = alive.find(({ node }) => node === edge.b);
    if (!a || !b) continue;
    const alpha = Math.min(a.t > 0.76 ? (1 - a.t) / 0.24 : 1, b.t > 0.76 ? (1 - b.t) / 0.24 : 1) * 0.4;
    if (alpha <= 0) continue;
    ctx.strokeStyle = `rgba(180, 205, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(a.node.x, a.node.y);
    ctx.lineTo(b.node.x, b.node.y);
    ctx.stroke();
  }

  for (const { node, t } of alive) {
    const grow = Math.min(1, t / 0.1);
    const fade = t > 0.76 ? (1 - t) / 0.24 : 1;
    const alpha = fade * Math.min(1, t / 0.06);
    const scale = 0.4 + 0.6 * (1 - Math.pow(1 - grow, 3)) - (1 - fade) * 0.15;
    node.rot += node.spin * dt;
    const r = node.r * scale;

    ctx.beginPath();
    for (let s = 0; s < node.sides; s++) {
      const angle = node.rot + (s / node.sides) * Math.PI * 2;
      const px = node.x + Math.cos(angle) * r;
      const py = node.y + Math.sin(angle) * r;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(140, 170, 255, ${(alpha * 0.05).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(190, 210, 255, ${(alpha * 0.75).toFixed(3)})`;
    ctx.stroke();

    ctx.fillStyle = `rgba(225, 238, 255, ${(alpha * 0.9).toFixed(3)})`;
    for (let s = 0; s < node.sides; s++) {
      const angle = node.rot + (s / node.sides) * Math.PI * 2;
      ctx.fillRect(
        node.x + Math.cos(angle) * r - 1,
        node.y + Math.sin(angle) * r - 1,
        2,
        2
      );
    }
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
