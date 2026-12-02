/**
 * A Sankey diagram with flowing links.
 *
 * Twelve energy nodes are laid out across three balanced columns with exact flow
 * conservation. Luminous dashed current waves and glowing energy droplets travel along each
 * cubic Bezier ribbon on a 2D canvas synchronized to wall-clock time via GSAP's ticker.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLOW_SPEED = 115; // pixels per second that luminous current waves travel along links
const PACKET_SPEED = 0.28; // fraction of link length covered per second by glowing droplets
const BAND_LENGTH = 54; // pixel length of each luminous energy wave pulse
const BAND_GAP = 72; // pixel spacing between successive wave pulses
const NODE_WIDTH = 14; // pixel width of the vertical Sankey node bars
const NODE_GAP = 16; // vertical pixel gap between nodes in a column
// ---------------------------------------------------------------------------------------------

const NODES = [
  { id: 'wind', col: 0, label: 'Offshore Wind', value: 92, color: '#38bdf8' },
  { id: 'hydro', col: 0, label: 'Hydroelectric', value: 74, color: '#34d399' },
  { id: 'solar', col: 0, label: 'Solar PV', value: 48, color: '#fbbf24' },
  { id: 'geo', col: 0, label: 'Geothermal', value: 26, color: '#fb7185' },

  { id: 'hvdc', col: 1, label: 'HVDC Trunk', value: 128, color: '#60a5fa' },
  { id: 'storage', col: 1, label: 'Grid Storage', value: 64, color: '#34d399' },
  { id: 'thermal', col: 1, label: 'District Thermal', value: 48, color: '#fb923c' },

  { id: 'industry', col: 2, label: 'Green Industry', value: 78, color: '#60a5fa' },
  { id: 'dc', col: 2, label: 'Data Centers', value: 56, color: '#a78bfa' },
  { id: 'res', col: 2, label: 'Residential', value: 52, color: '#fb923c' },
  { id: 'transit', col: 2, label: 'Rail & EV', value: 34, color: '#4ade80' },
  { id: 'export', col: 2, label: 'Nordic Export', value: 20, color: '#cbd5e1' },
];

const LINKS = [
  { from: 'wind', to: 'hvdc', value: 68 },
  { from: 'wind', to: 'storage', value: 24 },
  { from: 'hydro', to: 'hvdc', value: 46 },
  { from: 'hydro', to: 'storage', value: 28 },
  { from: 'solar', to: 'hvdc', value: 14 },
  { from: 'solar', to: 'storage', value: 12 },
  { from: 'solar', to: 'thermal', value: 22 },
  { from: 'geo', to: 'thermal', value: 26 },

  { from: 'hvdc', to: 'industry', value: 58 },
  { from: 'hvdc', to: 'dc', value: 36 },
  { from: 'hvdc', to: 'transit', value: 20 },
  { from: 'hvdc', to: 'export', value: 14 },
  { from: 'storage', to: 'industry', value: 20 },
  { from: 'storage', to: 'dc', value: 20 },
  { from: 'storage', to: 'res', value: 4 },
  { from: 'storage', to: 'transit', value: 14 },
  { from: 'storage', to: 'export', value: 6 },
  { from: 'thermal', to: 'res', value: 48 },
];

const nodeById = new Map(NODES.map((n) => [n.id, n]));
const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const labelsEl = document.querySelector('[data-labels]');
const focusEl = document.querySelector('[data-focus]');
const loadEl = document.querySelector('[data-load]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let hoveredId = null;
let linkGeom = [];

// Build clickable/hoverable HTML labels so typography stays razor sharp.
const labelNodes = new Map();
NODES.forEach((n) => {
  const tag = document.createElement('div');
  const align = n.col === 0 ? 'align-left' : n.col === 1 ? 'align-center' : 'align-right';
  tag.className = `node-tag ${align}`;
  tag.innerHTML = `<span class="node-name">${n.label}</span><span class="node-vol">${n.value} TWh</span>`;
  tag.addEventListener('pointerenter', () => setHover(n.id));
  tag.addEventListener('pointerleave', () => setHover(null));
  labelsEl.appendChild(tag);
  labelNodes.set(n.id, tag);
});

function isConnected(link, id) {
  if (!id) return true;
  if (link.from === id || link.to === id) return true;
  // Also highlight 2-hop upstream/downstream paths through column 1.
  const target = nodeById.get(id);
  if (target.col === 0) {
    return LINKS.some((l1) => l1.from === id && l1.to === link.from);
  }
  if (target.col === 2) {
    return LINKS.some((l2) => l2.to === id && l2.from === link.to);
  }
  return false;
}

function setHover(id) {
  hoveredId = id;
  if (!id) {
    focusEl.textContent = 'Hover any node to isolate its upstream and downstream energy paths';
    labelNodes.forEach((el) => el.classList.remove('is-dim'));
    return;
  }
  const node = nodeById.get(id);
  const touched = new Set([id]);
  LINKS.forEach((l) => {
    if (isConnected(l, id)) {
      touched.add(l.from);
      touched.add(l.to);
    }
  });
  labelNodes.forEach((el, nid) => el.classList.toggle('is-dim', !touched.has(nid)));
  focusEl.innerHTML = `Isolated path: <strong>${node.label} (${node.value} TWh · ${((node.value / 240) * 100).toFixed(1)}%)</strong>`;
}

// Deterministic droplet seeds per link so each ribbon has evenly paced packets.
const linkPackets = LINKS.map((l, idx) => {
  const count = Math.max(2, Math.round(l.value / 15));
  return Array.from({ length: count }, (_, i) => ({
    offset: (i / count + idx * 0.13) % 1,
    lane: count === 1 ? 0 : (i % 3 - 1) * 0.24,
    speedMul: 0.88 + ((idx * 17 + i * 31) % 25) * 0.01,
  }));
});

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const leftPad = 148;
  const rightPad = 148;
  const topPad = 12;
  const bottomPad = 12;
  const usableH = height - topPad - bottomPad;
  const colX = [leftPad, width / 2 - NODE_WIDTH / 2, width - rightPad - NODE_WIDTH];

  for (let col = 0; col < 3; col++) {
    const group = NODES.filter((n) => n.col === col);
    const totalVal = group.reduce((s, n) => s + n.value, 0);
    const totalGap = NODE_GAP * (group.length - 1);
    const scale = (usableH - totalGap) / totalVal;
    let y = topPad;
    group.forEach((n) => {
      n.x = colX[col];
      n.y = y;
      n.h = n.value * scale;
      n.outY = y;
      n.inY = y;
      y += n.h + NODE_GAP;

      const tag = labelNodes.get(n.id);
      tag.style.top = `${(n.y + n.h / 2).toFixed(1)}px`;
      if (col === 0) {
        tag.style.left = '0px';
        tag.style.right = 'auto';
      } else if (col === 1) {
        tag.style.left = `${(n.x + NODE_WIDTH / 2).toFixed(1)}px`;
        tag.style.right = 'auto';
      } else {
        tag.style.left = 'auto';
        tag.style.right = '0px';
      }
    });
  }

  linkGeom = LINKS.map((l, idx) => {
    const src = nodeById.get(l.from);
    const dst = nodeById.get(l.to);
    const thickness = (l.value / src.value) * src.h;
    const dstThick = (l.value / dst.value) * dst.h;
    const sy0 = src.outY;
    const sy1 = sy0 + thickness;
    src.outY = sy1;
    const dy0 = dst.inY;
    const dy1 = dy0 + dstThick;
    dst.inY = dy1;

    const x0 = src.x + NODE_WIDTH;
    const x1 = dst.x;
    const cx = (x0 + x1) * 0.5;
    const cy0 = (sy0 + sy1) * 0.5;
    const cy1 = (dy0 + dy1) * 0.5;

    const grad = ctx.createLinearGradient(x0, cy0, x1, cy1);
    grad.addColorStop(0, src.color);
    grad.addColorStop(1, dst.color);

    return {
      link: l,
      src,
      dst,
      x0,
      x1,
      cx,
      sy0,
      sy1,
      dy0,
      dy1,
      cy0,
      cy1,
      thick: (thickness + dstThick) * 0.5,
      grad,
      phase: idx * 29,
      packets: linkPackets[idx],
    };
  });
}

function cubicAt(x0, y0, cx, y1, x1, t) {
  const inv = 1 - t;
  const inv2 = inv * inv;
  const t2 = t * t;
  const x = inv2 * inv * x0 + 3 * inv2 * t * cx + 3 * inv * t2 * cx + t2 * t * x1;
  const y = inv2 * inv * y0 + 3 * inv2 * t * y0 + 3 * inv * t2 * y1 + t2 * t * y1;
  return { x, y };
}

function draw() {
  const now = performance.now() / 1000;
  ctx.clearRect(0, 0, width, height);

  // Subtle live MW jitter so the header telemetry feels alive.
  const mw = Math.round(14280 + Math.sin(now * 1.4) * 95 + Math.cos(now * 0.7) * 45);
  loadEl.textContent = `${mw.toLocaleString('en-US')} MW`;

  // 1. Base ribbons and animated luminous energy wave bands.
  for (let i = 0; i < linkGeom.length; i++) {
    const g = linkGeom[i];
    const active = isConnected(g.link, hoveredId);
    const baseAlpha = hoveredId ? (active ? 0.36 : 0.06) : 0.23;

    // Filled ribbon band.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(g.x0, g.sy0);
    ctx.bezierCurveTo(g.cx, g.sy0, g.cx, g.dy0, g.x1, g.dy0);
    ctx.lineTo(g.x1, g.dy1);
    ctx.bezierCurveTo(g.cx, g.dy1, g.cx, g.sy1, g.x0, g.sy1);
    ctx.closePath();
    ctx.globalAlpha = baseAlpha;
    ctx.fillStyle = g.grad;
    ctx.fill();

    // Flowing luminous current waves clipped inside each ribbon.
    if (active) {
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(g.x0, g.cy0);
      ctx.bezierCurveTo(g.cx, g.cy0, g.cx, g.cy1, g.x1, g.cy1);
      ctx.strokeStyle = g.grad;
      ctx.lineWidth = Math.max(4, g.thick * 0.82);
      ctx.lineCap = 'round';
      ctx.setLineDash([BAND_LENGTH, BAND_GAP]);
      ctx.lineDashOffset = -(now * FLOW_SPEED + g.phase);
      ctx.globalAlpha = hoveredId ? 0.56 : 0.42;
      ctx.stroke();

      // Bright core filament riding on top of each wave crest.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, g.thick * 0.2);
      ctx.setLineDash([BAND_LENGTH * 0.52, BAND_GAP + BAND_LENGTH * 0.48]);
      ctx.lineDashOffset = -(now * FLOW_SPEED + g.phase + 8);
      ctx.globalAlpha = hoveredId ? 0.52 : 0.36;
      ctx.stroke();

      // Luminous energy droplets flowing smoothly along the cubic Bezier path.
      ctx.setLineDash([]);
      for (let p = 0; p < g.packets.length; p++) {
        const pkt = g.packets[p];
        const u = (now * PACKET_SPEED * pkt.speedMul + pkt.offset) % 1;
        const pt = cubicAt(g.x0, g.cy0, g.cx, g.cy1, g.x1, u);
        const yOff = pkt.lane * g.thick;
        const radius = Math.max(2.6, Math.min(5.2, g.thick * 0.14));

        ctx.globalAlpha = 0.28;
        ctx.fillStyle = g.src.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y + yOff, radius * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.92;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y + yOff, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 2. Vertical node bars with subtle luminous edge highlight.
  ctx.globalAlpha = 1;
  for (let i = 0; i < NODES.length; i++) {
    const n = NODES[i];
    const dim = hoveredId && hoveredId !== n.id && !LINKS.some((l) => isConnected(l, hoveredId) && (l.from === n.id || l.to === n.id));
    ctx.save();
    ctx.globalAlpha = dim ? 0.28 : 1;
    ctx.fillStyle = n.color;
    ctx.beginPath();
    ctx.roundRect(n.x, n.y, NODE_WIDTH, n.h, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fillRect(n.x + 2, n.y + 3, 2, Math.max(0, n.h - 6));
    ctx.restore();
  }
}

new ResizeObserver(() => {
  layout();
  draw();
}).observe(stage);

layout();
draw();
gsap.ticker.add(draw);
