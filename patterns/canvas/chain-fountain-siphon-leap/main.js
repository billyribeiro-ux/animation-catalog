/**
 * Chain fountain (the Mould effect). One click tips a beaker of brass bead chain on a stand;
 * the falling leg hauls the rest out and the stream arches into a hump above the rim before
 * heaping in the catch tray. Every bead position is a pure function of seconds since the
 * click, so the grams readout always equals the beads actually out of the beaker.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LINKS = 110; // beads in the chain
const POUR_RATE = 60; // beads leaving the rim per second
const TIP_END_S = 0.42; // seconds until the beaker sits at its full 15 degree tip
const ARC_TRANSIT_S = 0.66; // seconds a bead spends in the flying hump
const GRAMS_PER_LINK = 3.1; // readout mass per brass bead
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (a, b, t) => {
  const x = clamp((t - a) / (b - a || 1e-6), 0, 1);
  return x * x * (3 - 2 * x);
};
const TIP = 15 * Math.PI / 180;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const hero = document.querySelector('.hero');
const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elG = document.querySelector('[data-grams]');
const elL = document.querySelector('[data-links]');
const btn = document.querySelector('[data-tip]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const bg = document.createElement('canvas');
const bgx = bg.getContext('2d');

const G = {};
let arcPts = [];
let arcCum = [];
let arcLen = 0;
let heapSlots = [];

let seed = 4;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const rot = (p, c, a) => ({
  x: c.x + (p.x - c.x) * Math.cos(a) - (p.y - c.y) * Math.sin(a),
  y: c.y + (p.x - c.x) * Math.sin(a) + (p.y - c.y) * Math.cos(a),
});

function layout() {
  const w = Math.max(8, hero.clientWidth);
  const h = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg.width = canvas.width;
  bg.height = canvas.height;
  bgx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const u = clamp(Math.min(w / 1280, h / 720), 0.62, 1.35);
  G.w = w;
  G.h = h;
  G.u = u;
  G.floorY = h * 0.88;
  G.bcx = w * 0.565; // beaker centre
  G.bw = 92 * u; // beaker half width
  G.bB = h * 0.545; // beaker bottom
  G.bT = G.bB - 178 * u; // beaker rim
  G.pivot = { x: G.bcx + 80 * u, y: G.bB };
  // Rim lip at the full tip: the arc hangs from this fixed point.
  G.lip = rot({ x: G.bcx + 84 * u, y: G.bT + 4 * u }, G.pivot, TIP);
  G.heapCx = w * 0.79;
  G.trayHalf = 140 * u;
  G.trayTop = G.floorY - 46 * u;
  G.trayFloor = G.floorY - 8 * u;

  // Heap: bottom row first, so the pile grows the way it lands.
  seed = 4;
  heapSlots = [];
  const rows = [18, 18, 17, 16, 14, 12, 9, 6];
  let left = LINKS;
  for (let r = 0; r < rows.length && left > 0; r++) {
    const n = Math.min(rows[r], left);
    for (let k = 0; k < n; k++) {
      heapSlots.push({
        x: G.heapCx + (k - (n - 1) / 2) * 10.5 * u + (rnd() - 0.5) * 3 * u,
        y: G.trayFloor - 7 * u - r * 9.6 * u + (rnd() - 0.5) * 2 * u,
      });
    }
    left -= n;
  }
  G.heapTop = G.trayFloor - 7 * u - (Math.min(rows.length, Math.ceil(LINKS / 18)) - 1) * 9.6 * u;

  // The fountain arc, sampled by arc length.
  const P0 = G.lip;
  const P1 = { x: P0.x + 43 * u, y: P0.y - 205 * u };
  const P2 = { x: P0.x + 150 * u, y: P0.y + 96 * u };
  const P3 = { x: G.heapCx - 6 * u, y: G.heapTop + 6 * u };
  arcPts = [];
  arcCum = [0];
  const bez = (tt) => {
    const o = 1 - tt;
    return {
      x: o * o * o * P0.x + 3 * o * o * tt * P1.x + 3 * o * tt * tt * P2.x + tt * tt * tt * P3.x,
      y: o * o * o * P0.y + 3 * o * o * tt * P1.y + 3 * o * tt * tt * P2.y + tt * tt * tt * P3.y,
    };
  };
  let prev = bez(0);
  arcPts.push(prev);
  for (let i = 1; i <= 90; i++) {
    const p = bez(i / 90);
    arcLen += Math.hypot(p.x - prev.x, p.y - prev.y);
    arcCum.push(arcLen);
    arcPts.push(p);
    prev = p;
  }
  G.apex = { x: arcPts[0].x, y: arcPts[0].y };
  for (const p of arcPts) if (p.y < G.apex.y) G.apex = p;

  paintStatic();
}

function arcAt(s) {
  const d = clamp(s, 0, arcLen);
  let lo = 0;
  let hi = arcCum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (arcCum[mid] <= d) lo = mid; else hi = mid;
  }
  const seg = arcCum[hi] - arcCum[lo] || 1e-6;
  const f = (d - arcCum[lo]) / seg;
  return {
    x: arcPts[lo].x + (arcPts[hi].x - arcPts[lo].x) * f,
    y: arcPts[lo].y + (arcPts[hi].y - arcPts[lo].y) * f,
  };
}

// Coil slot for a bead that has not left yet, in beaker-local space.
function coilSlot(i) {
  const { u, bcx, bB } = G;
  const k = Math.floor(i / 11); // loop 0 leaves first, so loop 0 is the top one
  const a = ((i % 11) / 11) * Math.PI * 2 + 0.42;
  return {
    x: bcx + (80 - k * 1.6) * u * Math.cos(a),
    y: bB - 10 * u - (9 - k) * 16.5 * u + 7.6 * u * Math.sin(a),
  };
}

const emitAt = (i) => TIP_END_S + i / POUR_RATE;
const emitted = (t) => clamp(Math.floor((t - TIP_END_S) * POUR_RATE + 1e-6), 0, LINKS);
const tipAngle = (t) => TIP * ss(0.04, TIP_END_S, t);

// World position of a bead already out of the beaker.
function outPos(i, t) {
  const tau = t - emitAt(i);
  if (tau < ARC_TRANSIT_S) {
    const f = clamp(tau / ARC_TRANSIT_S, 0, 1);
    return arcAt(arcLen * (1 - Math.pow(1 - f, 1.12)));
  }
  return heapSlots[i];
}

function paintStatic() {
  const { w, h, u, floorY, bcx, bB, heapCx, trayHalf } = G;
  bgx.fillStyle = '#f2e9d8';
  bgx.fillRect(0, 0, w, h);
  // Bench.
  bgx.fillStyle = '#e8dcc4';
  bgx.fillRect(0, floorY, w, h - floorY);
  bgx.fillStyle = 'rgba(36,29,18,0.28)';
  bgx.fillRect(0, floorY, w, 1.5 * u);
  bgx.fillStyle = 'rgba(36,29,18,0.05)';
  bgx.fillRect(0, floorY + 14 * u, w, h - floorY);
  // Shadows.
  bgx.fillStyle = 'rgba(36,29,18,0.12)';
  bgx.beginPath();
  bgx.ellipse(bcx - 150 * u, floorY + 6 * u, 66 * u, 7 * u, 0, 0, Math.PI * 2);
  bgx.fill();
  bgx.beginPath();
  bgx.ellipse(heapCx, floorY + 5 * u, trayHalf * 1.05, 8 * u, 0, 0, Math.PI * 2);
  bgx.fill();

  // Stand: base, pole, boss and the ring the beaker tips on.
  const px = bcx - 150 * u;
  bgx.fillStyle = '#4a4034';
  bgx.beginPath();
  bgx.roundRect(px - 45 * u, floorY - 12 * u, 90 * u, 12 * u, 4 * u);
  bgx.fill();
  bgx.fillRect(px - 3 * u, bB - 4 * u, 6 * u, floorY - bB - 8 * u);
  bgx.beginPath();
  bgx.arc(px, bB - 40 * u, 9 * u, 0, Math.PI * 2);
  bgx.fill();
  bgx.fillStyle = '#6a5c48';
  bgx.beginPath();
  bgx.arc(px, bB - 40 * u, 4 * u, 0, Math.PI * 2);
  bgx.fill();
  // Clamp arm to the beaker wall.
  bgx.strokeStyle = '#4a4034';
  bgx.lineWidth = 5 * u;
  bgx.beginPath();
  bgx.moveTo(px, bB - 40 * u);
  bgx.lineTo(bcx - G.bw - 4 * u, bB - 40 * u);
  bgx.stroke();
  // Support ring under the beaker.
  bgx.strokeStyle = 'rgba(52,74,62,0.8)';
  bgx.lineWidth = 3 * u;
  bgx.beginPath();
  bgx.ellipse(bcx, bB, G.bw + 8 * u, 7 * u, 0, 0, Math.PI * 2);
  bgx.stroke();
}

function glassStroke(w) {
  ctx.strokeStyle = 'rgba(52,74,62,0.85)';
  ctx.lineWidth = w;
  ctx.stroke();
}

function drawBead(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#b0852f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(74,54,20,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,240,196,0.8)';
  ctx.fill();
}

function drawRun(t) {
  const { u, bcx, bB, bT, bw } = G;
  const out = emitted(t);
  const r = 4.8 * u;

  // --- Beads already out: heap, then the flying hump on top ---
  const world = [];
  for (let i = 0; i < out; i++) world.push(outPos(i, t));
  // Chain connectors between consecutive out-beads.
  ctx.strokeStyle = 'rgba(94,70,28,0.7)';
  ctx.lineWidth = 1.8 * u;
  ctx.beginPath();
  for (let i = 0; i + 1 < world.length; i++) {
    const d = Math.hypot(world[i + 1].x - world[i].x, world[i + 1].y - world[i].y);
    if (d < 22) {
      ctx.moveTo(world[i].x, world[i].y);
      ctx.lineTo(world[i + 1].x, world[i + 1].y);
    }
  }
  ctx.stroke();
  for (let i = 0; i < world.length; i++) drawBead(world[i].x, world[i].y, r);

  // --- Catch tray front wall, over the heap's lower beads ---
  ctx.strokeStyle = 'rgba(52,74,62,0.85)';
  ctx.lineWidth = 2.2 * u;
  ctx.beginPath();
  ctx.moveTo(G.heapCx - G.trayHalf, G.trayTop);
  ctx.lineTo(G.heapCx - G.trayHalf + 12 * u, G.trayFloor);
  ctx.lineTo(G.heapCx + G.trayHalf - 12 * u, G.trayFloor);
  ctx.lineTo(G.heapCx + G.trayHalf, G.trayTop);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(G.heapCx - G.trayHalf + 12 * u, G.trayFloor - 3 * u, G.trayHalf * 2 - 24 * u, 3 * u);

  // --- Annotation: leader lands on the apex itself ---
  const la = ss(0.55, 0.8, t) * (1 - ss(2.55, 2.8, t));
  if (la > 0.02) {
    ctx.globalAlpha = la;
    ctx.strokeStyle = 'rgba(107,90,62,0.8)';
    ctx.lineWidth = 1.2 * u;
    ctx.beginPath();
    ctx.moveTo(G.apex.x + 42 * u, G.apex.y - 14 * u);
    ctx.lineTo(G.apex.x + 5 * u, G.apex.y - 3 * u);
    ctx.stroke();
    ctx.fillStyle = '#6b5a3e';
    ctx.textAlign = 'left';
    ctx.font = `600 ${Math.round(11 * u)}px ${MONO}`;
    ctx.fillText('THE HUMP HOLDS ABOVE THE RIM', G.apex.x + 46 * u, G.apex.y - 10 * u);
    ctx.globalAlpha = 1;
  }

  // --- Beaker (tipped) with the remaining coil inside ---
  const th = tipAngle(t);
  ctx.save();
  ctx.translate(G.pivot.x, G.pivot.y);
  ctx.rotate(th);
  ctx.translate(-G.pivot.x, -G.pivot.y);
  // Glass body.
  ctx.beginPath();
  ctx.moveTo(bcx - bw, bB - 6 * u);
  ctx.lineTo(bcx - bw + 3 * u, bT + 14 * u);
  ctx.quadraticCurveTo(bcx - bw + 3 * u, bT + 2 * u, bcx - bw + 14 * u, bT);
  ctx.lineTo(bcx + bw - 16 * u, bT);
  ctx.lineTo(bcx + bw + 4 * u, bT - 4 * u);
  ctx.lineTo(bcx + bw - 2 * u, bT + 10 * u);
  ctx.quadraticCurveTo(bcx + bw + 1 * u, bT + 16 * u, bcx + bw - 6 * u, bT + 24 * u);
  ctx.lineTo(bcx + bw - 12 * u, bB - 6 * u);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  ctx.fill();
  glassStroke(2.4 * u);
  // Graduation ticks on the left wall.
  ctx.strokeStyle = 'rgba(52,74,62,0.5)';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  ctx.moveTo(bcx - bw + 10 * u, bT + 60 * u);
  ctx.lineTo(bcx - bw + 26 * u, bT + 60 * u);
  ctx.moveTo(bcx - bw + 10 * u, bT + 100 * u);
  ctx.lineTo(bcx - bw + 22 * u, bT + 100 * u);
  ctx.stroke();
  // Coil still inside, with its connectors.
  ctx.strokeStyle = 'rgba(94,70,28,0.7)';
  ctx.lineWidth = 1.8 * u;
  ctx.beginPath();
  for (let i = out; i + 1 < LINKS; i++) {
    const a = coilSlot(i);
    const b = coilSlot(i + 1);
    if (Math.hypot(b.x - a.x, b.y - a.y) < 22) {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
  }
  ctx.stroke();
  for (let i = out; i < LINKS; i++) {
    const p = coilSlot(i);
    drawBead(p.x, p.y, r);
  }
  // Glass shine.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 5 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bcx - bw + 12 * u, bT + 26 * u);
  ctx.lineTo(bcx - bw + 15 * u, bB - 18 * u);
  ctx.stroke();
  ctx.restore();
}

const setTxt = (el, str) => {
  if (el.__t !== str) {
    el.__t = str;
    el.textContent = str;
  }
};

let tipAt = -1;
const start = () => {
  tipAt = performance.now();
};
btn.addEventListener('click', start);
stage.addEventListener('click', start);

function render(now) {
  const t = tipAt < 0 ? 0 : Math.max(0, (now - tipAt) / 1000);
  const out = emitted(t);
  ctx.clearRect(0, 0, G.w, G.h);
  ctx.drawImage(bg, 0, 0, G.w, G.h);
  drawRun(t);
  setTxt(elG, `${Math.round(out * GRAMS_PER_LINK)} g`);
  setTxt(elL, `${out} / ${LINKS}`);
  setTxt(btn, out === 0 ? 'TIP THE BEAKER'
    : out < LINKS ? 'POURING' : 'SETTLED');
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
