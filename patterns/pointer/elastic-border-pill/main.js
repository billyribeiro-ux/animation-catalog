/**
 * Elastic Border Pill.
 *
 * A 36-node stadium contour around a centered pill button simulates an elastic boundary
 * using per-node damped springs. Nearby pointer positions pull the closest perimeter lobe
 * smoothly toward the cursor with a subtle secondary echo ring, snapping back cleanly on leave.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODE_COUNT = 36; // control points sampled evenly around the pill perimeter
const PILL_WIDTH = 286; // px resting pill width
const PILL_HEIGHT = 82; // px resting pill height
const PILL_CENTER_X = 340; // viewBox X center of the pill inside the 680×310 arena
const PILL_CENTER_Y = 105; // viewBox Y center (slightly above arena mid for strong pull geometry)
const PULL_RADIUS = 240; // px influence distance over which perimeter nodes stretch toward pointer
const PULL_FACTOR = 0.72; // fraction of distance toward pointer pulled by the nearest edge
const MAX_STRETCH = 92; // px maximum elastic displacement of any perimeter node
const SPRING_STIFFNESS = 195; // perimeter spring stiffness
const SPRING_DAMPING = 15; // perimeter damping for crisp elastic snap-back
// ---------------------------------------------------------------------------------------------

const arena = document.querySelector('[data-arena]');
const pill = document.querySelector('[data-pill]');
const mainPath = document.querySelector('[data-main-path]');
const echoPath = document.querySelector('[data-echo-path]');
const fillPath = document.querySelector('[data-fill-path]');
const anchorDot = document.querySelector('[data-anchor]');
const tensionEl = document.querySelector('[data-tension]');
const stateEl = document.querySelector('[data-state]');

const VB_W = 680;
const VB_H = 310;

// Sample NODE_COUNT evenly spaced points around a rounded stadium (pill) perimeter
function sampleStadiumPoints(count, cx, cy, w, h) {
  const r = h * 0.5;
  const straight = Math.max(0, w - h);
  const arcLen = Math.PI * r;
  const total = straight * 2 + arcLen * 2;
  const pts = [];

  for (let i = 0; i < count; i++) {
    let s = (i / count) * total;
    let x = 0;
    let y = 0;
    let nx = 0;
    let ny = -1;
    if (s < straight) {
      x = cx - straight * 0.5 + s;
      y = cy - r;
      nx = 0;
      ny = -1;
    } else if (s < straight + arcLen) {
      const a = -Math.PI * 0.5 + ((s - straight) / arcLen) * Math.PI;
      x = cx + straight * 0.5 + Math.cos(a) * r;
      y = cy + Math.sin(a) * r;
      nx = Math.cos(a);
      ny = Math.sin(a);
    } else if (s < straight * 2 + arcLen) {
      x = cx + straight * 0.5 - (s - straight - arcLen);
      y = cy + r;
      nx = 0;
      ny = 1;
    } else {
      const a = Math.PI * 0.5 + ((s - straight * 2 - arcLen) / arcLen) * Math.PI;
      x = cx - straight * 0.5 + Math.cos(a) * r;
      y = cy + Math.sin(a) * r;
      nx = Math.cos(a);
      ny = Math.sin(a);
    }
    pts.push({ bx: x, by: y, nx, ny, x, y, vx: 0, vy: 0 });
  }
  return pts;
}

const nodes = sampleStadiumPoints(NODE_COUNT, PILL_CENTER_X, PILL_CENTER_Y, PILL_WIDTH, PILL_HEIGHT);
const bodyShift = { x: 0, y: 0, vx: 0, vy: 0 };
const pointer = { x: PILL_CENTER_X, y: PILL_CENTER_Y, active: false };

function toViewBox(event) {
  const rect = arena.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VB_W,
    y: ((event.clientY - rect.top) / rect.height) * VB_H,
  };
}

arena.addEventListener('pointerenter', (event) => {
  const pt = toViewBox(event);
  pointer.active = true;
  pointer.x = pt.x;
  pointer.y = pt.y;
});

arena.addEventListener('pointermove', (event) => {
  const pt = toViewBox(event);
  pointer.active = true;
  pointer.x = pt.x;
  pointer.y = pt.y;
});

arena.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function buildClosedPath(points, offsetScale = 1) {
  const n = points.length;
  const scaled = points.map((p) => ({
    x: p.bx + (p.x - p.bx) * offsetScale,
    y: p.by + (p.y - p.by) * offsetScale,
  }));

  let d = '';
  for (let i = 0; i < n; i++) {
    const p0 = scaled[(i - 1 + n) % n];
    const p1 = scaled[i];
    const p2 = scaled[(i + 1) % n];
    const p3 = scaled[(i + 2) % n];
    if (i === 0) d += `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d + ' Z';
}

function stepSpring(val, vel, dest, dt) {
  const force = (dest - val) * SPRING_STIFFNESS - vel * SPRING_DAMPING;
  const nv = vel + force * dt;
  return [val + nv * dt, nv];
}

let lastTime = performance.now();

function frame(now) {
  const rawDt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const steps = Math.max(1, Math.ceil(rawDt / 0.016));
  const dt = rawDt / steps;

  let peakStretch = 0;

  for (let s = 0; s < steps; s++) {
    for (const node of nodes) {
      let tx = node.bx;
      let ty = node.by;

      if (pointer.active) {
        const dx = pointer.x - node.bx;
        const dy = pointer.y - node.by;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001 && dist < PULL_RADIUS) {
          const ux = dx / dist;
          const uy = dy / dist;
          const outward = Math.max(0, ux * node.nx + uy * node.ny);
          if (outward > 0.01) {
            const norm = dist / PULL_RADIUS;
            const weight = Math.exp(-(norm * norm) * 2.2) * Math.pow(outward, 0.75);
            const pullDist = Math.min(MAX_STRETCH, dist * PULL_FACTOR) * weight;
            tx += ux * pullDist;
            ty += uy * pullDist;
          }
        }
      }

      [node.x, node.vx] = stepSpring(node.x, node.vx, tx, dt);
      [node.y, node.vy] = stepSpring(node.y, node.vy, ty, dt);
    }

    let btx = 0;
    let bty = 0;
    if (pointer.active) {
      btx = Math.max(-22, Math.min(22, (pointer.x - PILL_CENTER_X) * 0.14));
      bty = Math.max(-16, Math.min(16, (pointer.y - PILL_CENTER_Y) * 0.14));
    }
    [bodyShift.x, bodyShift.vx] = stepSpring(bodyShift.x, bodyShift.vx, btx, dt);
    [bodyShift.y, bodyShift.vy] = stepSpring(bodyShift.y, bodyShift.vy, bty, dt);
  }

  for (const node of nodes) {
    const stretch = Math.hypot(node.x - node.bx, node.y - node.by);
    if (stretch > peakStretch) peakStretch = stretch;
  }

  mainPath.setAttribute('d', buildClosedPath(nodes, 1));
  echoPath.setAttribute('d', buildClosedPath(nodes, 1.24));
  fillPath.setAttribute('d', buildClosedPath(nodes, 1.15));

  const activeFactor = Math.min(1, peakStretch / 42);
  mainPath.setAttribute('stroke', activeFactor > 0.25 ? '#dc4622' : '#141416');
  mainPath.setAttribute('stroke-width', (2.2 + activeFactor * 1.1).toFixed(2));
  echoPath.setAttribute('opacity', (0.18 + activeFactor * 0.75).toFixed(3));
  fillPath.setAttribute('opacity', (0.15 + activeFactor * 0.85).toFixed(3));

  if (pointer.active) {
    anchorDot.setAttribute('cx', pointer.x.toFixed(1));
    anchorDot.setAttribute('cy', pointer.y.toFixed(1));
    anchorDot.setAttribute('opacity', '0.75');
  } else {
    anchorDot.setAttribute('opacity', '0');
  }

  pill.style.transform = `translate(-50%, -50%) translate3d(${bodyShift.x.toFixed(2)}px, ${bodyShift.y.toFixed(2)}px, 0)`;

  tensionEl.textContent = `${String(Math.round(peakStretch)).padStart(2, '0')} px`;
  stateEl.textContent = peakStretch > 45 ? 'Peak Elastic Pull' : peakStretch > 10 ? 'Stretching' : 'At Rest';

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
