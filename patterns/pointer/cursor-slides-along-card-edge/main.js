/**
 * Cursor Slides Along Card Edge.
 *
 * A custom vermilion cursor locks onto the rounded-rectangle perimeter of the charcoal card
 * and glides along the border toward the pointer via shortest-arc interpolation, easing
 * smoothly around each corner while its pill label names the current side.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE_SPEED = 11.5; // exponential follow rate along the card perimeter (1/s)
const CORNER_RADIUS = 26; // matches the card border-radius in pixels
const TRAIL_LENGTH = 150; // length of the vermilion glide arc trailing behind the cursor (px)
const REST_ARC_FRACTION = 0.16; // initial seated position on the top edge (0..1 around perimeter)
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const cursorEl = document.querySelector('[data-cursor]');
const labelEl = document.querySelector('[data-label]');
const trailPath = document.querySelector('[data-trail]');
const sideReadout = document.querySelector('[data-side-readout]');
const arcReadout = document.querySelector('[data-arc-readout]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const PAD = 24; // matches .rail-svg inset (-24px)

let rect = card.getBoundingClientRect();
let geom = buildGeometry(rect);
let currentS = geom.total * REST_ARC_FRACTION;
let targetS = currentS;
let prevS = currentS;

function buildGeometry(r) {
  const w = r.width;
  const h = r.height;
  const rad = Math.min(CORNER_RADIUS, w * 0.5, h * 0.5);
  const topLen = w - 2 * rad;
  const rightLen = h - 2 * rad;
  const bottomLen = w - 2 * rad;
  const leftLen = h - 2 * rad;
  const arcLen = Math.PI * 0.5 * rad;

  // Perimeter starts at top-left straight start (rad, 0) and runs clockwise:
  // 0: top straight, 1: TR arc, 2: right straight, 3: BR arc,
  // 4: bottom straight, 5: BL arc, 6: left straight, 7: TL arc
  const segs = [
    topLen,
    arcLen,
    rightLen,
    arcLen,
    bottomLen,
    arcLen,
    leftLen,
    arcLen,
  ];
  const cum = [0];
  for (let i = 0; i < segs.length; i++) {
    cum.push(cum[i] + segs[i]);
  }
  return { w, h, rad, segs, cum, total: cum[cum.length - 1] };
}

function wrapS(s, total) {
  const m = s % total;
  return m < 0 ? m + total : m;
}

function pointAtS(s, g) {
  const d = wrapS(s, g.total);
  const { w, h, rad, cum } = g;

  if (d <= cum[1]) {
    const u = d - cum[0];
    return { x: rad + u, y: 0, side: 'top' };
  }
  if (d <= cum[2]) {
    const t = (d - cum[1]) / (cum[2] - cum[1]);
    const a = -Math.PI * 0.5 + t * Math.PI * 0.5;
    return {
      x: w - rad + Math.cos(a) * rad,
      y: rad + Math.sin(a) * rad,
      side: t < 0.5 ? 'top' : 'right',
    };
  }
  if (d <= cum[3]) {
    const u = d - cum[2];
    return { x: w, y: rad + u, side: 'right' };
  }
  if (d <= cum[4]) {
    const t = (d - cum[3]) / (cum[4] - cum[3]);
    const a = t * Math.PI * 0.5;
    return {
      x: w - rad + Math.cos(a) * rad,
      y: h - rad + Math.sin(a) * rad,
      side: t < 0.5 ? 'right' : 'bottom',
    };
  }
  if (d <= cum[5]) {
    const u = d - cum[4];
    return { x: w - rad - u, y: h, side: 'bottom' };
  }
  if (d <= cum[6]) {
    const t = (d - cum[5]) / (cum[6] - cum[5]);
    const a = Math.PI * 0.5 + t * Math.PI * 0.5;
    return {
      x: rad + Math.cos(a) * rad,
      y: h - rad + Math.sin(a) * rad,
      side: t < 0.5 ? 'bottom' : 'left',
    };
  }
  if (d <= cum[7]) {
    const u = d - cum[6];
    return { x: 0, y: h - rad - u, side: 'left' };
  }
  const t = (d - cum[7]) / (cum[8] - cum[7]);
  const a = Math.PI + t * Math.PI * 0.5;
  return {
    x: rad + Math.cos(a) * rad,
    y: rad + Math.sin(a) * rad,
    side: t < 0.5 ? 'left' : 'top',
  };
}

function projectPointerToS(clientX, clientY) {
  const lx = clientX - rect.left;
  const ly = clientY - rect.top;
  const { w, h, rad, cum } = geom;

  // Determine nearest edge using signed distances to each side of the card
  const cx = Math.max(rad, Math.min(w - rad, lx));
  const cy = Math.max(rad, Math.min(h - rad, ly));

  const dTop = Math.abs(ly);
  const dRight = Math.abs(lx - w);
  const dBottom = Math.abs(ly - h);
  const dLeft = Math.abs(lx);

  const minD = Math.min(dTop, dRight, dBottom, dLeft);
  if (minD === dTop) return cum[0] + (cx - rad);
  if (minD === dRight) return cum[2] + (cy - rad);
  if (minD === dBottom) return cum[4] + (w - rad - cx);
  return cum[6] + (h - rad - cy);
}

function shortestDelta(fromS, toS, total) {
  let diff = (toS - fromS) % total;
  if (diff > total * 0.5) diff -= total;
  if (diff < -total * 0.5) diff += total;
  return diff;
}

function renderCursor(s, direction) {
  const pt = pointAtS(s, geom);
  const vx = rect.left + pt.x;
  const vy = rect.top + pt.y;

  cursorEl.style.transform = `translate3d(${vx}px, ${vy}px, 0)`;
  labelEl.textContent = pt.side.toUpperCase();
  labelEl.dataset.side = pt.side;

  sideReadout.textContent = `${pt.side.toUpperCase()} EDGE`;
  arcReadout.textContent = `${Math.round((wrapS(s, geom.total) / geom.total) * 100)}%`;

  // Draw vermilion glide arc trailing behind the cursor along the perimeter
  const steps = 28;
  const dir = direction >= 0 ? 1 : -1;
  let dAttr = '';
  for (let i = 0; i <= steps; i++) {
    const sampleS = s - dir * TRAIL_LENGTH * (i / steps);
    const sp = pointAtS(sampleS, geom);
    const sx = (sp.x + PAD).toFixed(1);
    const sy = (sp.y + PAD).toFixed(1);
    dAttr += i === 0 ? `M ${sx} ${sy}` : ` L ${sx} ${sy}`;
  }
  trailPath.setAttribute('d', dAttr);
}

let lastDir = 1;
window.addEventListener('pointermove', (e) => {
  const nextTarget = projectPointerToS(e.clientX, e.clientY);
  const delta = shortestDelta(currentS, nextTarget, geom.total);
  if (Math.abs(delta) > 1) {
    lastDir = delta >= 0 ? 1 : -1;
  }
  targetS = nextTarget;
  if (reduced) {
    currentS = targetS;
    renderCursor(currentS, lastDir);
  }
});

function measure() {
  const frac = wrapS(currentS, geom.total) / geom.total;
  rect = card.getBoundingClientRect();
  geom = buildGeometry(rect);
  currentS = frac * geom.total;
  targetS = currentS;
  renderCursor(currentS, lastDir);
}

let lastTime = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  const delta = shortestDelta(currentS, targetS, geom.total);
  if (Math.abs(delta) > 0.2) {
    const step = reduced ? delta : delta * (1 - Math.exp(-GLIDE_SPEED * dt));
    prevS = currentS;
    currentS = wrapS(currentS + step, geom.total);
    if (Math.abs(step) > 0.05) {
      lastDir = step >= 0 ? 1 : -1;
    }
    renderCursor(currentS, lastDir);
  }

  requestAnimationFrame(tick);
}

window.addEventListener('resize', measure);
measure();
requestAnimationFrame(tick);
