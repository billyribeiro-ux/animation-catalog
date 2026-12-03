/**
 * Circuit Signal Packets.
 * Orthogonal PCB traces form a clean lattice across the viewport while bright racing
 * signal packets travel along edges and branch cleanly at glowing junction nodes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 15; // horizontal orthogonal lattice nodes
const GRID_ROWS = 9; // vertical orthogonal lattice nodes
const PACKET_SPEED = 275; // signal velocity in CSS px/s
const MAX_PACKETS = 44; // cap on concurrent racing packets
const BRANCH_CHANCE = 0.52; // probability a packet forks at a multi-way junction
const FIXED_DT = 1 / 60;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const packetsEl = document.querySelector('[data-packets]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let nodes = [];
let edges = [];
let packets = [];
let lastWall = performance.now() / 1000;

let seed = 9021;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function makeGlow(core, mid) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, core);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

const mintGlow = makeGlow('rgba(220, 255, 240, 0.95)', 'rgba(62, 255, 178, 0.38)');
const cyanGlow = makeGlow('rgba(220, 252, 255, 0.95)', 'rgba(66, 224, 255, 0.38)');
const amberGlow = makeGlow('rgba(255, 245, 210, 0.95)', 'rgba(255, 186, 68, 0.38)');

const COLORS = [
  { stroke: '#52ffb8', rgb: [82, 255, 184], glow: mintGlow },
  { stroke: '#4ce8ff', rgb: [76, 232, 255], glow: cyanGlow },
  { stroke: '#ffbe55', rgb: [255, 190, 85], glow: amberGlow },
];

function buildCircuit() {
  seed = 9021;
  nodes = [];
  edges = [];
  packets = [];

  const padX = Math.max(40, width * 0.045);
  const padY = Math.max(54, height * 0.085);
  const stepX = (width - padX * 2) / (GRID_COLS - 1);
  const stepY = (height - padY * 2) / (GRID_ROWS - 1);

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      nodes.push({
        id: r * GRID_COLS + c,
        c,
        r,
        x: Math.round(padX + c * stepX) + 0.5,
        y: Math.round(padY + r * stepY) + 0.5,
        neighbors: [],
        glow: 0,
        glowColor: COLORS[0],
        via: (c + r) % 3 === 0,
      });
    }
  }

  const link = (a, b) => {
    const na = nodes[a];
    const nb = nodes[b];
    if (na.neighbors.includes(b)) return;
    na.neighbors.push(b);
    nb.neighbors.push(a);
    edges.push([a, b]);
  };

  // Build connected orthogonal PCB buses: spanning backbone plus structured parallel branches.
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const id = r * GRID_COLS + c;
      if (c < GRID_COLS - 1) {
        const isMainBus = r === 1 || r === 4 || r === 7;
        if (isMainBus || rand() < 0.62) link(id, id + 1);
      }
      if (r < GRID_ROWS - 1) {
        const isSpine = c === 2 || c === 7 || c === 12;
        if (isSpine || rand() < 0.56) link(id, id + GRID_COLS);
      }
    }
  }

  // Ensure no isolated nodes remain using strictly orthogonal horizontal links.
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].neighbors.length === 0) {
      const c = nodes[i].c;
      if (c < GRID_COLS - 1) link(i, i + 1);
      else link(i, i - 1);
    }
  }

  // Seed initial racing signal packets across the board.
  for (let i = 0; i < 24; i++) {
    const startIdx = Math.floor(rand() * nodes.length);
    const start = nodes[startIdx];
    if (start.neighbors.length === 0) continue;
    const nextIdx = start.neighbors[Math.floor(rand() * start.neighbors.length)];
    spawnPacket(startIdx, nextIdx, COLORS[i % 3], rand());
  }

  // Pre-warm routing so frame 0 has active branching packets and glowing junction pads.
  for (let s = 0; s < 130; s++) stepSim(FIXED_DT);
}

function spawnPacket(fromIdx, toIdx, color, progress = 0) {
  if (packets.length >= MAX_PACKETS) return;
  const from = nodes[fromIdx];
  const to = nodes[toIdx];
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  packets.push({
    fromIdx,
    toIdx,
    prevFromIdx: fromIdx,
    progress,
    len,
    speed: PACKET_SPEED * (0.85 + rand() * 0.34),
    color,
    ttl: 5 + Math.floor(rand() * 7),
  });
}

function stepSim(dt) {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].glow > 0) {
      nodes[i].glow = Math.max(0, nodes[i].glow - dt * 1.15);
    }
  }

  const additions = [];
  for (let i = packets.length - 1; i >= 0; i--) {
    const p = packets[i];
    p.progress += (p.speed * dt) / p.len;

    if (p.progress >= 1) {
      const arrived = nodes[p.toIdx];
      arrived.glow = 1;
      arrived.glowColor = p.color;

      const options = arrived.neighbors.filter((n) => n !== p.fromIdx);
      const candidates = options.length > 0 ? options : arrived.neighbors;

      if (candidates.length === 0 || p.ttl <= 0) {
        packets.splice(i, 1);
        continue;
      }

      // Primary continuation along a clean outgoing trace.
      const primary = candidates[Math.floor(rand() * candidates.length)];
      const prevFrom = p.fromIdx;
      p.prevFromIdx = prevFrom;
      p.fromIdx = p.toIdx;
      p.toIdx = primary;
      p.progress = 0;
      p.len = Math.hypot(nodes[p.toIdx].x - nodes[p.fromIdx].x, nodes[p.toIdx].y - nodes[p.fromIdx].y) || 1;
      p.ttl--;

      // Cleanly branch a second packet onto another outgoing orthogonal trace at junctions.
      if (candidates.length > 1 && rand() < BRANCH_CHANCE && packets.length + additions.length < MAX_PACKETS) {
        const altPool = candidates.filter((n) => n !== primary);
        const branchTo = altPool[Math.floor(rand() * altPool.length)];
        additions.push([p.fromIdx, branchTo, p.color]);
      }
    }
  }

  for (let i = 0; i < additions.length; i++) {
    spawnPacket(additions[i][0], additions[i][1], additions[i][2], 0);
  }

  // Keep packet density lively if branches expire.
  while (packets.length < 22) {
    const startIdx = Math.floor(rand() * nodes.length);
    const start = nodes[startIdx];
    if (start.neighbors.length === 0) break;
    const nextIdx = start.neighbors[Math.floor(rand() * start.neighbors.length)];
    spawnPacket(startIdx, nextIdx, COLORS[Math.floor(rand() * COLORS.length)], 0);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildCircuit();
}

function render() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#060d0b';
  ctx.fillRect(0, 0, width, height);

  // Subtle substrate silkscreen micro-grid.
  ctx.fillStyle = 'rgba(72, 148, 122, 0.14)';
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    ctx.fillRect(n.x - 1, n.y - 1, 2, 2);
  }

  // Orthogonal PCB copper traces (shadow channel + etched emerald conductor).
  ctx.lineCap = 'square';
  ctx.strokeStyle = 'rgba(26, 74, 60, 0.72)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  for (let i = 0; i < edges.length; i++) {
    const a = nodes[edges[i][0]];
    const b = nodes[edges[i][1]];
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(64, 152, 124, 0.34)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Junction pads and glowing illuminated nodes where signals recently branched.
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.neighbors.length < 2) continue;
    const isJunction = n.neighbors.length >= 3;

    if (n.glow > 0.04) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = n.glow * 0.85;
      const halo = 16 + n.glow * 18;
      ctx.drawImage(n.glowColor.glow, n.x - halo, n.y - halo, halo * 2, halo * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = n.glow > 0.1 ? n.glowColor.stroke : (isJunction ? '#235e4c' : '#14382d');
    ctx.beginPath();
    ctx.arc(n.x, n.y, isJunction ? 4.2 : 2.6, 0, Math.PI * 2);
    ctx.fill();

    if (isJunction) {
      ctx.fillStyle = '#060d0b';
      ctx.beginPath();
      ctx.arc(n.x, n.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Racing bright signal packets with orthogonal tails that bend cleanly around corners.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < packets.length; i++) {
    const p = packets[i];
    const from = nodes[p.fromIdx];
    const to = nodes[p.toIdx];
    const headX = from.x + (to.x - from.x) * p.progress;
    const headY = from.y + (to.y - from.y) * p.progress;

    const tailPixels = 52;
    const distFromStart = p.progress * p.len;

    ctx.globalCompositeOperation = 'lighter';
    const [r, g, b] = p.color.rgb;

    // Draw crisp orthogonal comet tail (wraps onto previous edge if just turned a corner).
    ctx.beginPath();
    if (distFromStart >= tailPixels) {
      const t0 = p.progress - tailPixels / p.len;
      ctx.moveTo(from.x + (to.x - from.x) * t0, from.y + (to.y - from.y) * t0);
      ctx.lineTo(headX, headY);
    } else {
      const prev = nodes[p.prevFromIdx];
      const prevLen = Math.hypot(from.x - prev.x, from.y - prev.y) || 1;
      const rem = Math.min(1, (tailPixels - distFromStart) / prevLen);
      ctx.moveTo(from.x - (from.x - prev.x) * rem, from.y - (from.y - prev.y) * rem);
      ctx.lineTo(from.x, from.y);
      ctx.lineTo(headX, headY);
    }

    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.34)`;
    ctx.lineWidth = 6.5;
    ctx.stroke();

    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.95)`;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Luminous packet head sprite + white-hot core.
    ctx.globalAlpha = 0.92;
    ctx.drawImage(p.color.glow, headX - 18, headY - 18, 36, 36);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(headX, headY, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  packetsEl.textContent = String(packets.length).padStart(3, '0');
}

new ResizeObserver(() => {
  layout();
  render();
}).observe(hero);

layout();
render();

function frame(now) {
  const wall = now / 1000;
  const elapsed = Math.min(0.4, Math.max(0, wall - lastWall));
  lastWall = wall;
  const steps = Math.max(1, Math.min(24, Math.ceil(elapsed / FIXED_DT)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) stepSim(subDt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
