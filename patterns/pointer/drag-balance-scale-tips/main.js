/**
 * Balance scale with a damped beam. Weights follow the pointer while held; hovering a
 * weight over a pan already loads the beam, releasing over a pan seats it, and the beam
 * answers every load change with an underdamped spring ring before settling.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_HALF = 190; // px, pivot to hanger
const HANG = 170; // px, hanger to pan
const TILT_MAX = 0.24; // rad of beam tilt at full imbalance
const STIFFNESS = 30; // beam spring stiffness
const BEAM_DAMP = 4.6; // beam spring damping (underdamped on purpose)
const SEAT_RADIUS = 84; // px horizontal capture for seating a weight on a pan
const HOLD_REACH = 150; // px at which a held weight starts loading a pan
const HEAVY_TORQUE = 1; // relative torque of the 500 g weight
const LIGHT_TORQUE = 0.4; // relative torque of the 200 g weight
const HEAVY_DROP = 46; // px a seated 500 g rides above the dish
const LIGHT_DROP = 36; // px a seated 200 g rides above the dish
// The gate's 260 px leftward drag carries the 500 g from its shelf to over the left pan.
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const staticGroup = document.querySelector('[data-static]');
const beam = document.querySelector('[data-beam]');
const needle = document.querySelector('[data-needle]');
const hub = document.querySelector('[data-hub]');
const strings = {
  l1: document.querySelector('[data-string-l1]'),
  l2: document.querySelector('[data-string-l2]'),
  r1: document.querySelector('[data-string-r1]'),
  r2: document.querySelector('[data-string-r2]'),
};
const panL = document.querySelector('[data-pan-l]');
const panR = document.querySelector('[data-pan-r]');
const readEl = document.querySelector('[data-read]');

let W = 1;
let H = 1;
let pivot = { x: 0, y: 0 };
let half = BEAM_HALF;
let hang = HANG;
let shelf = { x0: 0, x1: 0, y: 0 };
let pedestal = { x0: 0, x1: 0, top: 0 };
let th = 0;
let thv = 0;

const panDish = { lx: -50, rx: 50, top: -8 };

function makeWeight(el, torque, drop) {
  return { el, torque, drop, hw: el.offsetWidth / 2, hh: el.offsetHeight / 2, x: 0, y: 0, tx: 0, ty: 0, seat: null, rest: { x: 0, y: 0 } };
}
const heavy = makeWeight(document.querySelector('[data-weight-hero]'), HEAVY_TORQUE, HEAVY_DROP);
const light = makeWeight(document.querySelector('[data-weight-small]'), LIGHT_TORQUE, LIGHT_DROP);
const weights = [heavy, light];
let dragW = null;
const grab = { x: 0, y: 0 };

function buildStatic() {
  const { x, y } = pivot;
  const floorY = H - 34;
  let ticks = '';
  for (let i = 0; i <= 10; i++) {
    const a = -0.24 + (i / 10) * 0.48;
    const s = Math.sin(a);
    const c = Math.cos(a);
    ticks += `<line x1="${x - s * 58}" y1="${y + c * 58}" x2="${x - s * 70}" y2="${y + c * 70}" stroke="#41604f" stroke-width="2" />`;
  }
  staticGroup.innerHTML = `
    <line x1="${x - 150}" y1="${floorY}" x2="${W * 0.94}" y2="${floorY}" stroke="rgba(230,220,190,0.10)" stroke-width="2" />
    <rect x="${x - 10}" y="${y}" width="20" height="${floorY - y}" fill="#20362d" />
    <rect x="${x - 64}" y="${floorY - 18}" width="128" height="18" rx="5" fill="#2a4237" />
    <rect x="${pedestal.x0}" y="${pedestal.top}" width="${pedestal.x1 - pedestal.x0}" height="${floorY - pedestal.top}" fill="#20362d" />
    <rect x="${pedestal.x0}" y="${pedestal.top}" width="${pedestal.x1 - pedestal.x0}" height="4" rx="2" fill="rgba(255,236,200,0.25)" />
    <rect x="${shelf.x0}" y="${shelf.y}" width="${shelf.x1 - shelf.x0}" height="12" rx="3" fill="#2a4237" />
    <rect x="${shelf.x0}" y="${shelf.y}" width="${shelf.x1 - shelf.x0}" height="3" rx="1.5" fill="rgba(255,236,200,0.22)" />
    <rect x="${shelf.x0 + 26}" y="${shelf.y + 12}" width="10" height="${floorY - shelf.y - 12}" fill="#20362d" />
    <rect x="${shelf.x1 - 36}" y="${shelf.y + 12}" width="10" height="${floorY - shelf.y - 12}" fill="#20362d" />
    ${ticks}
  `;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  pivot = { x: W * 0.46, y: H * 0.42 };
  half = Math.min(BEAM_HALF, W * 0.15);
  hang = Math.min(HANG, H * 0.24);
  const restX = pivot.x - half + 260;
  // Clamps keep every drawn rect non-negative at card sizes: the pedestal top never sinks
  // below the floor (H - 34) and the shelf never starts past its right end (W - 70).
  pedestal = { x0: restX - 46, x1: restX + 46, top: Math.min(pivot.y + 118, H - 34 - 12) };
  shelf = { x0: Math.min(pedestal.x1 + 56, W - 70), x1: W - 70, y: pedestal.top };
  heavy.rest = { x: restX, y: pedestal.top - heavy.hh - 4 };
  light.rest = { x: Math.min(shelf.x1 - 70, pivot.x + 330), y: shelf.y - light.hh - 4 };
  for (const w of weights) {
    w.hw = w.el.offsetWidth / 2;
    w.hh = w.el.offsetHeight / 2;
    if (!dragW && !w.seat) {
      w.x = w.rest.x;
      w.y = w.rest.y;
      w.tx = w.x;
      w.ty = w.y;
    }
  }
  buildStatic();
}

function panPos(side) {
  const tipX = pivot.x + (side === 'L' ? -1 : 1) * half * Math.cos(th);
  const tipY = pivot.y + (side === 'L' ? 1 : -1) * half * Math.sin(th);
  return { x: tipX, y: tipY + hang };
}

function trySeat(w) {
  for (const side of ['L', 'R']) {
    const p = panPos(side);
    if (Math.abs(w.x - p.x) < SEAT_RADIUS && w.y > pivot.y + hang * 0.3) {
      w.seat = side;
      return;
    }
  }
  w.seat = null;
}

hero.addEventListener('pointerdown', (e) => {
  const rect = hero.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  for (const w of weights) {
    if (Math.abs(px - w.x) < w.hw + 6 && Math.abs(py - w.y) < w.hh + 10) {
      dragW = w;
      w.seat = null;
      grab.x = px - w.x;
      grab.y = py - w.y;
      w.el.style.zIndex = 5;
      e.preventDefault();
      return;
    }
  }
});

window.addEventListener('pointermove', (e) => {
  if (!dragW) return;
  const rect = hero.getBoundingClientRect();
  dragW.tx = Math.min(W - 30, Math.max(30, e.clientX - rect.left - grab.x));
  dragW.ty = Math.min(H - 24, Math.max(pivot.y + 10, e.clientY - rect.top - grab.y));
});

window.addEventListener('pointerup', () => {
  if (!dragW) return;
  trySeat(dragW);
  dragW.el.style.zIndex = 3;
  dragW = null;
});

const clamp01 = (v) => Math.min(1, Math.max(0, v));

let lastMs = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  const pL = panPos('L');
  const pR = panPos('R');

  // Weight targets and smoothed carry.
  for (const w of weights) {
    if (w.seat === 'L') {
      w.tx = pL.x;
      w.ty = pL.y - w.drop;
    } else if (w.seat === 'R') {
      w.tx = pR.x;
      w.ty = pR.y - w.drop;
    } else if (w !== dragW) {
      w.tx = w.rest.x;
      w.ty = w.rest.y;
    }
    const k = 1 - Math.exp(-dt * (w.seat ? 18 : 12));
    w.x += (w.tx - w.x) * k;
    w.y += (w.ty - w.y) * k;
    const tilt = w === dragW ? Math.max(-7, Math.min(7, (w.tx - w.x) * 0.06)) : 0;
    w.el.style.transform = `translate(${w.x - w.hw}px, ${w.y - w.hh}px) rotate(${tilt}deg)`;
  }

  // Loads: seated weights count fully; a held weight loads a pan it hovers over.
  let loadL = 0;
  let loadR = 0;
  for (const w of weights) {
    if (w.seat === 'L') loadL += w.torque;
    else if (w.seat === 'R') loadR += w.torque;
    else if (w === dragW && w.y > pivot.y + 10) {
      loadL += w.torque * 0.9 * clamp01((HOLD_REACH - Math.abs(w.x - pL.x)) / 90);
      loadR += w.torque * 0.9 * clamp01((HOLD_REACH - Math.abs(w.x - pR.x)) / 90);
    }
  }
  const thEq = TILT_MAX * (loadL - loadR);
  thv += (STIFFNESS * (thEq - th) - BEAM_DAMP * thv) * dt;
  th += thv * dt;
  th = Math.max(-0.5, Math.min(0.5, th));

  // Render the beam, needle, strings and pans.
  const tlx = pivot.x - half * Math.cos(th);
  const tly = pivot.y + half * Math.sin(th);
  const trx = pivot.x + half * Math.cos(th);
  const tryy = pivot.y - half * Math.sin(th);
  beam.setAttribute('x1', tlx);
  beam.setAttribute('y1', tly);
  beam.setAttribute('x2', trx);
  beam.setAttribute('y2', tryy);
  needle.setAttribute('x1', pivot.x);
  needle.setAttribute('y1', pivot.y);
  needle.setAttribute('x2', pivot.x - Math.sin(th) * 62);
  needle.setAttribute('y2', pivot.y + Math.cos(th) * 62);
  hub.setAttribute('cx', pivot.x);
  hub.setAttribute('cy', pivot.y);
  strings.l1.setAttribute('x1', tlx);
  strings.l1.setAttribute('y1', tly);
  strings.l1.setAttribute('x2', pL.x + panDish.lx);
  strings.l1.setAttribute('y2', pL.y + panDish.top);
  strings.l2.setAttribute('x1', tlx);
  strings.l2.setAttribute('y1', tly);
  strings.l2.setAttribute('x2', pL.x + panDish.rx);
  strings.l2.setAttribute('y2', pL.y + panDish.top);
  strings.r1.setAttribute('x1', trx);
  strings.r1.setAttribute('y1', tryy);
  strings.r1.setAttribute('x2', pR.x + panDish.lx);
  strings.r1.setAttribute('y2', pR.y + panDish.top);
  strings.r2.setAttribute('x1', trx);
  strings.r2.setAttribute('y1', tryy);
  strings.r2.setAttribute('x2', pR.x + panDish.rx);
  strings.r2.setAttribute('y2', pR.y + panDish.top);
  panL.setAttribute('transform', `translate(${pL.x} ${pL.y})`);
  panR.setAttribute('transform', `translate(${pR.x} ${pR.y})`);

  readEl.textContent = `${Math.round(loadL * 500)} g — ${Math.round(loadR * 500)} g`;
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
