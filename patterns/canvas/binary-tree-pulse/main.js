/**
 * Balanced glowing binary tree sending luminous data packets from root to leaves.
 *
 * A 5-level balanced binary tree (31 nodes, 30 cubic Bezier branches) is evaluated as a pure
 * function of wall-clock time. Staggered packet streams traverse root-to-leaf paths, brightening
 * traversed edges and pulsing node rings on arrival.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LEVELS = 5; // tree depth (5 levels = 31 nodes, 16 leaves)
const STREAM_COUNT = 22; // concurrent staggered packet paths cascading from root
const HOP_DURATION = 0.56; // seconds per edge hop from parent to child
const CYCLE_GAP = 0.45; // pause before a packet stream respawns at the root
const NODE_RADIUS = 5.5; // base circle radius of each tree node
const PALETTE = {
  bg: '#080a14',
  edgeBase: 'rgba(129, 140, 248, 0.22)',
  edgeLitCyan: 'rgba(56, 189, 248, 0.9)',
  edgeLitViolet: 'rgba(192, 132, 252, 0.9)',
  nodeFill: '#11162a',
  nodeRing: 'rgba(165, 180, 252, 0.6)',
  nodeHot: '#e0f2fe',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const activeOut = document.querySelector('[data-active]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Build balanced binary tree topology (heap indexing: 1..2^LEVELS - 1).
const nodeCount = (1 << LEVELS) - 1;
const nodes = [];
const edges = [];

for (let i = 1; i <= nodeCount; i++) {
  const depth = Math.floor(Math.log2(i));
  const indexInLevel = i - (1 << depth);
  const levelCount = 1 << depth;
  const nx = (indexInLevel + 0.5) / levelCount;
  const ny = depth / (LEVELS - 1);
  nodes.push({ id: i, depth, nx, ny, x: 0, y: 0, energy: 0, hue: 0 });
  if (i > 1) {
    const parent = i >> 1;
    edges.push({ from: parent - 1, to: i - 1, energy: 0, hue: 0 });
  }
}

// Pre-bake cyan and violet packet glow sprites once.
function makeGlow(inner, mid, outer) {
  const c = document.createElement('canvas');
  c.width = 40;
  c.height = 40;
  const gctx = c.getContext('2d');
  const g = gctx.createRadialGradient(20, 20, 1, 20, 20, 20);
  g.addColorStop(0, inner);
  g.addColorStop(0.32, mid);
  g.addColorStop(1, outer);
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 40, 40);
  return c;
}

const CYAN_GLOW = makeGlow('rgba(235, 252, 255, 1)', 'rgba(56, 189, 248, 0.78)', 'rgba(56, 189, 248, 0)');
const VIOLET_GLOW = makeGlow('rgba(250, 240, 255, 1)', 'rgba(192, 132, 252, 0.78)', 'rgba(167, 139, 250, 0)');

// Create deterministic staggered root-to-leaf routing schedules.
const HOPS = LEVELS - 1;
const TRAVEL_TIME = HOPS * HOP_DURATION;
const STREAM_PERIOD = TRAVEL_TIME + CYCLE_GAP;
const streams = Array.from({ length: STREAM_COUNT }, (_, s) => {
  const offset = (s / STREAM_COUNT) * STREAM_PERIOD;
  const hue = s % 2; // 0 = cyan, 1 = violet
  return { offset, hue, seed: s * 11 + 3 };
});

function leafBit(seed, cycle, hop) {
  // Deterministic pseudo-random left/right branch decision from high hash bits.
  const x = (seed * 73856093) ^ (cycle * 19349663) ^ (hop * 83492791);
  const h = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0;
  return (h >>> 16) & 1;
}

function cubicBezier(p0x, p0y, c1x, c1y, c2x, c2y, p1x, p1y, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return [
    mt2 * mt * p0x + 3 * mt2 * t * c1x + 3 * mt * t2 * c2x + t2 * t * p1x,
    mt2 * mt * p0y + 3 * mt2 * t * c1y + 3 * mt * t2 * c2y + t2 * t * p1y,
  ];
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const padX = width * 0.07;
  const topY = height * 0.30;
  const botY = height * 0.89;
  const spanX = width - padX * 2;
  const spanY = botY - topY;

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    n.x = padX + n.nx * spanX;
    n.y = topY + n.ny * spanY;
  }
}

function render(now) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle circuit dot grid in the background.
  ctx.fillStyle = 'rgba(129, 140, 248, 0.1)';
  const step = 44;
  for (let y = step * 0.5; y < height; y += step) {
    for (let x = step * 0.5; x < width; x += step) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  for (let i = 0; i < nodes.length; i++) nodes[i].energy = 0;
  for (let i = 0; i < edges.length; i++) edges[i].energy = 0;

  // Evaluate all cascading packet positions along their root-to-leaf paths.
  const activePackets = [];
  for (let s = 0; s < streams.length; s++) {
    const st = streams[s];
    const total = now + st.offset + 2.1;
    const cycle = Math.floor(total / STREAM_PERIOD);
    const localT = total - cycle * STREAM_PERIOD;
    if (localT >= TRAVEL_TIME) {
      // Brief leaf-arrival glow right after completing traversal.
      const after = localT - TRAVEL_TIME;
      if (after < 0.35) {
        let idx = 1;
        for (let h = 0; h < HOPS; h++) idx = idx * 2 + leafBit(st.seed, cycle, h);
        const leaf = nodes[idx - 1];
        const e = 1 - after / 0.35;
        if (e > leaf.energy) {
          leaf.energy = e;
          leaf.hue = st.hue;
        }
      }
      continue;
    }

    const hop = Math.floor(localT / HOP_DURATION);
    const u = (localT - hop * HOP_DURATION) / HOP_DURATION;
    const easeU = u * u * (3 - 2 * u);

    let curr = 1;
    for (let h = 0; h < hop; h++) {
      curr = curr * 2 + leafBit(st.seed, cycle, h);
    }
    const next = curr * 2 + leafBit(st.seed, cycle, hop);
    const fromNode = nodes[curr - 1];
    const toNode = nodes[next - 1];
    const edgeIndex = next - 2;

    if (edges[edgeIndex]) {
      edges[edgeIndex].energy = Math.max(edges[edgeIndex].energy, 1 - Math.abs(u - 0.5) * 1.1);
      edges[edgeIndex].hue = st.hue;
    }
    const arrivalPulse = Math.max(0, 1 - u * 2.2);
    if (arrivalPulse > fromNode.energy) {
      fromNode.energy = arrivalPulse;
      fromNode.hue = st.hue;
    }
    const approachPulse = Math.max(0, (u - 0.65) / 0.35);
    if (approachPulse > toNode.energy) {
      toNode.energy = approachPulse;
      toNode.hue = st.hue;
    }

    const midY = (fromNode.y + toNode.y) * 0.5;
    const [px, py] = cubicBezier(
      fromNode.x, fromNode.y,
      fromNode.x, midY,
      toNode.x, midY,
      toNode.x, toNode.y,
      easeU
    );
    const [tx, ty] = cubicBezier(
      fromNode.x, fromNode.y,
      fromNode.x, midY,
      toNode.x, midY,
      toNode.x, toNode.y,
      Math.max(0, easeU - 0.16)
    );
    activePackets.push({ px, py, tx, ty, hue: st.hue });
  }

  activeOut.textContent = String(activePackets.length).padStart(2, '0');

  // Draw curved tree edges (base structure + energized glow overlay).
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const a = nodes[e.from];
    const b = nodes[e.to];
    const midY = (a.y + b.y) * 0.5;

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.bezierCurveTo(a.x, midY, b.x, midY, b.x, b.y);
    ctx.strokeStyle = PALETTE.edgeBase;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (e.energy > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = e.energy * 0.72;
      ctx.strokeStyle = e.hue === 0 ? PALETTE.edgeLitCyan : PALETTE.edgeLitViolet;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw tree nodes and expanding pulse ripples.
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const r = i === 0 ? NODE_RADIUS * 1.45 : NODE_RADIUS;

    if (n.energy > 0.05) {
      const glow = n.hue === 0 ? CYAN_GLOW : VIOLET_GLOW;
      const gsz = 18 + n.energy * 16;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = n.energy * 0.9;
      ctx.drawImage(glow, n.x - gsz, n.y - gsz, gsz * 2, gsz * 2);
      ctx.strokeStyle = n.hue === 0 ? '#38bdf8' : '#c084fc';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(n.x, n.y, r + (1 - n.energy) * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = n.energy > 0.45 ? PALETTE.nodeHot : PALETTE.nodeFill;
    ctx.strokeStyle = n.energy > 0.2 ? (n.hue === 0 ? '#7dd3fc' : '#d8b4fe') : PALETTE.nodeRing;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Draw cascading luminous data packets with motion streaks.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < activePackets.length; i++) {
    const p = activePackets[i];
    ctx.strokeStyle = p.hue === 0 ? '#7dd3fc' : '#d8b4fe';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(p.tx, p.ty);
    ctx.lineTo(p.px, p.py);
    ctx.stroke();

    const sprite = p.hue === 0 ? CYAN_GLOW : VIOLET_GLOW;
    ctx.drawImage(sprite, p.px - 18, p.py - 18, 36, 36);
  }
  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
