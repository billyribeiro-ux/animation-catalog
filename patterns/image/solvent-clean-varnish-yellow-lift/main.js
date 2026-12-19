/**
 * Solvent cleaning of a varnished print, driven by one loop clock. A swab rolls a serpentine
 * path across the plate, erasing the amber varnish layer directly (destination-out) as it
 * goes; freshly cleaned swaths keep a wet sheen while they dry. The erase state, the swab,
 * the sheen and the readout chips all come from the same clock, so they can never disagree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CLEAN_START = 1.5; // s into the loop when the swab touches the plate
const CLEAN_SPAN = 2.85; // s the swab works
const HOLD = 3.25; // s the restored plate holds at rest
const REAGE_SPAN = 1.1; // s the plate re-ambers before the next pass
const LOOP = CLEAN_START + CLEAN_SPAN + HOLD + REAGE_SPAN;
const TRAIL_RADIUS = 27; // px, radius of a wet sheen mark
const ERASE_RADIUS = 56; // px, minimum half-width of the cleaned swath; layout widens it to bridge the row gap and reach the margins
const SHEEN_LIFE = 2.1; // s a cleaned swath keeps its wet sheen
const VEIL_ALPHA = 0.76; // strength of the ambered varnish
const ROWS = 5; // swab passes down the plate
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pctEl = document.querySelector('[data-pct]');
const stateEl = document.querySelector('[data-state]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let plate = { x: 0, y: 0, w: 100, h: 100 };
let paint = { x: 0, y: 0, w: 80, h: 80 };
let painting = null;
let varnishPristine = null;
let varnishLive = null;
let varnishLiveCtx = null;
let eraseSprite = null;
let eraseR = ERASE_RADIUS; // effective swath half-width, scaled to the plate in layout()
let sheenSprite = null;
let path = { pts: [], segs: [], len: 1 };
let stamps = [];
let lastS = 0;
let prevT = 0;
let t0 = 0;
let started = false;
let pctText = '';
let stateText = '';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth01 = (x) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w * DPR));
  c.height = Math.max(2, Math.round(h * DPR));
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  return [c, g];
}

function radialSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/* A cleaning swath must lift the veil completely, so the erase stamp is a disc that stays
   solid to its edge: a feathered rim would leave amber surviving between the swab's rows. */
function solidDiscSprite(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,1)';
  g.beginPath();
  g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  g.fill();
  return c;
}

function ridge(g, pw, baseY, amp, freq, seed) {
  g.beginPath();
  g.moveTo(0, baseY + amp);
  g.lineTo(0, baseY - amp * (0.5 + 0.5 * Math.sin(seed)));
  for (let x = 8; x <= pw + 8; x += 8) {
    const u = x / pw;
    const y = baseY - amp * (0.5 + 0.32 * Math.sin(u * freq * Math.PI * 2 + seed) + 0.18 * Math.sin(u * freq * 3.7 * Math.PI + seed * 2.3));
    g.lineTo(Math.min(x, pw), Math.max(baseY - amp * 1.2, y));
  }
  g.lineTo(pw, baseY + amp);
  g.closePath();
  g.fill();
}

/* The restored print: a flat-colour gouache harbour at dusk, deliberately vivid so the
   ambered and cleaned states read apart at a glance. */
function buildPainting(pw, ph) {
  const [c, g] = makeCanvas(pw, ph);
  const horizon = ph * 0.52;

  const bands = ['#1d6fb8', '#7b4fc9', '#e05580', '#f5823b', '#ffc94d'];
  const edges = [0, 0.22, 0.45, 0.68, 0.86, 1];
  for (let i = 0; i < bands.length; i++) {
    g.fillStyle = bands[i];
    g.fillRect(0, horizon * edges[i], pw, horizon * (edges[i + 1] - edges[i]) + 1);
  }

  const sx = pw * 0.63;
  const sy = ph * 0.33;
  g.fillStyle = '#ffdf7e';
  g.beginPath();
  g.arc(sx, sy, ph * 0.075, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fff6cf';
  g.beginPath();
  g.arc(sx, sy, ph * 0.048, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = '#ffd489';
  g.beginPath();
  g.roundRect(pw * 0.12, ph * 0.14, pw * 0.26, ph * 0.028, ph * 0.014);
  g.fill();
  g.beginPath();
  g.roundRect(pw * 0.52, ph * 0.09, pw * 0.3, ph * 0.022, ph * 0.011);
  g.fill();
  g.fillStyle = '#ff9e66';
  g.beginPath();
  g.roundRect(pw * 0.3, ph * 0.24, pw * 0.18, ph * 0.02, ph * 0.01);
  g.fill();

  g.fillStyle = '#3c58ae';
  ridge(g, pw, horizon, ph * 0.11, 0.62, 3.1);
  g.fillStyle = '#252e78';
  ridge(g, pw, horizon, ph * 0.16, 1.4, 5.3);

  const seaBands = ['#ff9a45', '#e26a83', '#7a55b8', '#1f2f8f'];
  const seaEdges = [0, 0.18, 0.42, 0.7];
  for (let i = 0; i < seaBands.length; i++) {
    const y0 = horizon + (ph - horizon) * seaEdges[i];
    const y1 = i < 3 ? horizon + (ph - horizon) * seaEdges[i + 1] : ph;
    g.fillStyle = seaBands[i];
    g.fillRect(0, y0, pw, y1 - y0 + 1);
  }

  g.fillStyle = '#ffe9a3';
  for (let i = 0; i < 30; i++) {
    const fy = horizon + 8 + (ph - horizon - 16) * (i / 29);
    const spread = 6 + (i / 29) * 54;
    const wob = Math.sin(i * 1.7) * spread * 0.45;
    const ww = 26 + (i / 29) * 80;
    g.fillRect(sx - ww / 2 + wob, fy, ww, 3);
  }

  const bx = pw * 0.3;
  const by = ph * 0.8;
  g.fillStyle = 'rgba(16,24,44,0.5)';
  g.beginPath();
  g.ellipse(bx, by + 6, 44, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#141c3f';
  g.beginPath();
  g.moveTo(bx - 34, by);
  g.quadraticCurveTo(bx, by + 16, bx + 34, by);
  g.lineTo(bx + 26, by - 7);
  g.lineTo(bx - 26, by - 7);
  g.closePath();
  g.fill();
  g.strokeStyle = '#141c3f';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(bx, by - 7);
  g.lineTo(bx, by - 92);
  g.stroke();
  g.fillStyle = '#fff4d8';
  g.beginPath();
  g.moveTo(bx + 3, by - 88);
  g.quadraticCurveTo(bx + 34, by - 52, bx + 6, by - 10);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(bx - 3, by - 84);
  g.quadraticCurveTo(bx - 26, by - 48, bx - 5, by - 10);
  g.closePath();
  g.fill();
  g.fillStyle = '#e2452e';
  g.fillRect(bx - 2, by - 98, 12, 7);

  g.font = `italic 400 ${Math.max(12, Math.round(ph * 0.035))}px 'Lora Var', serif`;
  g.fillStyle = 'rgba(250,240,214,0.9)';
  g.fillText('R. Marlow \u201962', pw * 0.72, ph * 0.965);
  return c;
}

/* The aged varnish: a deep amber ground, dark mottling, darkened edges and craquelure. */
function buildVarnish(pw, ph) {
  const [c, g] = makeCanvas(pw, ph);
  g.fillStyle = '#b07d2b';
  g.fillRect(0, 0, pw, ph);
  for (let i = 0; i < 34; i++) {
    const x = Math.random() * pw;
    const y = Math.random() * ph;
    const r = 34 + Math.random() * 100;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(96,64,14,0.3)');
    grad.addColorStop(1, 'rgba(96,64,14,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  let e = g.createLinearGradient(0, 0, 0, ph * 0.12);
  e.addColorStop(0, 'rgba(92,64,12,0.55)');
  e.addColorStop(1, 'rgba(92,64,12,0)');
  g.fillStyle = e;
  g.fillRect(0, 0, pw, ph * 0.12);
  e = g.createLinearGradient(0, ph, 0, ph * 0.88);
  e.addColorStop(0, 'rgba(92,64,12,0.55)');
  e.addColorStop(1, 'rgba(92,64,12,0)');
  g.fillStyle = e;
  g.fillRect(0, ph * 0.88, pw, ph * 0.12);
  e = g.createLinearGradient(0, 0, pw * 0.08, 0);
  e.addColorStop(0, 'rgba(92,64,12,0.45)');
  e.addColorStop(1, 'rgba(92,64,12,0)');
  g.fillStyle = e;
  g.fillRect(0, 0, pw * 0.08, ph);
  e = g.createLinearGradient(pw, 0, pw * 0.92, 0);
  e.addColorStop(0, 'rgba(92,64,12,0.45)');
  e.addColorStop(1, 'rgba(92,64,12,0)');
  g.fillStyle = e;
  g.fillRect(pw * 0.92, 0, pw * 0.08, ph);
  g.strokeStyle = 'rgba(74,52,10,0.2)';
  g.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    let x = Math.random() * pw;
    let y = Math.random() * ph;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 7; k++) {
      x += (Math.random() - 0.5) * 46;
      y += (Math.random() - 0.5) * 46;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return c;
}

function buildPath() {
  const pts = [];
  // Rows sweep close to the plate's sides and the gap between them stays under twice the
  // solid swath, so the rows and the turns carry the cleaning over the margins and corners;
  // the small padX keeps the edge itself inside the swath even midway between two passes.
  const padX = paint.w * 0.02;
  const l = paint.x + padX;
  const r = paint.x + paint.w - padX;
  const top = paint.y + paint.h * 0.06;
  const bottom = paint.y + paint.h * 0.94;
  for (let i = 0; i < ROWS; i++) {
    const y = top + ((bottom - top) * i) / (ROWS - 1);
    const from = i % 2 === 0 ? l : r;
    const to = i % 2 === 0 ? r : l;
    if (pts.length) {
      const last = pts[pts.length - 1];
      pts.push([last[0], y]);
      if (Math.abs(last[0] - from) > 0.5) pts.push([from, y]);
    } else {
      pts.push([from, y]);
    }
    pts.push([to, y]);
  }
  const segs = [];
  let len = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push(d);
    len += d;
  }
  path = { pts, segs, len: Math.max(1, len) };
}

function samplePath(s) {
  let rem = clamp01(s / path.len) * path.len;
  for (let i = 0; i < path.segs.length; i++) {
    if (rem <= path.segs[i] || i === path.segs.length - 1) {
      const f = path.segs[i] > 0.001 ? rem / path.segs[i] : 0;
      const a = path.pts[i];
      const b = path.pts[i + 1];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    rem -= path.segs[i];
  }
  return path.pts[path.pts.length - 1].slice();
}

function resetVarnish() {
  varnishLiveCtx.globalCompositeOperation = 'source-over';
  varnishLiveCtx.globalAlpha = 1;
  varnishLiveCtx.clearRect(0, 0, paint.w, paint.h);
  varnishLiveCtx.drawImage(varnishPristine, 0, 0, paint.w, paint.h);
}

function eraseAt(x, y) {
  // (x, y) are canvas coordinates; the live varnish canvas spans the paint area, so stamp
  // relative to its origin or every swath lands shifted down-right and misses the path.
  varnishLiveCtx.globalCompositeOperation = 'destination-out';
  varnishLiveCtx.drawImage(eraseSprite, x - paint.x - eraseR, y - paint.y - eraseR, eraseR * 2, eraseR * 2);
}

function drawSwab(x, y) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(10,8,5,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 11, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9a7a52';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 12, y - 12);
  ctx.lineTo(x + 62, y - 58);
  ctx.stroke();
  ctx.strokeStyle = '#665d52';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x + 7, y - 7);
  ctx.lineTo(x + 17, y - 17);
  ctx.stroke();
  ctx.fillStyle = '#f4efe3';
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,110,92,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 14, 0.4, 2.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - 3, y + 2, 8, 2.6, 4.6);
  ctx.stroke();
}

function swabPosition(t, p) {
  const cleanDone = CLEAN_START + CLEAN_SPAN;
  const startPoint = samplePath(0);
  const endPoint = samplePath(path.len);
  if (t < CLEAN_START - 0.45) return null;
  if (t < CLEAN_START) {
    const f = smooth01((t - (CLEAN_START - 0.45)) / 0.45);
    const ex = paint.x + paint.w + 110;
    const ey = startPoint[1] - 46;
    return [ex + (startPoint[0] - ex) * f, ey + (startPoint[1] - ey) * f];
  }
  if (t <= cleanDone + HOLD) return samplePath(p * path.len);
  if (t <= cleanDone + HOLD + 0.45) {
    const f = smooth01((t - cleanDone - HOLD) / 0.45);
    const ex = paint.x + paint.w + 110;
    const ey = endPoint[1] - 46;
    return [endPoint[0] + (ex - endPoint[0]) * f, endPoint[1] + (ey - endPoint[1]) * f];
  }
  return null;
}

function updateChips(p, reageT) {
  const pt = String(Math.round(p * 100)).padStart(3, '0') + '%';
  const st = reageT > 0 ? 're-aging' : p >= 1 ? 'restored' : p > 0.001 ? 'cleaning' : 'veil intact';
  if (pt !== pctText) {
    pctEl.textContent = pt;
    pctText = pt;
  }
  if (st !== stateText) {
    stateEl.textContent = st;
    stateText = st;
  }
}

function render(nowMs) {
  if (!painting || !eraseSprite) return;
  const t = started ? ((nowMs - t0) / 1000) % LOOP : 0;
  if (t + 0.001 < prevT) {
    resetVarnish();
    stamps = [];
    lastS = 0;
  }
  prevT = t;

  const cleanDone = CLEAN_START + CLEAN_SPAN;
  const p = t <= CLEAN_START ? 0 : t >= cleanDone ? 1 : (t - CLEAN_START) / CLEAN_SPAN;
  const reageT = t >= cleanDone + HOLD ? (t - cleanDone - HOLD) / REAGE_SPAN : 0;

  const s = p * path.len;
  if (s > lastS) {
    for (let ss = lastS + 26; ss < s; ss += 26) {
      const pt = samplePath(ss);
      stamps.push({ x: pt[0], y: pt[1], t });
      eraseAt(pt[0], pt[1]);
    }
    const end = samplePath(s);
    stamps.push({ x: end[0], y: end[1], t });
    eraseAt(end[0], end[1]);
    lastS = s;
    if (stamps.length > 300) stamps = stamps.filter((st) => t - st.t < SHEEN_LIFE + 0.4);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#26211a';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = 'rgba(8,6,3,0.55)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = '#efe7d5';
  ctx.beginPath();
  ctx.roundRect(plate.x, plate.y, plate.w, plate.h, 6);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(58,48,32,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(plate.x + 0.5, plate.y + 0.5, plate.w - 1, plate.h - 1, 6);
  ctx.stroke();

  ctx.drawImage(painting, paint.x, paint.y, paint.w, paint.h);

  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = reageT > 0 ? VEIL_ALPHA * smooth01(reageT) : VEIL_ALPHA;
  ctx.drawImage(reageT > 0 ? varnishPristine : varnishLive, paint.x, paint.y, paint.w, paint.h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  ctx.globalCompositeOperation = 'screen';
  for (const st of stamps) {
    const age = t - st.t;
    if (age < 0 || age > SHEEN_LIFE) continue;
    const k = 1 - age / SHEEN_LIFE;
    const r = TRAIL_RADIUS * (1.1 + 0.35 * (1 - k));
    ctx.globalAlpha = 0.05 + 0.15 * k * k; // a gloss, not a milky haze
    ctx.drawImage(sheenSprite, st.x - r, st.y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  const swab = swabPosition(t, p);
  if (swab) drawSwab(swab[0], swab[1]);

  updateChips(p, reageT);
}

function layout() {
  W = Math.max(360, hero.clientWidth);
  H = Math.max(280, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  plate = { x: W * 0.362, y: H * 0.112, w: W * 0.575, h: H * 0.775 };
  paint = {
    x: plate.x + 16,
    y: plate.y + 16,
    w: Math.max(80, plate.w - 32),
    h: Math.max(80, plate.h - 32),
  };
  painting = buildPainting(paint.w, paint.h);
  varnishPristine = buildVarnish(paint.w, paint.h);
  // Wide enough that neighbouring rows (gap = 0.22·paint.h) overlap and that the side edges
  // stay covered midway between two passes at x = padX: sqrt(padX² + (gap/2)²) < eraseR.
  eraseR = Math.max(ERASE_RADIUS, paint.h * 0.12, paint.w * 0.085);
  const live = makeCanvas(paint.w, paint.h);
  varnishLive = live[0];
  varnishLiveCtx = live[1];
  resetVarnish();
  buildPath();
  stamps = [];
  lastS = 0;
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);

document.fonts.ready.then(() => {
  eraseSprite = solidDiscSprite(128);
  sheenSprite = radialSprite(96, [[0, 'rgba(255,246,218,0.9)'], [0.45, 'rgba(255,238,198,0.38)'], [1, 'rgba(255,238,198,0)']]);
  layout();
  started = true;
  t0 = performance.now();
  render(t0);
  requestAnimationFrame(frame);
});
