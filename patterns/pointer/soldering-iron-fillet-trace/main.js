/**
 * Soldering iron fillet trace.
 *
 * The iron's chisel tip rides the pointer across a green PCB. Held still, the pad under the
 * tip melts into a bright wet pool with flux smoke curling off it; drawn away, the tip drags
 * a fillet bridge that cools from white-silver to matte grey behind it, with heat shimmer
 * over the fresh end. Pads the pool touches stay wetted and the joint counter ticks up.
 * Every clock is in seconds: the rAF timestamp is divided by 1000, once, here.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 9;          // tip convergence rate toward the pointer
const POOL_TIME = 0.8;     // seconds of holding until the melt pool is fully bright
const WET_TIME = 1.2;      // seconds the tip carries molten solder after leaving a pool
const COOL_TIME = 3.2;     // seconds for a deposit to go from bright to matte
const BEAD_GAP = 7;        // px between the beads of a fillet run
const START = { x: 900, y: 430 }; // where the iron rests before the first pointer move
const SMOKE_LIFE = 2.2;    // seconds a flux smoke curl lives
const SMOKE_EVERY = 0.12;  // seconds between smoke puffs while the joint is hot
const IRON_ANGLE = -0.66;  // radians; the handle points up and to the right
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const jointsEl = document.querySelector('[data-joints]');
const stateEl = document.querySelector('[data-state]');
const copyEl = document.querySelector('.sd-copy');
let copyBox = null; // box of the copy card in canvas px; the bead trail is clipped around it

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let u = 1;
let board = null;

// Seeded random so the board is identical on every load and resize.
let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// --- Static board, drawn once per resize into an offscreen canvas ------------------------------
const pads = [];
function buildBoard() {
  board = document.createElement('canvas');
  board.width = Math.round(W * DPR);
  board.height = Math.round(H * DPR);
  const b = board.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  pads.length = 0;
  seed = 42;

  // Laminate.
  b.fillStyle = '#11402e';
  b.fillRect(0, 0, W, H);
  for (let i = 0; i < 22; i++) {
    const bx = rand() * W;
    const by = rand() * H;
    const r = (90 + rand() * 220) * u;
    const g = b.createRadialGradient(bx, by, 0, bx, by, r);
    const dark = rand() > 0.5;
    g.addColorStop(0, dark ? 'rgba(9, 42, 30, 0.5)' : 'rgba(24, 82, 58, 0.35)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    b.fillStyle = g;
    b.fillRect(bx - r, by - r, r * 2, r * 2);
  }
  b.fillStyle = 'rgba(2, 12, 8, 0.35)';
  b.fillRect(0, 0, W, 6 * u);
  b.fillRect(0, H - 6 * u, W, 6 * u);

  // Copper trace network between pad grid points.
  const grid = [];
  for (let gx = 110; gx < W - 70; gx += 88) {
    for (let gy = 130; gy < H - 80; gy += 84) {
      const px = gx + (rand() - 0.5) * 26;
      const py = gy + (rand() - 0.5) * 24;
      if (px < 560 * u && py < 260 * u) continue; // keep the copy corner quiet
      if (rand() < 0.3) continue;
      grid.push({ x: px, y: py, wet: false, label: null });
    }
  }
  const near = (p, dx, dy) => grid.find((q) => Math.abs(q.x - p.x - dx) < 40 && Math.abs(q.y - p.y - dy) < 40);
  b.lineCap = 'round';
  b.lineJoin = 'round';
  for (const p of grid) {
    const link = (q, via) => {
      if (!q || rand() > 0.42) return;
      const mx = q.x;
      const my = p.y;
      b.beginPath();
      b.moveTo(p.x, p.y);
      b.lineTo(mx, my);
      b.lineTo(q.x, q.y);
      b.strokeStyle = '#1c5f47';
      b.lineWidth = 3 * u;
      b.stroke();
      b.strokeStyle = '#358a68';
      b.lineWidth = 1.2 * u;
      b.stroke();
      if (via) {
        b.beginPath();
        b.arc(mx, my, 3.2 * u, 0, TAU);
        b.fillStyle = '#1c5f47';
        b.fill();
      }
    };
    link(near(p, 88, 0), true);
    link(near(p, 0, 84), false);
  }
  // Power buses along the bottom and right edges.
  b.beginPath();
  b.moveTo(0, H - 42 * u);
  b.lineTo(W - 30 * u, H - 42 * u);
  b.lineTo(W - 30 * u, 40 * u);
  b.strokeStyle = '#1c5f47';
  b.lineWidth = 6 * u;
  b.stroke();
  b.strokeStyle = '#2f8563';
  b.lineWidth = 2 * u;
  b.stroke();

  // Vias.
  for (let i = 0; i < 60; i++) {
    const vx = rand() * W;
    const vy = rand() * H;
    if (vx < 560 * u && vy < 260 * u) continue;
    b.beginPath();
    b.arc(vx, vy, 2.6 * u, 0, TAU);
    b.fillStyle = '#d9a441';
    b.fill();
    b.beginPath();
    b.arc(vx, vy, 1.2 * u, 0, TAU);
    b.fillStyle = '#0b281d';
    b.fill();
  }

  // Through-hole pads.
  for (const p of grid) {
    b.beginPath();
    b.arc(p.x, p.y, 7 * u, 0, TAU);
    b.fillStyle = '#d9a441';
    b.fill();
    b.strokeStyle = '#8a6420';
    b.lineWidth = 1.4 * u;
    b.stroke();
    b.beginPath();
    b.arc(p.x, p.y, 2.6 * u, 0, TAU);
    b.fillStyle = '#0b281d';
    b.fill();
    pads.push(p);
  }

  // Components and silkscreen.
  b.font = `500 ${Math.round(10 * u)}px Inter, system-ui, sans-serif`;
  const silk = (text, x, y) => {
    b.fillStyle = 'rgba(240, 248, 244, 0.55)';
    b.fillText(text, x, y);
  };
  const ic = (x, y, w, h, name) => {
    b.fillStyle = '#14161a';
    b.beginPath();
    b.roundRect(x, y, w, h, 4 * u);
    b.fill();
    b.strokeStyle = '#2c2f36';
    b.lineWidth = 1.2 * u;
    b.stroke();
    b.fillStyle = '#3a3e46';
    const legs = Math.floor(w / (12 * u));
    for (let i = 0; i < legs; i++) {
      b.fillRect(x + (6 + i * 12) * u, y - 5 * u, 2.4 * u, 5 * u);
      b.fillRect(x + (6 + i * 12) * u, y + h, 2.4 * u, 5 * u);
    }
    b.fillStyle = 'rgba(240, 248, 244, 0.6)';
    b.fillText(name, x + 10 * u, y + h / 2 + 4 * u);
  };
  const resistor = (x, y, a) => {
    b.save();
    b.translate(x, y);
    b.rotate(a);
    b.fillStyle = '#d8cbb0';
    b.beginPath();
    b.roundRect(-17 * u, -7 * u, 34 * u, 14 * u, 4 * u);
    b.fill();
    b.strokeStyle = '#9a8d74';
    b.lineWidth = 1 * u;
    b.stroke();
    for (const [bx, c] of [[-9, '#7a4a2a'], [-3, '#7a4a2a'], [3, '#c8b060'], [9, '#b0b4b8']]) {
      b.fillStyle = c;
      b.fillRect(bx * u, -7 * u, 3 * u, 14 * u);
    }
    b.restore();
  };
  ic(952 * u, 148 * u, 132 * u, 48 * u, 'MX1486-T');
  ic(280 * u, 530 * u, 96 * u, 36 * u, 'RT9013');
  resistor(560 * u, 300 * u, 0.3);
  resistor(760 * u, 250 * u, -0.5);
  resistor(205 * u, 330 * u, 1.1);
  b.beginPath();
  b.arc(1052 * u, 552 * u, 16 * u, 0, TAU);
  b.fillStyle = '#27406e';
  b.fill();
  b.strokeStyle = '#4a6396';
  b.lineWidth = 2 * u;
  b.stroke();
  b.beginPath();
  b.arc(1052 * u, 552 * u, 10 * u, 0, TAU);
  b.fillStyle = '#3c5a94';
  b.fill();
  silk('C12', 1030 * u, 585 * u);
  silk('U3', 940 * u, 138 * u);
  silk('R7', 548 * u, 285 * u);
  silk('R9', 748 * u, 236 * u);
  silk('U1', 268 * u, 520 * u);
  // Crystal and header add real estate in the lower half.
  b.fillStyle = '#c8ccd2';
  b.beginPath();
  b.ellipse(900 * u, 630 * u, 20 * u, 10 * u, 0.4, 0, TAU);
  b.fill();
  b.strokeStyle = '#8b9298';
  b.lineWidth = 1.2 * u;
  b.stroke();
  silk('Y1', 884 * u, 656 * u);
  for (let i = 0; i < 8; i++) {
    b.fillStyle = '#d9a441';
    b.fillRect((440 + i * 16) * u, 636 * u, 6 * u, 6 * u);
  }
  silk('J4', 428 * u, 628 * u);
  // Board plate: 12px and indented past the corner mounting hole so it never crosses it.
  b.font = `500 ${Math.round(12 * u)}px Inter, system-ui, sans-serif`;
  silk('MAIN BOARD · REV 2.4', 58 * u, H - 22 * u);

  // Mounting holes.
  for (const [hx, hy] of [[36, 36], [W - 36, 36], [36, H - 36], [W - 36, H - 36]]) {
    b.beginPath();
    b.arc(hx, hy, 10 * u, 0, TAU);
    b.fillStyle = '#071e15';
    b.fill();
    b.strokeStyle = '#d9a441';
    b.lineWidth = 2.4 * u;
    b.stroke();
  }
}

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = H / 720;
  buildBoard();
}
window.addEventListener('resize', resize);
resize();

// --- Dynamic state ------------------------------------------------------------------------------
const deposits = []; // { x1, y1, x2, y2, w, t0 }
const smoke = [];    // { x, y, t0, seed }
const pointer = { x: null, y: null };
const tip = { x: START.x, y: START.y };
const tipPrev = { x: START.x, y: START.y };
const lastDep = { x: START.x, y: START.y };
const lastJoint = { x: START.x, y: START.y };
let hold = 0.3;
let still = 0; // seconds the tip has rested where it is: only a resting tip makes a joint
let wet = 1.2;
let smokeT = 0;
let joints = 0;
let hasHeld = false; // no fillet is dragged until the first joint has melted under the tip

// The iron has just finished the joint it rests on: pre-wet the two nearest pads, leave a
// cooling stub of fillet behind it and smoke already curling.
{
  const near = pads
    .map((p) => ({ p, d: dist(p.x, p.y, START.x, START.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 2);
  for (const n of near) n.p.wet = true;
  joints = near.length;
  deposits.push({ x1: START.x - 46 * u, y1: START.y + 22 * u, x2: START.x - 16 * u, y2: START.y + 9 * u, w: 13 * u, t0: -2.6 });
  deposits.push({ x1: START.x - 16 * u, y1: START.y + 9 * u, x2: START.x, y2: START.y, w: 12 * u, t0: -0.35 });
  smoke.push({ x: START.x - 4, y: START.y - 6, t0: -1.5, seed: 1.3 });
  smoke.push({ x: START.x + 3, y: START.y - 4, t0: -0.8, seed: 4.1 });
  smoke.push({ x: START.x - 1, y: START.y - 5, t0: -0.2, seed: 7.7 });
}

function onMove(x, y) {
  pointer.x = x;
  pointer.y = y;
}
window.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));

const mix = (a, b, k) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`;

// --- Iron ---------------------------------------------------------------------------------------
function drawIron(t) {
  const pk = clamp(hold / POOL_TIME, 0, 1);
  if (hold > 0.02 || wet > 0.15) {
    const g = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, (26 + 14 * pk) * u);
    g.addColorStop(0, `rgba(255, 170, 90, ${(0.5 * Math.max(pk, wet / WET_TIME)).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255, 170, 90, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(tip.x - 44 * u, tip.y - 44 * u, 88 * u, 88 * u);
  }

  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(IRON_ANGLE);
  // Chisel tip.
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(16 * u, -5 * u);
  ctx.lineTo(32 * u, -6 * u);
  ctx.lineTo(32 * u, 6 * u);
  ctx.lineTo(16 * u, 5 * u);
  ctx.closePath();
  ctx.fillStyle = '#d99a55';
  ctx.fill();
  ctx.strokeStyle = '#8a5a28';
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(2.5 * u, 0, 3.5 * u, 0, TAU);
  ctx.fillStyle = `rgba(255, 207, 154, ${(0.55 + 0.45 * pk).toFixed(3)})`;
  ctx.fill();
  // Shaft.
  const shaft = ctx.createLinearGradient(32 * u, 0, 96 * u, 0);
  shaft.addColorStop(0, '#8f979d');
  shaft.addColorStop(1, '#d9dfe3');
  ctx.fillStyle = shaft;
  ctx.fillRect(32 * u, -5 * u, 64 * u, 10 * u);
  ctx.strokeStyle = '#5f676d';
  ctx.lineWidth = 1 * u;
  ctx.strokeRect(32 * u, -5 * u, 64 * u, 10 * u);
  // Collar.
  ctx.fillStyle = '#6e767c';
  ctx.fillRect(96 * u, -8 * u, 16 * u, 16 * u);
  ctx.fillStyle = '#cfd6da';
  ctx.fillRect(96 * u, -6 * u, 16 * u, 2 * u);
  // Handle.
  ctx.fillStyle = '#1c1e21';
  ctx.beginPath();
  ctx.roundRect(112 * u, -11 * u, 84 * u, 22 * u, 9 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(224, 120, 48, 0.9)';
  ctx.beginPath();
  ctx.roundRect(126 * u, -11 * u, 18 * u, 22 * u, 5 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(154 * u, -11 * u, 18 * u, 22 * u, 5 * u);
  ctx.fill();
  ctx.fillStyle = '#2c2f33';
  ctx.beginPath();
  ctx.roundRect(196 * u, -8 * u, 10 * u, 16 * u, 4 * u);
  ctx.fill();
  // Power LED.
  ctx.beginPath();
  ctx.arc(118 * u, -14 * u, 2.5 * u, 0, TAU);
  ctx.fillStyle = '#6fdc84';
  ctx.fill();
  ctx.restore();
}

// --- Frame --------------------------------------------------------------------------------------
function drawScene(t, dt) {
  // Tip follows the pointer.
  if (pointer.x != null) {
    const k = Math.min(1, dt * FOLLOW);
    tip.x += (pointer.x - tip.x) * k;
    tip.y += (pointer.y - tip.y) * k;
  }
  const speed = dist(tip.x, tip.y, tipPrev.x, tipPrev.y) / Math.max(dt, 0.001);
  if (speed < 10) {
    hold = Math.min(1.6, hold + dt);
    wet = WET_TIME;
    if (hold > 0.4) hasHeld = true;
  } else {
    if (wet > 0 && hasHeld && dist(tip.x, tip.y, lastDep.x, lastDep.y) > 5) {
      const w = (5 + 4 * clamp(hold / POOL_TIME, 0, 1)) * u;
      deposits.push({ x1: lastDep.x, y1: lastDep.y, x2: tip.x, y2: tip.y, w, t0: t });
      if (deposits.length > 480) deposits.splice(0, 40);
      lastDep.x = tip.x;
      lastDep.y = tip.y;
    }
    wet = Math.max(0, wet - dt);
    hold = Math.max(0, hold - dt * 1.5);
  }
  // Only a tip that has rested makes a joint: hold lingers from an earlier park while the tip
  // travels, so it cannot be what counts.
  if (speed < 10) still += dt;
  else still = 0;
  if (still > 0.12) {
    let onJoint = false;
    for (const p of pads) {
      const d = dist(p.x, p.y, tip.x, tip.y);
      if (d < 24 * u) {
        onJoint = true;
        if (!p.wet) {
          p.wet = true;
          joints++;
        }
      }
    }
    // A melt parked on bare laminate still reads as a joint in the picture: count one per
    // spot so JOINTS agrees with the molten pool under the tip at every stop.
    if (!onJoint && still > 0.4 && dist(tip.x, tip.y, lastJoint.x, lastJoint.y) > 40 * u) {
      joints++;
      lastJoint.x = tip.x;
      lastJoint.y = tip.y;
    }
  }
  if (hold > 0.05 || wet > 0.15) {
    smokeT -= dt;
    if (smokeT <= 0) {
      smoke.push({ x: tip.x + (Math.random() - 0.5) * 6, y: tip.y - 4, t0: t, seed: Math.random() * 10 });
      if (smoke.length > 26) smoke.shift();
      smokeT = SMOKE_EVERY;
    }
  }
  tipPrev.x = tip.x;
  tipPrev.y = tip.y;

  // Board.
  ctx.drawImage(board, 0, 0, W, H);

  // Wetted pads.
  for (const p of pads) {
    if (!p.wet) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7.2 * u, 0, TAU);
    ctx.fillStyle = '#ccd2d6';
    ctx.fill();
    ctx.strokeStyle = '#98a1a6';
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6 * u, 0, TAU);
    ctx.fillStyle = '#20342b';
    ctx.fill();
  }

  // Fillet deposits: a run of solder beads that cools from bright to matte. The copy card is
  // DOM above the canvas, so the trail is clipped out of its box: no bead shows through the
  // card's scrim — a run ends at the card's edge and resumes beyond it.
  copyBox = copyEl.getBoundingClientRect();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.rect(copyBox.x, copyBox.y, copyBox.width, copyBox.height);
  ctx.clip('evenodd');
  for (const s of deposits) {
    const k = clamp((t - s.t0) / COOL_TIME, 0, 1);
    const len = dist(s.x1, s.y1, s.x2, s.y2);
    const n = Math.max(2, Math.round(len / BEAD_GAP));
    const nx = -(s.y2 - s.y1) / (len || 1);
    const ny = (s.x2 - s.x1) / (len || 1);
    const shrink = 1 - 0.3 * k;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const wob = Math.sin(i * 12.9898) * 1.4 * u;
      const bx = s.x1 + (s.x2 - s.x1) * f + nx * wob;
      const by = s.y1 + (s.y2 - s.y1) * f + ny * wob;
      const br = (s.w * 0.5) * shrink * (0.8 + 0.35 * Math.abs(Math.sin(i * 4.7)));
      ctx.beginPath();
      ctx.arc(bx, by, br + 1.1 * u, 0, TAU);
      ctx.fillStyle = 'rgba(77, 84, 87, 0.5)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TAU);
      ctx.fillStyle = mix([240, 244, 246], [146, 152, 157], k);
      ctx.fill();
      if (k < 0.5) {
        ctx.beginPath();
        ctx.arc(bx - br * 0.3, by - br * 0.35, br * 0.32, 0, TAU);
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.8 * (1 - k * 2)).toFixed(3)})`;
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // Melt pool under a held tip.
  if (hold > 0.02) {
    const pk = clamp(hold / POOL_TIME, 0, 1);
    const r = (5 + 10 * pk) * u;
    const wob = 1 + 0.06 * Math.sin(t * 9);
    ctx.beginPath();
    ctx.ellipse(tip.x, tip.y, r * wob, r * 0.85, 0, 0, TAU);
    ctx.fillStyle = '#f3f6f8';
    ctx.fill();
    ctx.strokeStyle = '#b9c2c6';
    ctx.lineWidth = 1.2 * u;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(tip.x - r * 0.15, tip.y - r * 0.15, r * 0.42, r * 0.28, 0, 0, TAU);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else if (wet > 0) {
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 5 * u, 0, TAU);
    ctx.fillStyle = '#dfe5e8';
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Heat shimmer over the fresh end.
  if (hold > 0.15) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 3 * u;
    for (let j = 0; j < 2; j++) {
      const bx = tip.x + (j ? 10 : -9) * u;
      ctx.beginPath();
      ctx.moveTo(bx, tip.y - 8 * u);
      ctx.quadraticCurveTo(
        bx + Math.sin(t * 3 + j * 2) * 6 * u,
        tip.y - 20 * u,
        bx + Math.sin(t * 2.2 + j) * 10 * u,
        tip.y - 34 * u
      );
      ctx.stroke();
    }
  }

  // Flux smoke.
  for (let i = smoke.length - 1; i >= 0; i--) {
    const p = smoke[i];
    const k = (t - p.t0) / SMOKE_LIFE;
    if (k >= 1) {
      smoke.splice(i, 1);
      continue;
    }
    const sy = p.y - (10 + 60 * k) * u;
    const sx = p.x + Math.sin(t * 2.2 + p.seed * 7) * 14 * k * u;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(
      sx + Math.sin(p.seed * 9 + t * 1.4) * 10 * u,
      sy - 16 * u,
      sx + Math.sin(p.seed * 5 + t * 2.1) * 18 * u,
      sy - 32 * u
    );
    ctx.strokeStyle = `rgba(223, 230, 226, ${(0.22 * (1 - k)).toFixed(3)})`;
    ctx.lineWidth = 4.5 * (1 - k) + 1.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  drawIron(t);

  jointsEl.textContent = String(joints).padStart(2, '0');
  // The readout agrees with the picture: molten solder glowing under the tip is WET,
  // a cooled tip off the pads is READY.
  stateEl.textContent = hold > 0.05 || wet > 0.15 ? 'WET' : 'READY';
}

let last = null;
function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = last == null ? 0.016 : clamp(t - last, 0, 0.05);
  last = t;
  drawScene(t, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
