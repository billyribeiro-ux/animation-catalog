/**
 * Bourdon pressure relief. One click works the pump: the pressure climbs, the flattened brass
 * C-tube visibly unrolls — 205 deg of tight curl at rest opening to a 65 deg near-straight
 * sweep at the trip, its free end travelling ~80 px up the case back — and a tie rod carries
 * that motion to a toothed sector whose counterweight crank lever swings with it; the crank
 * block on the annular slot turns with the needle as it sweeps into the red. At 8.5 bar the
 * relief valve on the upper-left shoulder of the case trips: its lever flips open, a wide
 * steam plume jets out while the pressure peaks at 9.3 bar, and the pressure vents back down.
 * On the way down the tube lags the needle (return slack in the linkage), so the venting stop
 * reads as its own picture: half-curled tube, needle already falling through 2 bar, plume
 * still roaring wide.
 */

// --- Tunables ---------------------------------------------------------------------------------
const P0 = 1.2; // bar the gauge rests at
const PMAX = 9.3; // bar one pump stroke reaches before the vent pulls it down
const PTRIP = 8.5; // bar at which the relief valve opens
const PVENT = 1.6; // bar the vent settles to
const RISE_T = 1.0; // seconds the pump stroke takes
const VENT_T = 1.09; // seconds the relief takes to vent back down
const TUBE_TAU = 1.1; // seconds of return slack before the tube follows the needle down
const PUFF_WINDOW = 1.15; // seconds the valve keeps the plume roaring
// ---------------------------------------------------------------------------------------------

const wrapEl = document.querySelector('[data-gauge-wrap]');
const canvas = document.querySelector('[data-gauge]');
const ctx = canvas.getContext('2d');
const elPressure = document.querySelector('[data-pressure]');
const elState = document.querySelector('[data-state]');

const rad = d => (d * Math.PI) / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
const easeOutQuart = x => 1 - Math.pow(1 - x, 4);

function rawPressure(t) {
  const x = clamp(t / RISE_T, 0, 1);
  const smooth = x * x * (3 - 2 * x);
  const kick = 0.18 * Math.max(0, Math.sin(x * Math.PI * 3)) * (1 - x * 0.6);
  return P0 + (PMAX - P0) * smooth + kick;
}

// Trip time is derived from the curve, never hardcoded.
let tripT = RISE_T;
for (let t = 0; t <= RISE_T + 1e-6; t += 0.002) {
  if (rawPressure(t) >= PTRIP) {
    tripT = t;
    break;
  }
}

function pressureAt(t) {
  if (t < RISE_T) return rawPressure(t);
  // The stroke overshoots to PMAX past the trip, then vents from the peak, so the first
  // captured stop lands on the summit (needle deep in the red) and not mid-descent.
  const x = clamp((t - RISE_T) / VENT_T, 0, 1);
  return PMAX - (PMAX - PVENT) * (x * x * (3 - 2 * x));
}

// The linkage has return slack: while venting the tube curls back slower than the needle
// falls, so a needle at 2.2 bar still shows the tube about half uncurled.
function tubeAt(ct) {
  const pn = clamp((pressureAt(ct) - P0) / (PTRIP - P0), 0, 1);
  if (ct <= RISE_T) return pn;
  return pn + (1 - pn) * Math.exp(-(ct - RISE_T) / TUBE_TAU);
}

// --- Geometry ---------------------------------------------------------------------------------

const geo = { S: 0, R: 0, cx: 0, cy: 0, oy: 0, dpr: 1 };
let staticLayer = null;
let puffSprite = null;
let cycle = null; // { t0 }
let clock0 = null;
const now = () => (clock0 === null ? 0 : performance.now() / 1000 - clock0);

function layout() {
  const box = wrapEl.getBoundingClientRect();
  const S = Math.max(160, box.width);
  // The canvas box reaches above the gauge so the steam plume has headroom; the drawing
  // coordinates stay anchored to the gauge square via a y offset.
  const oy = Math.round((window.innerHeight || 800) * 0.14);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  geo.S = S;
  geo.R = S * 0.385;
  geo.cx = S / 2;
  geo.cy = S / 2;
  geo.oy = oy;
  geo.dpr = dpr;
  canvas.width = Math.round(S * dpr);
  canvas.height = Math.round((S + oy) * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, oy * dpr);
  buildStatic();
  buildPuffSprite();
}

function brass(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#8a6a28');
  g.addColorStop(0.45, '#d9b25c');
  g.addColorStop(1, '#6e531e');
  return g;
}

function buildStatic() {
  const { S, R, cx, cy } = geo;
  staticLayer = document.createElement('canvas');
  staticLayer.width = Math.round(S * geo.dpr);
  staticLayer.height = Math.round(S * geo.dpr);
  const c = staticLayer.getContext('2d');
  c.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);

  // Bezel ring.
  c.beginPath();
  c.arc(cx, cy, R * 1.04, 0, Math.PI * 2);
  c.fillStyle = brass(c, cx - R, cy - R, cx + R, cy + R);
  c.fill();
  c.fillStyle = 'rgba(60,42,12,0.4)';
  for (let k = 0; k < 90; k++) {
    const a = (k / 90) * Math.PI * 2;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * R * 1.0, cy + Math.sin(a) * R * 1.0);
    c.lineTo(cx + Math.cos(a) * R * 1.04, cy + Math.sin(a) * R * 1.04);
    c.lineWidth = Math.max(1, R * 0.012);
    c.strokeStyle = 'rgba(60,42,12,0.35)';
    c.stroke();
  }

  // Dial band.
  c.beginPath();
  c.arc(cx, cy, R * 0.945, 0, Math.PI * 2);
  c.fillStyle = '#efe4cc';
  c.fill();
  c.beginPath();
  c.arc(cx, cy, R * 0.56, 0, Math.PI * 2);
  c.fillStyle = '#1f1712';
  c.fill();

  // Red arc from 7.2 bar to the end of the scale.
  c.beginPath();
  c.arc(cx, cy, R * 0.6, rad(135 + 27 * 7.2), rad(135 + 27 * 10));
  c.strokeStyle = '#a83520';
  c.lineWidth = R * 0.05;
  c.stroke();

  // Ticks and numerals.
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let k = 0; k <= 10; k += 0.5) {
    const a = rad(135 + 27 * k);
    const major = k % 1 === 0;
    const r0 = R * (major ? 0.82 : 0.86);
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9);
    c.strokeStyle = major ? '#2c2418' : 'rgba(44,36,24,0.55)';
    c.lineWidth = major ? Math.max(1.5, R * 0.011) : 1;
    c.stroke();
    if (major) {
      c.fillStyle = '#2c2418';
      c.font = `600 ${Math.round(R * 0.085)}px "Inter Var", Inter, sans-serif`;
      c.fillText(String(k), cx + Math.cos(a) * R * 0.74, cy + Math.sin(a) * R * 0.74);
    }
  }
  c.fillStyle = '#8a7448';
  c.font = `500 ${Math.round(R * 0.055)}px "Inter Var", Inter, sans-serif`;
  c.fillText('bar', cx, cy - R * 0.68);

  // Brushed case back, screws.
  const back = c.createRadialGradient(cx, cy, R * 0.05, cx, cy, R * 0.56);
  back.addColorStop(0, '#2a2016');
  back.addColorStop(1, '#171009');
  c.beginPath();
  c.arc(cx, cy, R * 0.56, 0, Math.PI * 2);
  c.fillStyle = back;
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.04)';
  for (let r = R * 0.12; r < R * 0.54; r += R * 0.06) {
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.stroke();
  }
  for (const a of [45, 135, 225, 315]) {
    const ar = rad(a);
    const sx = cx + Math.cos(ar) * R * 0.47;
    const sy = cy + Math.sin(ar) * R * 0.47;
    c.beginPath();
    c.arc(sx, sy, R * 0.028, 0, Math.PI * 2);
    c.fillStyle = '#0e0a06';
    c.fill();
    c.strokeStyle = 'rgba(214,178,92,0.4)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(sx - R * 0.018, sy);
    c.lineTo(sx + R * 0.018, sy);
    c.stroke();
  }

  // Annular slot the crank block rides in.
  c.beginPath();
  c.arc(cx, cy, R * 0.16, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(0,0,0,0.55)';
  c.lineWidth = R * 0.035;
  c.stroke();
  c.beginPath();
  c.arc(cx, cy, R * 0.16 + R * 0.02, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(255,255,255,0.05)';
  c.lineWidth = 1;
  c.stroke();

  // Inlet boss where the tube's fixed end sits.
  const bx = cx - R * 0.2;
  const by = cy + R * 0.473;
  c.beginPath();
  c.arc(bx, by, R * 0.055, 0, Math.PI * 2);
  c.fillStyle = brass(c, bx - R * 0.05, by, bx + R * 0.05, by);
  c.fill();
  c.strokeStyle = 'rgba(40,26,6,0.7)';
  c.lineWidth = 1.5;
  c.stroke();

  // Relief valve body on the upper-left shoulder of the case, mouth pointing out at 225 deg
  // so the plume rises through clear sky instead of into the top of the frame.
  c.save();
  c.translate(cx, cy);
  c.rotate(rad(225));
  c.fillStyle = brass(c, R * 0.9, -R * 0.06, R * 1.12, R * 0.06);
  c.beginPath();
  c.roundRect(R * 0.955, -R * 0.05, R * 0.145, R * 0.1, R * 0.02);
  c.fill();
  c.strokeStyle = 'rgba(40,26,6,0.7)';
  c.lineWidth = 1.5;
  c.stroke();
  c.beginPath();
  c.roundRect(R * 1.088, -R * 0.062, R * 0.032, R * 0.124, R * 0.012);
  c.fillStyle = brass(c, R * 1.08, -R * 0.07, R * 1.14, R * 0.07);
  c.fill();
  c.stroke();
  c.restore();

  // Feed pipe along the bottom of the case, from the pump to the inlet boss.
  const px = cx + R * 0.648;
  const py = cy + R * 0.926;
  c.beginPath();
  c.moveTo(px, py - R * 0.05);
  c.quadraticCurveTo(cx + R * 0.1, cy + R * 1.1, bx + R * 0.04, by + R * 0.02);
  c.strokeStyle = '#6e531e';
  c.lineWidth = R * 0.045;
  c.stroke();
  c.strokeStyle = '#c9963a';
  c.lineWidth = R * 0.022;
  c.stroke();

  // Pump body.
  c.save();
  c.translate(px, py);
  c.rotate(rad(35));
  c.fillStyle = brass(c, -R * 0.12, -R * 0.09, R * 0.12, R * 0.09);
  c.beginPath();
  c.roundRect(-R * 0.14, -R * 0.085, R * 0.28, R * 0.17, R * 0.03);
  c.fill();
  c.strokeStyle = 'rgba(40,26,6,0.7)';
  c.lineWidth = 1.5;
  c.stroke();
  c.restore();
}

function buildPuffSprite() {
  const s = 128;
  puffSprite = document.createElement('canvas');
  puffSprite.width = s;
  puffSprite.height = s;
  const c = puffSprite.getContext('2d');
  const g = c.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(250,246,238,0.95)');
  g.addColorStop(0.35, 'rgba(240,234,222,0.55)');
  g.addColorStop(0.7, 'rgba(228,222,210,0.16)');
  g.addColorStop(1, 'rgba(228,222,210,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, s, s);
}

// --- Mechanism --------------------------------------------------------------------------------

function mechanism(t) {
  const { R, cx, cy } = geo;
  const ct = cycle ? t - cycle.t0 : -1;
  const pressure = cycle ? pressureAt(ct) : P0;
  const te = cycle ? tubeAt(ct) : 0;

  // The flattened brass C-tube: fixed end on the inlet boss. As pressure builds the arc's
  // centre walks up-right, its radius grows from 0.22R to 0.61R and its span opens from
  // 205 deg to 65 deg, so the free end sweeps ~80 px while the tube reads first as a tight
  // C and then as nearly straight. ~14 px thick at capture size so it holds at card size.
  const B = { x: cx - R * 0.2, y: cy + R * 0.473 };
  const Cx = cx + R * (-0.26 + 0.32 * te);
  const Cy = cy + R * (0.26 - 0.34 * te);
  const Rt = Math.hypot(B.x - Cx, B.y - Cy);
  const a0 = Math.atan2(B.y - Cy, B.x - Cx);
  const a1 = a0 + rad(205 - 140 * te);
  const strokeArc = (color, w) => {
    ctx.beginPath();
    ctx.arc(Cx, Cy, Rt, a0, a1);
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.stroke();
  };
  strokeArc('#6b4f1c', R * 0.062);
  strokeArc('#c9963a', R * 0.04);
  strokeArc('#eed38c', R * 0.014);
  const tip = { x: Cx + Rt * Math.cos(a1), y: Cy + Rt * Math.sin(a1) };

  // Toothed sector pivoted right of the pinion. Its stud rides on the toothed edge, and the
  // whole sector — counterweight crank lever included — swings 30 deg with the tube.
  const Sp = { x: cx + R * 0.36, y: cy + R * 0.18 };
  const studA = rad(193.3 - 40 * te);
  const Q = { x: Sp.x + R * 0.3 * Math.cos(studA), y: Sp.y + R * 0.3 * Math.sin(studA) };

  // Tie rod with a knuckle joint at its middle, tube tip to sector stud.
  const mid = { x: (tip.x + Q.x) / 2, y: (tip.y + Q.y) / 2 };
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(mid.x, mid.y);
  ctx.lineTo(Q.x, Q.y);
  ctx.strokeStyle = '#3a332a';
  ctx.lineWidth = R * 0.03;
  ctx.stroke();
  ctx.strokeStyle = '#a9adb4';
  ctx.lineWidth = R * 0.016;
  ctx.stroke();
  for (const p of [tip, mid, Q]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, R * 0.02, 0, Math.PI * 2);
    ctx.fillStyle = '#c9963a';
    ctx.fill();
  }

  // Sector body: fan with teeth on the outer edge meshing under the crank disc, plus the
  // counterweight crank lever opposite the stud.
  ctx.beginPath();
  ctx.moveTo(Sp.x, Sp.y);
  ctx.arc(Sp.x, Sp.y, R * 0.3, studA - rad(33), studA + rad(33));
  ctx.closePath();
  ctx.fillStyle = '#4a3a1e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,178,92,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#c9963a';
  ctx.lineWidth = Math.max(1.5, R * 0.008);
  for (let k = -4; k <= 4; k++) {
    const a = studA + k * rad(7);
    ctx.beginPath();
    ctx.moveTo(Sp.x + Math.cos(a) * R * 0.295, Sp.y + Math.sin(a) * R * 0.295);
    ctx.lineTo(Sp.x + Math.cos(a) * R * 0.335, Sp.y + Math.sin(a) * R * 0.335);
    ctx.stroke();
  }
  const cwA = studA + Math.PI;
  const cw = { x: Sp.x + Math.cos(cwA) * R * 0.15, y: Sp.y + Math.sin(cwA) * R * 0.15 };
  ctx.beginPath();
  ctx.moveTo(Sp.x, Sp.y);
  ctx.lineTo(cw.x, cw.y);
  ctx.strokeStyle = '#8a6a28';
  ctx.lineWidth = R * 0.02;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cw.x, cw.y, R * 0.028, 0, Math.PI * 2);
  ctx.fillStyle = '#c9963a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(Sp.x, Sp.y, R * 0.022, 0, Math.PI * 2);
  ctx.fillStyle = '#d9b25c';
  ctx.fill();

  // Crank block on the annular slot, keyed to the needle.
  const needleDeg = 135 + 27 * pressure;
  const needle = rad(needleDeg);
  const pin = needle + rad(135);
  const block = { x: cx + R * 0.16 * Math.cos(pin), y: cy + R * 0.16 * Math.sin(pin) };

  // Crank disc and block.
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.19, 0, Math.PI * 2);
  ctx.fillStyle = '#241b12';
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,178,92,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  ctx.translate(block.x, block.y);
  ctx.rotate(pin);
  ctx.fillStyle = '#c9963a';
  ctx.beginPath();
  ctx.roundRect(-R * 0.04, -R * 0.04, R * 0.08, R * 0.08, R * 0.015);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,26,6,0.7)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Needle over everything in the case back.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(needle);
  ctx.beginPath();
  ctx.moveTo(R * 0.62, 0);
  ctx.lineTo(0, R * 0.016);
  ctx.lineTo(-R * 0.16, R * 0.026);
  ctx.lineTo(-R * 0.16, -R * 0.026);
  ctx.lineTo(0, -R * 0.016);
  ctx.closePath();
  ctx.fillStyle = '#b03a24';
  ctx.fill();
  ctx.strokeStyle = '#71220f';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-R * 0.13, 0, R * 0.03, 0, Math.PI * 2);
  ctx.fillStyle = '#b03a24';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.085, 0, Math.PI * 2);
  ctx.fillStyle = brass(ctx, cx - R * 0.08, cy, cx + R * 0.08, cy);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,26,6,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.02, 0, Math.PI * 2);
  ctx.fillStyle = '#171009';
  ctx.fill();

  return pressure;
}

function drawValveAndPump(t) {
  const { R, cx, cy } = geo;
  const ct = cycle ? t - cycle.t0 : -1;

  // Relief lever: pops open at the trip, swings closed after the plume dies.
  let open = 0;
  if (cycle) {
    const o = clamp((ct - tripT) / 0.12, 0, 1);
    const cl = clamp((ct - tripT - PUFF_WINDOW - 0.15) / 0.3, 0, 1);
    open = easeOutCubic(o) * (1 - easeOutCubic(cl));
  }
  const va = rad(225);
  ctx.save();
  ctx.translate(cx + Math.cos(va) * R * 0.98, cy + Math.sin(va) * R * 0.98);
  ctx.rotate(rad(315) - rad(53) * open);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(R * 0.16, 0);
  ctx.strokeStyle = '#d9b25c';
  ctx.lineWidth = R * 0.022;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(R * 0.16, 0, R * 0.028, 0, Math.PI * 2);
  ctx.fillStyle = '#a83520';
  ctx.fill();
  ctx.restore();

  // Pump lever strokes while the pressure rises, is held at the bottom of its stroke through
  // the peak, and springs back while the gauge vents — so each stop shows its own handle pose.
  let swing = 0;
  if (cycle) {
    if (ct < tripT) {
      swing = Math.abs(Math.sin((ct / RISE_T) * 2.6 * Math.PI));
    } else {
      const back = clamp((ct - tripT - 0.35) / 0.55, 0, 1);
      swing = 0.9 * (1 - easeOutCubic(back));
    }
  }
  const px = cx + R * 0.648;
  const py = cy + R * 0.926;
  ctx.save();
  ctx.translate(px - R * 0.1, py - R * 0.05);
  ctx.rotate(-1.9 + 0.6 * swing);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(R * 0.2, 0);
  ctx.strokeStyle = '#d9b25c';
  ctx.lineWidth = R * 0.024;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(R * 0.2, 0, R * 0.032, 0, Math.PI * 2);
  ctx.fillStyle = '#1f1712';
  ctx.fill();
  ctx.strokeStyle = '#c9963a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawSteam(t) {
  const { R, cx, cy } = geo;
  const ct = cycle ? t - cycle.t0 : -1;
  if (ct < tripT) return;
  const s = ct - tripT;
  const fade = clamp(1 - (s - PUFF_WINDOW) / 0.45, 0, 1);
  if (fade <= 0) return;

  // A continuous plume: a column of soft blobs jetting up and 15 deg left of the valve mouth.
  // It blasts to full height in ~0.18 s (the first jet), then keeps widening as it vents.
  const mx = cx - R * 0.778;
  const my = cy - R * 0.778;
  const ux = -0.259;
  const uy = -0.966; // along the jet
  const vx = 0.966;
  const vy = -0.259; // across the jet
  const blast = clamp(s / 0.18, 0, 1);
  const h = (55 + 120 * easeOutQuart(blast) + 14 * clamp((s - 0.18) / 0.6, 0, 1)) * fade;
  const w = (58 + 58 * clamp(s / 0.9, 0, 1)) * fade;
  const N = 16;
  for (let k = 0; k < N; k++) {
    const f = k / (N - 1);
    const along = f * h;
    const sway = Math.sin(t * 5.2 + k * 1.93) * w * 0.16 * f + Math.sin(t * 3.1 + k * 0.71) * 5 * f;
    const size = w * (0.45 + 0.8 * f) * (0.85 + 0.22 * Math.sin(t * 6.3 + k * 2.4));
    const x = mx + ux * along + vx * sway;
    const y = my + uy * along + vy * sway;
    ctx.globalAlpha = Math.pow(1 - f, 1.6) * 0.9 * fade * Math.min(1, blast * 3);
    ctx.drawImage(puffSprite, x - size / 2, y - size / 2, size, size);
  }
  const core = w * 0.62 * fade;
  ctx.globalAlpha = 0.95 * fade;
  ctx.drawImage(puffSprite, mx - core, my - core - 6, core * 2, core * 2);
  ctx.globalAlpha = 1;
}

// --- Loop -------------------------------------------------------------------------------------

function frame(ts) {
  if (clock0 === null) clock0 = ts / 1000;
  const t = ts / 1000 - clock0;
  const { S } = geo;

  ctx.clearRect(0, -geo.oy, S, S + geo.oy);
  if (staticLayer) ctx.drawImage(staticLayer, 0, 0, S, S);
  const pressure = mechanism(t);
  drawValveAndPump(t);
  drawSteam(t);

  const value = pressure.toFixed(1);
  if (elPressure.textContent !== value) elPressure.textContent = value;
  const ct = cycle ? t - cycle.t0 : -1;
  let state = 'standing by';
  if (cycle) {
    if (ct < tripT) state = 'pumping — tube straightening';
    else if (ct < tripT + 0.35) state = 'peak — relief open';
    else if (ct < tripT + PUFF_WINDOW) state = 'relief open — venting';
    else if (ct < tripT + PUFF_WINDOW + 0.8) state = 'settling';
  }
  if (elState.textContent !== state) elState.textContent = state;

  requestAnimationFrame(frame);
}

wrapEl.addEventListener('click', () => {
  const t = now();
  if (cycle && t - cycle.t0 < tripT + PUFF_WINDOW + 0.6) return;
  cycle = { t0: t };
});

document.fonts.ready.then(layout);
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
