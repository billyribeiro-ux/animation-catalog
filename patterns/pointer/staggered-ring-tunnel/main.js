/**
 * Staggered ring tunnel.
 *
 * Ten concentric SVG wire rings shift in progressively deeper parallax toward the pointer with
 * per-ring follow lag, while eight perspective rib lines connect matching angles across every
 * plane to emphasize the 3D optical tunnel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RING_COUNT = 10; // number of nested concentric wire rings
const MAX_SHIFT_X = 250; // horizontal travel of the deepest ring in px
const MAX_SHIFT_Y = 175; // vertical travel of the deepest ring in px
const BASE_FOLLOW = 9.5; // responsiveness of the shallowest ring
const LAG_DECAY = 0.085; // how much slower each deeper ring trails
const RIB_COUNT = 8; // radial perspective guide ribs linking the 10 rings
const REST_OFFSET = [0.66, -0.5]; // poised resting focal vector before pointer hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const svg = document.querySelector('[data-svg]');
const ribsGroup = document.querySelector('[data-ribs]');
const ringsGroup = document.querySelector('[data-rings]');
const vecEl = document.querySelector('[data-vec]');

const SVG_NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

let width = 1280;
let height = 720;

const rings = [];
const ribs = [];

for (let r = 0; r < RIB_COUNT; r++) {
  const angle = (r / RIB_COUNT) * Math.PI * 2 + Math.PI / 8;
  const line = svgEl('polyline', {
    fill: 'none',
    stroke: r % 2 === 0 ? 'rgba(21, 22, 26, 0.14)' : 'rgba(204, 68, 37, 0.16)',
    'stroke-width': 1,
    'stroke-dasharray': r % 2 === 0 ? 'none' : '3 5',
  });
  ribsGroup.appendChild(line);
  ribs.push({ line, cos: Math.cos(angle), sin: Math.sin(angle) });
}

for (let i = 0; i < RING_COUNT; i++) {
  const t = i / (RING_COUNT - 1); // 0 = outermost front plane, 1 = deepest focal plane
  const isCore = i === RING_COUNT - 1;
  const isAccent = i === RING_COUNT - 2 || isCore;

  const group = svgEl('g');
  const circle = svgEl('circle', {
    fill: isCore ? 'rgba(204, 68, 37, 0.09)' : 'rgba(21, 22, 26, 0.018)',
    stroke: isCore ? '#cc4425' : isAccent ? 'rgba(204, 68, 37, 0.58)' : `rgba(21, 22, 26, ${(0.24 + t * 0.56).toFixed(2)})`,
    'stroke-width': isCore ? 2.4 : i % 3 === 0 ? 1.8 : 1.15,
    'stroke-dasharray': i === 2 || i === 6 ? '7 6' : 'none',
  });
  group.appendChild(circle);

  // Subtle architectural tick marks on alternating rings
  const ticks = [];
  if (i === 0 || i === 4 || isCore) {
    const count = isCore ? 4 : 12;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const tick = svgEl('line', {
        stroke: isCore ? '#cc4425' : 'rgba(21, 22, 26, 0.45)',
        'stroke-width': isCore ? 1.6 : 1,
      });
      group.appendChild(tick);
      ticks.push({ tick, cos: Math.cos(a), sin: Math.sin(a), len: isCore ? 14 : 9 });
    }
  }

  let crosshair = null;
  if (isCore) {
    crosshair = [
      svgEl('line', { stroke: '#cc4425', 'stroke-width': 1.2 }),
      svgEl('line', { stroke: '#cc4425', 'stroke-width': 1.2 }),
    ];
    crosshair.forEach((l) => group.appendChild(l));
  }

  ringsGroup.appendChild(group);
  rings.push({
    index: i,
    depth: t,
    group,
    circle,
    ticks,
    crosshair,
    radius: 100,
    x: 0,
    y: 0,
    offsetX: REST_OFFSET[0] * Math.pow(t, 1.35) * MAX_SHIFT_X,
    offsetY: REST_OFFSET[1] * Math.pow(t, 1.35) * MAX_SHIFT_Y,
  });
}

const target = { nx: REST_OFFSET[0], ny: REST_OFFSET[1] };

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const outerR = Math.min(width, height) * 0.44;
  const innerR = Math.min(width, height) * 0.048;

  for (const ring of rings) {
    // Exponential perspective taper makes the 10 planes read like a true 3D cylinder.
    const radius = outerR * Math.pow(innerR / outerR, ring.depth);
    ring.radius = radius;
    ring.circle.setAttribute('r', radius.toFixed(2));
    for (const tk of ring.ticks) {
      const r1 = radius - tk.len;
      const r2 = radius + tk.len * 0.45;
      tk.tick.setAttribute('x1', (tk.cos * r1).toFixed(2));
      tk.tick.setAttribute('y1', (tk.sin * r1).toFixed(2));
      tk.tick.setAttribute('x2', (tk.cos * r2).toFixed(2));
      tk.tick.setAttribute('y2', (tk.sin * r2).toFixed(2));
    }
    if (ring.crosshair) {
      const s = radius * 0.55;
      ring.crosshair[0].setAttribute('x1', (-s).toFixed(2));
      ring.crosshair[0].setAttribute('y1', '0');
      ring.crosshair[0].setAttribute('x2', s.toFixed(2));
      ring.crosshair[0].setAttribute('y2', '0');
      ring.crosshair[1].setAttribute('x1', '0');
      ring.crosshair[1].setAttribute('y1', (-s).toFixed(2));
      ring.crosshair[1].setAttribute('x2', '0');
      ring.crosshair[1].setAttribute('y2', s.toFixed(2));
    }
  }
  renderTunnel();
}

function renderTunnel() {
  const cx = width * 0.5;
  const cy = height * 0.5;
  for (const ring of rings) {
    ring.x = cx + ring.offsetX;
    ring.y = cy + ring.offsetY;
    gsap.set(ring.group, { x: ring.x, y: ring.y });
  }
  for (const rib of ribs) {
    let pts = '';
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const px = r.x + rib.cos * r.radius;
      const py = r.y + rib.sin * r.radius;
      pts += `${px.toFixed(1)},${py.toFixed(1)} `;
    }
    rib.line.setAttribute('points', pts.trim());
  }
  const deepest = rings[rings.length - 1];
  const vx = deepest.offsetX / MAX_SHIFT_X;
  const vy = deepest.offsetY / MAX_SHIFT_Y;
  const fmt = (n) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;
  vecEl.textContent = `${fmt(vx)} , ${fmt(vy)}`;
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  target.nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
  target.ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
});

stage.addEventListener('pointerleave', () => {
  target.nx = REST_OFFSET[0];
  target.ny = REST_OFFSET[1];
});

new ResizeObserver(layout).observe(stage);
layout();

gsap.ticker.add((_time, deltaMs) => {
  const dt = Math.min(0.2, deltaMs / 1000);
  const scale = Math.min(1, Math.min(width / 1280, height / 720));

  for (const ring of rings) {
    const parallax = Math.pow(ring.depth, 1.35);
    const goalX = target.nx * MAX_SHIFT_X * parallax * scale;
    const goalY = target.ny * MAX_SHIFT_Y * parallax * scale;
    const rate = Math.max(2.6, BASE_FOLLOW * (1 - ring.index * LAG_DECAY));
    const k = 1 - Math.exp(-rate * dt);
    ring.offsetX += (goalX - ring.offsetX) * k;
    ring.offsetY += (goalY - ring.offsetY) * k;
  }

  renderTunnel();
});
