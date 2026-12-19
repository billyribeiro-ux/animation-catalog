/**
 * Gasometer. A Victorian gasholder drawn as a live engineering plate: the telescopic bell
 * rises out of its water tank, climbs the guide columns on wheels while the counterweights
 * pay out chain over the head sheaves, stands full, then sinks as the town draws gas back.
 * Every frame is a pure function of the clock, so the loop warms up and holds without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_EMPTY = 2.4; // seconds the empty tank holds before the fill begins
const FILL_TIME = 2.9; // seconds for the bell to rise from empty to full
const HOLD_FULL = 2.4; // seconds the full bell stands before the town draws
const DRAW_TIME = 2.9; // seconds for the bell to sink back into the tank
const TAIL_HOLD = 1.4; // seconds at empty before the loop restarts
const OUTER_SHARE = 0.3; // share of the rise the outer lift makes alone before the inner lift engages
const RANGE_FT = '120 FT'; // range printed on the dimension line
// ---------------------------------------------------------------------------------------------

const LOOP = HOLD_EMPTY + FILL_TIME + HOLD_FULL + DRAW_TIME + TAIL_HOLD;

// Geometry as fractions of the stage box.
const F = {
  ground: 0.852, rim: 0.615, water: 0.634, floor: 0.795, bandB: 0.898,
  head: 0.085, girdA: 0.082, girdB: 0.098, shvY: 0.07, shvR: 0.013,
  crown0: 0.605, rise: 0.42, plate: 0.012, railH: 0.028, ventH: 0.038,
  tankL: 0.5, tankR: 0.82, wallW: 0.008,
  bellL: 0.522, bellR: 0.798, inset: 0.014,
  colXL: 0.477, colXR: 0.843, colHW: 0.0045,
  wtDX: 0.022, wtW: 0.026, wtH: 0.058, wtTop: 0.15,
  dimX: 0.915,
};

const INK = '#e9e4d2';
const PAPER = '#0f2740';
const TINT = '#27506f';
const TINT_DEEP = '#1e4262';
const WATER = '#153257';
const DARK = '#0a1c30';
const AMBER = '#e5a24b';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const read = document.querySelector('[data-read]');
const stateEl = document.querySelector('[data-state]');
const fillBar = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let L = null;

function layout() {
  const w = hero.clientWidth;
  const h = hero.clientHeight;
  if (w < 40 || h < 40) return;
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const unit = Math.min(1.25, Math.max(0.72, Math.min(w / 1280, h / 720)));
  const px = (f) => f * w;
  const py = (f) => f * h;
  const mono = '"Mona Sans Var", Inter, sans-serif';
  L = {
    w, h, unit,
    ground: py(F.ground), rim: py(F.rim), water0: py(F.water), floor: py(F.floor), bandB: py(F.bandB),
    head: py(F.head), gA: py(F.girdA), gB: py(F.girdB), shvY: py(F.shvY), shvR: Math.max(6, py(F.shvR)),
    crown0: py(F.crown0), R: py(F.rise), plate: Math.max(5, py(F.plate)), railH: py(F.railH), ventH: py(F.ventH),
    tankL: px(F.tankL), tankR: px(F.tankR), wallW: Math.max(6, px(F.wallW)),
    bellL: px(F.bellL), bellR: px(F.bellR), inset: px(F.inset),
    colXL: px(F.colXL), colXR: px(F.colXR), colHW: Math.max(3, px(F.colHW)),
    wtDX: px(F.wtDX), wtW: Math.max(16, px(F.wtW)), wtH: py(F.wtH), wtTop0: py(F.wtTop),
    dimX: px(F.dimX),
    paper: null,
  };
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0c2036');
  grad.addColorStop(0.55, '#143250');
  grad.addColorStop(1, '#0c2036');
  L.paper = grad;
  L.fontPlate = `600 ${Math.round(12 * unit)}px ${mono}`;
  L.fontSub = `400 ${Math.round(11 * unit)}px ${mono}`;
  L.fontDim = `600 ${Math.round(14 * unit)}px ${mono}`;
  L.fontDimS = `500 ${Math.round(10 * unit)}px ${mono}`;
}

// Paper mottling, fixed for the life of the page, kept clear of the copy column.
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const FLECKS = Array.from({ length: 46 }, () => ({ x: 0.42 + rnd() * 0.55, y: 0.05 + rnd() * 0.76, r: 0.5 + rnd() * 0.9 }));

function phase(t) {
  const a = HOLD_EMPTY;
  const b = a + FILL_TIME;
  const c = b + HOLD_FULL;
  const d = c + DRAW_TIME;
  if (t < a) return { p: 0, mode: 'EMPTY' };
  if (t < b) return { p: (t - a) / FILL_TIME, mode: 'FILLING' };
  if (t < c) return { p: 1, mode: 'FULL' };
  if (t < d) return { p: 1 - (t - c) / DRAW_TIME, mode: 'DRAWING' };
  return { p: 0, mode: 'EMPTY' };
}

function chainLine(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 8) return;
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const n = Math.max(2, Math.round(len / 13));
  const ux = dx / len;
  const uy = dy / len;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  for (let i = 1; i < n; i++) {
    const t0 = i / n;
    const sx = x1 + dx * t0;
    const sy = y1 + dy * t0;
    const sgn = i % 2 ? 1 : -1;
    ctx.moveTo(sx - uy * 3 * sgn, sy + ux * 3 * sgn);
    ctx.lineTo(sx + uy * 3 * sgn, sy - ux * 3 * sgn);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function wheel(x, y) {
  const r = Math.max(5, 0.011 * L.h);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x, y, 1.8, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();
}

function armPair(y) {
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(L.bellL, y);
  ctx.lineTo(L.colXL, y);
  ctx.moveTo(L.bellR, y);
  ctx.lineTo(L.colXR, y);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function column(cx) {
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - L.colHW, L.ground);
  ctx.lineTo(cx - L.colHW, L.head);
  ctx.moveTo(cx + L.colHW, L.ground);
  ctx.lineTo(cx + L.colHW, L.head);
  ctx.stroke();
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1;
  ctx.beginPath();
  let s = 1;
  for (let y = L.ground - 0.03 * L.h; y > L.head + 0.02 * L.h; y -= 0.032 * L.h) {
    ctx.moveTo(cx - L.colHW, y);
    ctx.lineTo(cx + L.colHW, y - 0.02 * L.h * s);
    s = -s;
  }
  ctx.stroke();
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(cx - 0.011 * L.w, L.head - 0.006 * L.h, 0.022 * L.w, 0.006 * L.h);
  ctx.fillStyle = DARK;
  ctx.fillRect(cx - 0.012 * L.w, L.ground, 0.024 * L.w, 0.013 * L.h);
  ctx.strokeRect(cx - 0.012 * L.w, L.ground, 0.024 * L.w, 0.013 * L.h);
  ctx.globalAlpha = 1;
}

function weight(cx, top) {
  const x0 = cx - L.wtW / 2;
  const r = Math.max(4, 0.009 * L.h);
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, top, r, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = DARK;
  ctx.fillRect(x0, top, L.wtW, L.wtH);
  ctx.strokeRect(x0, top, L.wtW, L.wtH);
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 1;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0 + 2, top + 2, L.wtW - 4, L.wtH - 4);
  ctx.clip();
  ctx.beginPath();
  for (let x = x0 - L.wtH; x < x0 + L.wtW; x += 7) {
    ctx.moveTo(x, top + L.wtH);
    ctx.lineTo(x + L.wtH, top);
  }
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

let lastPct = -1;
let lastMode = '';
function updateChip(p, mode) {
  const pct = Math.round(p * 100);
  if (pct !== lastPct) {
    read.textContent = String(pct).padStart(3, '0');
    lastPct = pct;
  }
  if (mode !== lastMode) {
    stateEl.textContent = mode;
    stateEl.classList.toggle('moving', mode === 'FILLING' || mode === 'DRAWING');
    lastMode = mode;
  }
  fillBar.style.transform = `scaleX(${p})`;
}

function render(tSeconds) {
  if (!L) return;
  const t = ((tSeconds % LOOP) + LOOP) % LOOP;
  const { p, mode } = phase(t);
  const { w, h } = L;
  const crownY = L.crown0 - L.R * p;
  const outerY = L.crown0 - L.R * Math.min(p, OUTER_SHARE);
  const watY = L.water0 + L.R * p * 0.016;
  const wtTop = L.wtTop0 + L.R * p;
  const cTop = crownY - L.plate;
  const camber = Math.max(4, 0.01 * h);
  const dTop = L.crown0 - L.R - L.plate;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = L.paper;
  ctx.fillRect(0, 0, w, h);

  // Sheet: mottling, border, corner ticks.
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.1;
  for (const f of FLECKS) {
    ctx.beginPath();
    ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(16.5, 16.5, w - 33, h - 33);
  ctx.globalAlpha = 0.55;
  const tk = 14;
  for (const [x, y, sx, sy] of [[16.5, 16.5, 1, 1], [w - 16.5, 16.5, -1, 1], [16.5, h - 16.5, 1, -1], [w - 16.5, h - 16.5, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * tk);
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * tk, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Ground line and earth hatch.
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(18, L.ground);
  ctx.lineTo(w - 18, L.ground);
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(18, L.ground + 5);
  ctx.lineTo(w - 18, L.ground + 5);
  ctx.stroke();
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  for (let x = 30; x < w - 24; x += 13) {
    if (x > L.tankL - 4 && x < L.tankR + 4) continue;
    ctx.moveTo(x, L.ground + 4);
    ctx.lineTo(x - 9, L.bandB);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Tank water, then the bell, then the water hatch over the submerged shell.
  const tankIX = L.tankL + L.wallW;
  const tankIX2 = L.tankR - L.wallW;
  ctx.fillStyle = WATER;
  ctx.fillRect(tankIX, watY, tankIX2 - tankIX, L.floor - watY);
  const bellW = L.bellR - L.bellL;
  ctx.fillStyle = TINT;
  ctx.fillRect(L.bellL, outerY, bellW, Math.max(0, watY - outerY));
  ctx.fillStyle = TINT_DEEP;
  const sub = Math.max(outerY, watY);
  ctx.fillRect(L.bellL, sub, bellW, (L.floor - 6) - sub);
  if (crownY < outerY - 1) {
    ctx.fillStyle = TINT;
    ctx.fillRect(L.bellL + L.inset, crownY, bellW - L.inset * 2, (outerY - 2) - crownY);
  }
  ctx.fillStyle = TINT;
  ctx.fillRect(L.bellL - 6, cTop, bellW + 12, L.plate);
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(L.bellL, cTop);
  ctx.lineTo(L.bellL, L.floor - 6);
  ctx.moveTo(L.bellR, cTop);
  ctx.lineTo(L.bellR, L.floor - 6);
  if (crownY < outerY - 1) {
    ctx.moveTo(L.bellL + L.inset, cTop);
    ctx.lineTo(L.bellL + L.inset, outerY - 2);
    ctx.moveTo(L.bellR - L.inset, cTop);
    ctx.lineTo(L.bellR - L.inset, outerY - 2);
  }
  ctx.stroke();
  ctx.strokeRect(L.bellL - 6, cTop, bellW + 12, L.plate);
  // Plate seams and the wale at the outer lift's rim.
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = L.bellL + 24; x < L.bellR - 8; x += 0.033 * w) {
    ctx.moveTo(x, outerY + 10);
    ctx.lineTo(x, Math.max(outerY + 10, watY - 2));
  }
  if (crownY < outerY - 1) {
    for (let x = L.bellL + L.inset + 22; x < L.bellR - L.inset - 8; x += 0.031 * w) {
      ctx.moveTo(x, cTop + 2);
      ctx.lineTo(x, outerY - 4);
    }
  }
  ctx.stroke();
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(L.bellL, outerY);
  ctx.lineTo(L.bellR, outerY);
  ctx.moveTo(L.bellL, outerY + 4);
  ctx.lineTo(L.bellR, outerY + 4);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Water hatch over the submerged shell, then the waterline.
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = watY + 4; y < L.floor - 2; y += 6) {
    ctx.moveTo(tankIX + 3, y);
    ctx.lineTo(tankIX2 - 3, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(tankIX, watY);
  ctx.lineTo(tankIX2, watY);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Crown: camber, railing, vent pipe.
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(L.bellL - 6, cTop);
  ctx.quadraticCurveTo((L.bellL + L.bellR) / 2, cTop - camber, L.bellR + 6, cTop);
  ctx.stroke();
  const rTop = cTop - camber - L.railH;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = L.bellL + 2; x <= L.bellR - 2; x += 0.024 * w) {
    if (Math.abs(x - (L.bellL + L.bellR) / 2) < 0.035 * w) continue;
    ctx.moveTo(x, cTop);
    ctx.lineTo(x, rTop);
  }
  ctx.moveTo(L.bellL + 2, rTop + L.railH * 0.45);
  ctx.lineTo(L.bellR - 2, rTop + L.railH * 0.45);
  ctx.moveTo(L.bellL + 2, rTop);
  ctx.lineTo(L.bellR - 2, rTop);
  ctx.stroke();
  const vx = (L.bellL + L.bellR) / 2;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(vx - 3, cTop);
  ctx.lineTo(vx - 3, cTop - L.ventH);
  ctx.moveTo(vx + 3, cTop);
  ctx.lineTo(vx + 3, cTop - L.ventH);
  ctx.moveTo(vx - 8, cTop - L.ventH);
  ctx.lineTo(vx + 8, cTop - L.ventH);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(vx, cTop - L.ventH - 3, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Tank walls, copings and floor.
  ctx.fillStyle = DARK;
  ctx.fillRect(L.tankL, L.rim, L.wallW, L.ground - L.rim);
  ctx.fillRect(L.tankR - L.wallW, L.rim, L.wallW, L.ground - L.rim);
  ctx.fillRect(L.tankL - 5, L.rim, L.wallW + 10, 0.012 * h);
  ctx.fillRect(L.tankR - L.wallW - 5, L.rim, L.wallW + 10, 0.012 * h);
  ctx.fillRect(tankIX, L.floor, tankIX2 - tankIX, 0.01 * h);
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(L.tankL, L.rim, L.wallW, L.ground - L.rim);
  ctx.strokeRect(L.tankR - L.wallW, L.rim, L.wallW, L.ground - L.rim);
  ctx.strokeRect(L.tankL - 5, L.rim, L.wallW + 10, 0.012 * h);
  ctx.strokeRect(L.tankR - L.wallW - 5, L.rim, L.wallW + 10, 0.012 * h);
  ctx.strokeRect(tankIX, L.floor, tankIX2 - tankIX, 0.01 * h);
  ctx.globalAlpha = 1;

  // Inlet: hidden dip pipe and valve chamber below the tank floor, with flow marks.
  const chX = w * 0.63;
  const chW = w * 0.06;
  const chY = L.floor + 0.01 * h + 3;
  const chB = L.ground - 0.008 * h;
  const sx = w * 0.66;
  ctx.setLineDash([5, 5]);
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(chX, chY, chW, chB - chY);
  ctx.beginPath();
  ctx.moveTo(sx - 4, L.floor + 0.01 * h);
  ctx.lineTo(sx - 4, chY);
  ctx.moveTo(sx + 4, L.floor + 0.01 * h);
  ctx.lineTo(sx + 4, chY);
  ctx.stroke();
  ctx.strokeStyle = AMBER;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 8]);
  ctx.lineDashOffset = (mode === 'DRAWING' ? 1 : -1) * t * 26;
  ctx.beginPath();
  ctx.moveTo(sx, L.floor + 2);
  ctx.lineTo(sx, chY + 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.globalAlpha = 1;

  // Guide columns and the head girder.
  column(L.colXL);
  column(L.colXR);
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(L.colXL, L.gA);
  ctx.lineTo(L.colXR, L.gA);
  ctx.moveTo(L.colXL, L.gB);
  ctx.lineTo(L.colXR, L.gB);
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = L.colXL + 0.03 * w; x < L.colXR - 4; x += 0.042 * w) {
    ctx.moveTo(x, L.gA);
    ctx.lineTo(x, L.gB);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Counterweight chains over the head sheaves, weights hanging outside the columns.
  const anchors = [[L.bellL - 6, cTop + 2], [L.bellR + 6, cTop + 2]];
  const cols = [L.colXL, L.colXR];
  const wtx = [L.colXL - L.wtDX, L.colXR + L.wtDX];
  for (let i = 0; i < 2; i++) {
    chainLine(anchors[i][0], anchors[i][1], cols[i], L.shvY);
    const shEnd = wtTop - Math.max(4, 0.009 * h);
    chainLine(cols[i], L.shvY, wtx[i], shEnd);
    weight(wtx[i], wtTop);
  }
  for (const cx of cols) {
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cx, L.shvY, L.shvR, 0, Math.PI * 2);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - L.shvR, L.shvY);
    ctx.lineTo(cx + L.shvR, L.shvY);
    ctx.moveTo(cx, L.shvY - L.shvR);
    ctx.lineTo(cx, L.shvY + L.shvR);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Guide wheels: the crown pair always, the lift pair once it clears the coping.
  const cwy = cTop + L.plate * 0.5;
  armPair(cwy);
  wheel(L.colXL + L.colHW, cwy);
  wheel(L.colXR - L.colHW, cwy);
  const owy = outerY + 0.014 * h;
  if (owy < L.rim - 2) {
    armPair(owy);
    wheel(L.colXL + L.colHW, owy);
    wheel(L.colXR - L.colHW, owy);
  }

  // Range dimension on the far right.
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(L.dimX - 0.01 * w, L.ground);
  ctx.lineTo(L.dimX + 0.01 * w, L.ground);
  ctx.moveTo(L.dimX - 0.01 * w, dTop);
  ctx.lineTo(L.dimX + 0.01 * w, dTop);
  ctx.moveTo(L.dimX, L.ground - 3);
  ctx.lineTo(L.dimX, dTop + 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(L.dimX, L.ground);
  ctx.lineTo(L.dimX - 3.5, L.ground - 7);
  ctx.moveTo(L.dimX, L.ground);
  ctx.lineTo(L.dimX + 3.5, L.ground - 7);
  ctx.moveTo(L.dimX, dTop);
  ctx.lineTo(L.dimX - 3.5, dTop + 7);
  ctx.moveTo(L.dimX, dTop);
  ctx.lineTo(L.dimX + 3.5, dTop + 7);
  ctx.stroke();
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.6;
  ctx.font = L.fontDimS;
  ctx.fillText('RANGE', L.dimX - 0.014 * w, h * 0.72);
  ctx.globalAlpha = 0.95;
  ctx.font = L.fontDim;
  ctx.fillText(RANGE_FT, L.dimX - 0.014 * w, h * 0.72 + 18 * L.unit);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;

  // Title block.
  const bx = w * 0.705;
  const by = h * 0.905;
  const bw = w * 0.955 - bx;
  const bh = h * 0.968 - by;
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, bw, bh);
  ctx.beginPath();
  ctx.moveTo(bx, by + bh * 0.52);
  ctx.lineTo(bx + bw, by + bh * 0.52);
  ctx.stroke();
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = INK;
  ctx.font = L.fontPlate;
  ctx.fillText('GASHOLDER No. 3 — SECTIONAL ELEVATION', bx + 12, by + bh * 0.36);
  ctx.globalAlpha = 0.7;
  ctx.font = L.fontSub;
  ctx.fillText('TOWN GAS SERVICE · PLATE 14 · SCALE 1 : 240', bx + 12, by + bh * 0.82);
  ctx.globalAlpha = 1;

  updateChip(p, mode);
}

// The loop's clock latches when the fonts are ready, so captures land on the planned beats.
let t0 = null;
let started = false;
function start() {
  if (started) return;
  started = true;
  layout();
  t0 = performance.now();
}

function frame(now) {
  render(t0 === null ? 0 : (now - t0) / 1000);
  requestAnimationFrame(frame);
}

layout();
render(0);
requestAnimationFrame(frame);
new ResizeObserver(layout).observe(hero);
if (document.fonts && document.fonts.load) {
  Promise.all([
    document.fonts.load('600 12px "Mona Sans Var"'),
    document.fonts.load('500 11px "Mona Sans Var"'),
    document.fonts.load('400 14px "Mona Sans Var"'),
  ]).then(start, start);
}
setTimeout(start, 1600);
