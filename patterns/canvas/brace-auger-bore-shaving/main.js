/**
 * Brace and auger. A brace bores dry oak: the crank knob sweeps its orbit, the screw
 * lead pulls the bit in, and a tight shaving climbs the flute into a corkscrew that
 * hangs at the bore mouth, breaks free and falls to the bench beside the clean bore.
 * The whole scene is a pure function of the loop clock, so it warms up, holds its
 * finished state and loops without kept state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 11.0;      // seconds of the full cycle
const FADE = 0.8;       // seconds of the fade back to the first frame
const BITE = 1.4;       // seconds when the screw lead bites
const BORE_END = 5.2;   // seconds when the bore reaches depth
const LIFT_AT = 5.8;    // seconds when the brace starts to lift
const LIFT_END = 6.5;   // seconds when the bit clears the mouth
const BREAK_AT = 6.5;   // seconds when the corkscrew breaks free
const CURL_FALL = 1.1;  // seconds the free corkscrew takes to the bench
const DEPTH_MAX = 70;   // depth of the bore, in design pixels
const REV_PER_S = 2.4;  // crank speed while boring
const MM_PER_PX = 0.66; // readout scale for the depth chip
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const srand = (k) => {
  const x = Math.sin(k * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};

function depthAt(t) {
  return DEPTH_MAX * clamp((t - BITE) / (BORE_END - BITE), 0, 1);
}

function liftAt(t) {
  const q = clamp((t - LIFT_AT) / (LIFT_END - LIFT_AT), 0, 1);
  return 96 * q * q * (3 - 2 * q);
}

function carriageAt(t) { // how far the whole brace has travelled from its poised height
  return depthAt(t) - liftAt(t);
}

const SWING_A = BITE;
const SWING_B = BORE_END;
const RISE = 0.35;
const TH0 = 0.5;

function crankRevs(t) { // exact integral of the crank speed, in revolutions
  if (t <= SWING_A) return 0;
  if (t >= SWING_B) return REV_PER_S * (SWING_B - SWING_A - RISE);
  const up = Math.min(t - SWING_A, RISE);
  const riseInt = up / 2 - (RISE / (2 * Math.PI)) * Math.sin((Math.PI * up) / RISE);
  const mid = clamp(t - SWING_A - RISE, 0, SWING_B - SWING_A - 2 * RISE);
  const x = clamp(t - (SWING_A + (SWING_B - SWING_A) - RISE), 0, RISE);
  const fallInt = x / 2 + (RISE / (2 * Math.PI)) * Math.sin((Math.PI * x) / RISE);
  return REV_PER_S * (riseInt + mid + fallInt);
}

function crankAngle(t) {
  return TH0 + Math.PI * 2 * crankRevs(t);
}

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const panel = document.querySelector('.copy');
const depthEl = document.querySelector('[data-depth]');
const turnsEl = document.querySelector('[data-turns]');

let W = 0;
let H = 0;
const S = { s: 1, cx: 0, cy: 0 };

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const box = panel.getBoundingClientRect();
  const side = W > 760;
  const fx0 = side ? box.right + 44 : 14;
  const fy0 = side ? 20 : box.bottom + 14;
  const fw = Math.max(120, W - fx0 - 20);
  const fh = Math.max(120, H - fy0 - 18);
  S.s = clamp(Math.min(fw / 660, fh / 710), 0.1, 1.05);
  S.cx = fx0 + fw / 2;
  S.cy = fy0 + fh * 0.57;
}

function roundRect(x, y, w, h, r) {
  const rr = Math.max(1, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w), Math.max(2, h), rr);
  ctx.fill();
  ctx.stroke();
}

function strokePts(pts, width, colour) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function helixPts(bx, by, len, r, phase, a2, n) { // corkscrew around an axis at angle a2
  const dx = Math.cos(a2);
  const dy = Math.sin(a2);
  const px = -dy;
  const py = dx;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const c = (i / n) * len;
    const off = r * (0.55 + 0.45 * (i / n)) * Math.cos(phase + (i / n) * len * 0.32);
    pts.push([bx + dx * c + px * off, by + dy * c + py * off]);
  }
  return pts;
}

function drawCurl(pts, s, alpha) {
  const keep = ctx.globalAlpha;
  ctx.globalAlpha = keep * alpha;
  strokePts(pts, 7.5 * s, '#e8c47c');
  strokePts(pts, 2.4 * s, '#f6e2ae');
  ctx.globalAlpha = keep;
}

function drawBit(tipY, bitTop, bitX, s, withLead) {
  ctx.beginPath();
  ctx.moveTo(bitX - 8 * s, bitTop);
  ctx.lineTo(bitX + 8 * s, bitTop);
  ctx.lineTo(bitX + 5.5 * s, tipY - 20 * s);
  ctx.lineTo(bitX - 5.5 * s, tipY - 20 * s);
  ctx.closePath();
  ctx.fillStyle = '#9aa4ae';
  ctx.fill();
  ctx.strokeStyle = '#57616b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(60, 70, 80, 0.5)';
  ctx.lineWidth = 2.5 * s;
  for (let y = bitTop + 10 * s; y < tipY - 24 * s; y += 30 * s) {
    ctx.beginPath();
    ctx.moveTo(bitX - 9 * s, y);
    ctx.lineTo(bitX + 9 * s, y + 20 * s);
    ctx.stroke();
  }
  ctx.restore();
  if (!withLead) return;
  ctx.beginPath();
  ctx.moveTo(bitX - 5.5 * s, tipY - 20 * s);
  ctx.lineTo(bitX, tipY);
  ctx.lineTo(bitX + 5.5 * s, tipY - 20 * s);
  ctx.closePath();
  ctx.fillStyle = '#7c8792';
  ctx.fill();
  ctx.strokeStyle = '#4a535d';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(bitX, tipY - 6 * s - i * 6 * s, Math.max(1, 7 - i * 1.8) * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBlockAndHole(t, s, bx, bT, bitX) {
  const F1 = bx - 210 * s;
  const F2 = bx + 210 * s;
  const dpx = 30 * s;
  const dpy = -42 * s;
  const BH = 200 * s;
  // front face
  ctx.beginPath();
  ctx.moveTo(F1, bT);
  ctx.lineTo(F2, bT);
  ctx.lineTo(F2, bT + BH);
  ctx.lineTo(F1, bT + BH);
  ctx.closePath();
  ctx.fillStyle = '#b08050';
  ctx.fill();
  ctx.strokeStyle = '#6b4526';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // grain
  ctx.strokeStyle = 'rgba(122, 84, 44, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = bT + 32 * s + i * 34 * s;
    ctx.beginPath();
    ctx.moveTo(F1 + 12 * s, y);
    for (let j = 1; j <= 6; j++) {
      ctx.lineTo(F1 + 12 * s + (j * (F2 - F1 - 24 * s)) / 6, y + Math.sin(i * 2.1 + j * 1.3) * 4 * s);
    }
    ctx.stroke();
  }
  const keepA = ctx.globalAlpha;
  ctx.globalAlpha = keepA * 0.5;
  ctx.strokeStyle = '#9a6a3c';
  for (let i = 0; i < 7; i++) {
    const x = F1 + 34 * s + srand(i * 3.3) * (F2 - F1 - 68 * s);
    const y = bT + 26 * s + srand(i * 7.1) * (BH - 52 * s);
    ctx.beginPath();
    ctx.arc(x, y, 7 * s, -0.6, 0.6);
    ctx.stroke();
  }
  ctx.globalAlpha = keepA;
  // top face
  ctx.beginPath();
  ctx.moveTo(F1, bT);
  ctx.lineTo(F1 + dpx, bT + dpy);
  ctx.lineTo(F2 + dpx, bT + dpy);
  ctx.lineTo(F2, bT);
  ctx.closePath();
  ctx.fillStyle = '#c99e6a';
  ctx.fill();
  ctx.strokeStyle = '#6b4526';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150, 105, 60, 0.6)';
  ctx.lineWidth = 1.8;
  for (const f of [0.32, 0.64]) {
    ctx.beginPath();
    ctx.moveTo(F1 + 24 * s, bT + dpy * f);
    ctx.quadraticCurveTo((F1 + F2) / 2 + dpx * 0.5, bT + dpy * f - 6 * s, F2 - 4 * s, bT + dpy * f);
    ctx.stroke();
  }
  // the bore mouth: the oak stays pristine until the screw bites
  if (depthAt(t) <= 2 && liftAt(t) <= 0) return;
  const hy = bT - 21 * s;
  ctx.fillStyle = '#2a1a0e';
  ctx.beginPath();
  ctx.ellipse(bitX, hy, 20 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#170d06';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (liftAt(t) > 4) {
    ctx.fillStyle = '#1a0f05';
    ctx.beginPath();
    ctx.ellipse(bitX, hy + 1 * s, 14 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBrace(t, s, bx, bT) {
  const car = carriageAt(t) * s;
  const tipY0 = bT - 22 * s;
  const bitX = bx - 40 * s;
  const bitTop = tipY0 + car - 150 * s;
  const collarY = bitTop - 22 * s;
  const crankY = collarY - 100 * s;
  const headY = crankY - 100 * s;
  const theta = crankAngle(t);
  const front = Math.cos(theta) >= 0;
  const crank = () => {
    ctx.setLineDash([7 * s, 8 * s]);
    ctx.strokeStyle = 'rgba(190, 200, 210, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(bitX, crankY, 128 * s, 30 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 1; i <= 2; i++) {
      const ta = theta - i * 0.33;
      const keep = ctx.globalAlpha;
      ctx.globalAlpha = keep * (0.5 / i);
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.arc(bitX + 128 * s * Math.sin(ta), crankY - 30 * s * Math.cos(ta), 4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = keep;
    }
    const kx = bitX + 128 * s * Math.sin(theta);
    const ky = crankY - 30 * s * Math.cos(theta);
    if (Math.abs(Math.sin(theta)) > 0.18) {
      strokePts([[bitX, crankY], [kx, ky]], 12 * s, '#4a535d');
      strokePts([[bitX, crankY], [kx, ky]], 8 * s, '#aeb8c2');
    }
    ctx.fillStyle = '#4a535d';
    ctx.beginPath();
    ctx.arc(bitX, crankY, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    const sc = 1 + 0.18 * Math.cos(theta);
    ctx.fillStyle = '#d2a04a';
    ctx.beginPath();
    ctx.arc(kx, ky, 19 * s * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6420';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#eec87e';
    ctx.beginPath();
    ctx.arc(kx - 5 * s * sc, ky - 5 * s * sc, 5.5 * s * sc, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.fillStyle = '#57616b';
  ctx.strokeStyle = '#454e57';
  ctx.lineWidth = 2;
  roundRect(bitX - 9 * s, headY - 4 * s, 18 * s, 32 * s, 4 * s);
  ctx.fillStyle = '#4a3524';
  ctx.beginPath();
  ctx.arc(bitX, headY - 12 * s, 22 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2e2115';
  ctx.stroke();
  ctx.fillStyle = '#6b4e33';
  ctx.beginPath();
  ctx.arc(bitX - 7 * s, headY - 19 * s, 7 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'round';
  for (const m of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(bitX + m * 16 * s, headY + 16 * s);
    ctx.bezierCurveTo(bitX + m * 110 * s, crankY - 30 * s, bitX + m * 80 * s, collarY - 50 * s, bitX + m * 22 * s, collarY + 6 * s);
    ctx.lineWidth = 15 * s;
    ctx.strokeStyle = '#57616b';
    ctx.stroke();
    ctx.lineWidth = 8 * s;
    ctx.strokeStyle = '#9aa4ae';
    ctx.stroke();
  }
  if (!front) crank();
  ctx.fillStyle = '#6e7883';
  ctx.strokeStyle = '#454e57';
  ctx.lineWidth = 2;
  roundRect(bitX - 26 * s, collarY, 52 * s, 22 * s, 5 * s);
  if (front) crank();
}

function draw(t, fade) {
  const s = S.s;
  const bx = S.cx;
  const bT = S.cy + 30 * s;
  const benchY = bT + 200 * s;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#14171b';
  ctx.fillRect(0, 0, W, H);
  const floorY = benchY + 52 * s;
  ctx.fillStyle = '#101317';
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.strokeStyle = '#232a31';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.03, floorY);
  ctx.lineTo(W * 0.98, floorY);
  ctx.stroke();
  const keepA = ctx.globalAlpha;
  ctx.globalAlpha = fade * 0.35;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(bx + 20 * s, floorY + 4 * s, 360 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = fade;
  // bench slab
  ctx.fillStyle = '#3e2e1f';
  roundRect(bx - 300 * s, benchY, 630 * s, 24 * s, 5 * s);
  ctx.fillStyle = '#5a452c';
  ctx.fillRect(bx - 300 * s, benchY, 630 * s, 3 * s);
  const tipY0 = bT - 22 * s;
  const bitX = bx - 40 * s;
  const tipY = tipY0 + carriageAt(t) * s;
  const bitTop = tipY - 150 * s;
  drawBit(tipY, bitTop, bitX, s, true);
  drawBlockAndHole(t, s, bx, bT, bitX);
  if (tipY > bT - 30 * s) drawBit(Math.min(tipY, bT - 19 * s), bitTop, bitX, s, false);
  // the corkscrew shaving
  const mouthY = bT - 21 * s;
  const d = depthAt(t);
  if (t < BREAK_AT) {
    if (d > 3) {
      const len = (44 + d * 1.15) * s;
      drawCurl(helixPts(bitX, mouthY, len, 19 * s, crankAngle(t) * 0.55, -Math.PI / 2, 30), s, 1);
    }
  } else {
    const e = clamp((t - BREAK_AT) / CURL_FALL, 0, 1);
    const ee = e * e * (3 - 2 * e);
    const x = bitX + 300 * s * ee;
    const y = mouthY + (benchY - 18 * s - mouthY) * ee;
    const a2 = -Math.PI / 2 + 1.5 * ee + Math.sin(e * 9) * (1 - e) * 0.12;
    drawCurl(helixPts(x, y, 124 * s, 19 * s, 2.2, a2, 30), s, 1);
  }
  // small curls already dropped from earlier turns
  const small = [
    [3.4, -270, benchY - 9 * s],
    [4.8, -200, benchY - 10 * s],
  ];
  for (const [born, xo, yo] of small) {
    if (t > born) drawCurl(helixPts(bx + xo * s, yo, 50 * s, 10 * s, 1.5, 0.08, 14), s, clamp((t - born) / 0.25, 0, 1));
  }
  drawBrace(t, s, bx, bT);
  ctx.globalAlpha = keepA;
}

layout();
window.addEventListener('resize', layout);

let startOk = false;
let t0 = null;
document.fonts.ready.then(() => {
  startOk = true;
  layout();
});

function frame(now) {
  if (startOk && t0 === null) t0 = now;
  const t = t0 === null ? 0 : Math.max(0, (now - t0) / 1000);
  const tt = t % LOOP;
  const fade = tt > LOOP - FADE ? clamp(1 - (tt - (LOOP - FADE)) / FADE, 0, 1) : 1;
  draw(tt, fade);
  if (depthEl) depthEl.textContent = `${Math.round(depthAt(tt) * MM_PER_PX)}`;
  if (turnsEl) turnsEl.textContent = crankRevs(tt).toFixed(1);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
