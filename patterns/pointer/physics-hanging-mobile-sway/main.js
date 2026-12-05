/**
 * Hanging kinetic mobile. A tree of pendulums: a root string carries the first crossbar,
 * its ends carry a shape plus two more hanging strings with bars of their own. Every joint
 * is a damped torsion spring, so grabbing any shape (the pointer drags it through a spring
 * drive applied to its whole ancestor chain) tilts the entire structure, and on release it
 * swings back with slow, overlapping oscillations. A faint breeze keeps it never quite still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAB_PULL = 0.02; // torsion drive per px of pointer error on the grabbed chain
const STIFF_BAR = 8; // restoring constant of a crossbar joint
const STIFF_STRING = 14; // restoring constant of a hanging string
const DAMP_BAR = 1.0; // damping of bars (low = long, overlapping swings)
const DAMP_STRING = 2.0; // damping of strings
const BREEZE = 0.045; // amplitude of the ambient torques
const GRAB_RADIUS = 110; // px around a shape that counts as grabbing it
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const host = document.querySelector('[data-mobile]');
const swayOut = document.querySelector('[data-sway]');
const fill = document.querySelector('[data-fill]');

const GEO = {
  S0: 150, HL1: 190, HR1: 150, dropA: 34,
  S2: 110, HL2: 100, HR2: 95, dropBC: 30,
  S3: 125, HL3: 90, HR3: 80, dropDE: 28,
};

const SHAPES = {
  a: { w: 84, h: 64, bg: '#d8451f', radius: '62% 38% 55% 45% / 55% 48% 52% 45%', rot: -12 },
  b: { w: 56, h: 56, bg: '#2447a8', radius: '50%', rot: 0 },
  c: { w: 66, h: 52, bg: '#e9b32b', radius: '48% 52% 55% 45% / 60% 42% 58% 40%', rot: 9 },
  d: { w: 68, h: 46, bg: '#201d18', radius: '50%', rot: -6 },
  e: { w: 52, h: 52, bg: 'transparent', border: '11px solid #201d18', radius: '50%', rot: 0 },
};

// Joints: theta, omega, equilibrium, stiffness, damping, clamp.
const J = {
  root: { th: 0, om: 0, eq: 0, k: 10, c: 1.6, lim: 0.3 },
  b1: { th: 0.03, om: 0, eq: 0.03, k: STIFF_BAR, c: DAMP_BAR, lim: 0.65 },
  s2: { th: 0, om: 0, eq: 0, k: STIFF_STRING, c: DAMP_STRING, lim: 0.4 },
  b2: { th: -0.04, om: 0, eq: -0.04, k: STIFF_BAR, c: DAMP_BAR, lim: 0.65 },
  s3: { th: 0, om: 0, eq: 0, k: STIFF_STRING, c: DAMP_STRING, lim: 0.4 },
  b3: { th: 0.05, om: 0, eq: 0.05, k: STIFF_BAR, c: DAMP_BAR, lim: 0.65 },
};
// Which joints a grabbed shape drives, strongest first.
const CHAIN = {
  a: [['b1', 1], ['root', 0.3]],
  b: [['b2', 1], ['s2', 0.5], ['b1', 0.45], ['root', 0.18]],
  c: [['b2', 1], ['s2', 0.5], ['b1', 0.45], ['root', 0.18]],
  d: [['b3', 1], ['s3', 0.5], ['b1', 0.45], ['root', 0.18]],
  e: [['b3', 1], ['s3', 0.5], ['b1', 0.45], ['root', 0.18]],
};
const BREEZE_PHASE = { root: 0, b1: 1.3, s2: 2.1, b2: 3.2, s3: 4.4, b3: 5.1 };

// Build the DOM: three strings, three bars, five shapes, five floor shadows.
const rods = {};
function makeRod(kind, len, extra) {
  const el = document.createElement('div');
  el.className = kind;
  if (kind === 'rod') el.style.height = `${len}px`;
  if (kind === 'bar') el.style.width = `${len}px`;
  Object.assign(el.style, extra || {});
  host.appendChild(el);
  return el;
}
rods.root = makeRod('rod', GEO.S0);
rods.s2 = makeRod('rod', GEO.S2);
rods.s3 = makeRod('rod', GEO.S3);
rods.bar1 = makeRod('bar', GEO.HL1 + GEO.HR1);
rods.bar2 = makeRod('bar', GEO.HL2 + GEO.HR2);
rods.bar3 = makeRod('bar', GEO.HL3 + GEO.HR3);
const shapeEls = {};
const shadowEls = {};
for (const [id, cfg] of Object.entries(SHAPES)) {
  const el = document.createElement('div');
  el.className = `shape shape-${id}`;
  el.style.width = `${cfg.w}px`;
  el.style.height = `${cfg.h}px`;
  el.style.background = cfg.bg;
  el.style.borderRadius = cfg.radius;
  if (cfg.border) el.style.border = cfg.border;
  host.appendChild(el);
  shapeEls[id] = el;
  const sh = document.createElement('div');
  sh.className = 'shadow';
  sh.style.width = `${cfg.w * 0.9}px`;
  host.appendChild(sh);
  shadowEls[id] = sh;
}

let cx = 0;
let floorY = 0;
function resize() {
  cx = stage.clientWidth * 0.68;
  floorY = stage.clientHeight * 0.78;
}
new ResizeObserver(resize).observe(stage);
resize();

const pointer = { x: cx, y: 0 };
let grabbed = null;
let grabEase = 0;
stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  pointer.x = e.clientX - r.left;
  pointer.y = e.clientY - r.top;
});
stage.addEventListener('pointerdown', (e) => {
  const r = stage.getBoundingClientRect();
  const px = e.clientX - r.left;
  const py = e.clientY - r.top;
  let best = null;
  let bestD = Infinity;
  for (const [id, pos] of Object.entries(positions)) {
    const d = Math.hypot(pos.x - px, pos.y - py);
    if (d < GRAB_RADIUS && d < bestD) {
      best = id;
      bestD = d;
    }
  }
  if (best) {
    grabbed = best;
    stage.classList.add('grabbing');
  }
});
const drop = () => {
  grabbed = null;
  stage.classList.remove('grabbing');
};
stage.addEventListener('pointerup', drop);
stage.addEventListener('pointercancel', drop);
stage.addEventListener('pointerleave', drop);

const positions = { a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, c: { x: 0, y: 0 }, d: { x: 0, y: 0 }, e: { x: 0, y: 0 } };
const dirv = (a, l) => [Math.sin(a) * l, Math.cos(a) * l];

function forward() {
  const j1x = cx + Math.sin(J.root.th) * GEO.S0;
  const j1y = -6 + Math.cos(J.root.th) * GEO.S0;
  const u1x = Math.cos(J.b1.th);
  const u1y = Math.sin(J.b1.th);
  const elx = j1x - GEO.HL1 * u1x;
  const ely = j1y - GEO.HL1 * u1y;
  const erx = j1x + GEO.HR1 * u1x;
  const ery = j1y + GEO.HR1 * u1y;
  const [s2x, s2y] = dirv(J.b1.th * 0.35 + J.s2.th, GEO.S2);
  const j2x = elx + s2x;
  const j2y = ely + s2y;
  const u2x = Math.cos(J.b2.th);
  const u2y = Math.sin(J.b2.th);
  const [s3x, s3y] = dirv(J.b1.th * 0.35 + J.s3.th, GEO.S3);
  const j3x = erx + s3x;
  const j3y = ery + s3y;
  const u3x = Math.cos(J.b3.th);
  const u3y = Math.sin(J.b3.th);
  positions.a.x = elx;
  positions.a.y = ely + GEO.dropA;
  positions.b.x = j2x - GEO.HL2 * u2x;
  positions.b.y = j2y - GEO.HL2 * u2y + GEO.dropBC;
  positions.c.x = j2x + GEO.HR2 * u2x;
  positions.c.y = j2y + GEO.HR2 * u2y + GEO.dropBC;
  positions.d.x = j3x - GEO.HL3 * u3x;
  positions.d.y = j3y - GEO.HL3 * u3y + GEO.dropDE;
  positions.e.x = j3x + GEO.HR3 * u3x;
  positions.e.y = j3y + GEO.HR3 * u3y + GEO.dropDE;
  return { j1x, j1y, elx, ely, erx, ery, j2x, j2y, j3x, j3y, u1x, u1y, u2x, u2y, u3x, u3y };
}

function update(dt, t) {
  for (const [key, joint] of Object.entries(J)) {
    let drive = BREEZE * Math.sin(t * 0.55 + BREEZE_PHASE[key]) + 0.6 * BREEZE * Math.sin(t * 1.9 + BREEZE_PHASE[key] * 2);
    if (grabbed) {
      const p = positions[grabbed];
      const err = Math.max(-320, Math.min(320, pointer.x - p.x));
      for (const [k, w] of CHAIN[grabbed]) if (k === key) drive += GRAB_PULL * w * err;
    }
    joint.om += (-joint.k * (joint.th - joint.eq) - joint.c * joint.om + drive * joint.k * 0.14) * dt;
    joint.th += joint.om * dt;
    joint.th = Math.max(-joint.lim, Math.min(joint.lim, joint.th));
  }
  grabEase += ((grabbed ? 1 : 0) - grabEase) * Math.min(1, dt * 10);
}

function render(t) {
  const g = forward();
  rods.root.style.transform = `translate(${cx}px, -6px) rotate(${J.root.th}rad)`;
  rods.bar1.style.transform = `translate(${g.j1x}px, ${g.j1y}px) rotate(${J.b1.th}rad) translate(${-GEO.HL1}px, 0)`;
  rods.s2.style.transform = `translate(${g.elx}px, ${g.ely}px) rotate(${J.b1.th * 0.35 + J.s2.th}rad)`;
  rods.bar2.style.transform = `translate(${g.j2x}px, ${g.j2y}px) rotate(${J.b2.th}rad) translate(${-GEO.HL2}px, 0)`;
  rods.s3.style.transform = `translate(${g.erx}px, ${g.ery}px) rotate(${J.b1.th * 0.35 + J.s3.th}rad)`;
  rods.bar3.style.transform = `translate(${g.j3x}px, ${g.j3y}px) rotate(${J.b3.th}rad) translate(${-GEO.HL3}px, 0)`;
  for (const [id, cfg] of Object.entries(SHAPES)) {
    const p = positions[id];
    let ox = 0;
    let oy = 0;
    if (grabbed === id && grabEase > 0.001) {
      const dx = pointer.x - p.x;
      const dy = pointer.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const cap = Math.min(34, d);
      ox = (dx / d) * cap * grabEase;
      oy = (dy / d) * cap * grabEase;
    }
    shapeEls[id].style.transform = `translate(${p.x + ox}px, ${p.y + oy}px) translate(-50%, -50%) rotate(${cfg.rot}deg)`;
    shadowEls[id].style.transform = `translate(${p.x + ox - cfg.w * 0.45}px, ${floorY - 7}px) scaleX(${(0.6 + 0.4 * Math.max(0, 1 - (floorY - p.y) / 420)).toFixed(2)})`;
  }
  let energy = 0;
  for (const joint of Object.values(J)) energy += Math.abs(joint.om);
  const level = Math.max(0, Math.min(1, energy / 2.2));
  fill.style.transform = `scaleX(${level.toFixed(3)})`;
  swayOut.textContent = String(Math.round(level * 100)).padStart(3, '0');
}

let last = performance.now();
let readoutAt = 0;
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  const t = now / 1000;
  const steps = Math.max(1, Math.ceil(dt / 0.016));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) update(sub, t - dt + i * sub);
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
