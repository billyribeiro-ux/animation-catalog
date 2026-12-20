/**
 * Luthier's plate. Every frame is a pure function of one clock: the arching rises under the
 * moving gouge, the purfling inlay runs in around the outline behind a knife, the f-holes are
 * cut last behind a saw blade, and the finished plate holds before the loop fades.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLAT_END = 2.2; // seconds the flat plate sits before carving starts
const ARCH_END = 4.7; // seconds when the arching is fully carved
const PURFL_END = 6.4; // seconds when the inlay has run all the way around
const REST_END = 7.8; // seconds when the tools are swapped and cutting starts
const FH1_END = 8.8; // seconds when the first f-hole is cut through
const FH2_END = 9.9; // seconds when the second f-hole is cut through
const HOLD_END = 15.1; // seconds when the hold ends and the fade begins
const FADE = 0.5;
const LOOP = 15.6;
const ARCH_MM = 15.0; // finished arching height shown in the readout, mm
const COL = {
  bench: '#e2d2b2', seam: 'rgba(96,70,40,0.12)', shade: 'rgba(70,50,26,0.20)',
  spruce: '#e7d6b4', pencil: 'rgba(74,56,38,0.85)',
  slot: '#4a3826', purflBlack: '#17110b', purflWhite: '#efe6d2',
  hole: '#1d150d', steel: '#8d8678', handle: '#4a3524',
};
// ---------------------------------------------------------------------------------------------

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x) => x * x * (3 - 2 * x);

// Sample a cubic bezier into a flat [x, y, x, y...] list (start point included by caller).
function cubicPts(x0, y0, c1x, c1y, c2x, c2y, x3, y3, n, out) {
  for (let i = 1; i <= n; i++) {
    const s = i / n, v = 1 - s;
    const a = v * v * v, b = 3 * v * v * s, c = 3 * v * s * s, d = s * s * s;
    out.push(a * x0 + b * c1x + c * c2x + d * x3, a * y0 + b * c1y + c * c2y + d * y3);
  }
}

// Right half of the plate outline: [x0,y0, c1x,c1y, c2x,c2y, x3,y3] per segment.
const OUTLINE_R = [
  [0, -215, 58, -212, 88, -196, 98, -152],
  [98, -152, 102, -118, 84, -100, 64, -78],
  [64, -78, 52, -56, 52, -8, 66, 28],
  [66, 28, 86, 44, 118, 64, 138, 108],
  [138, 108, 150, 148, 112, 206, 0, 215],
];
const OUTLINE_L = [
  [0, 215, -112, 206, -150, 148, -138, 108],
  [-138, 108, -118, 64, -86, 44, -66, 28],
  [-66, 28, -52, -8, -52, -56, -64, -78],
  [-64, -78, -84, -100, -102, -118, -98, -152],
  [-98, -152, -88, -196, -58, -212, 0, -215],
];

function buildOutline(k = 1) {
  const p = new Path2D();
  p.moveTo(0 * k, -215 * k);
  for (const s of OUTLINE_R) p.bezierCurveTo(s[0] * k, s[1] * k, s[2] * k, s[3] * k, s[4] * k, s[5] * k);
  for (const s of OUTLINE_L) p.bezierCurveTo(s[0] * k, s[1] * k, s[2] * k, s[3] * k, s[4] * k, s[5] * k);
  p.closePath();
  return p;
}

const OUTLINE = buildOutline(1);

// Purfling path: the outline pulled in toward the centre.
const PFX = 0.905, PFY = 0.94;
const scaleSeg = (s) => [s[0] * PFX, s[1] * PFY, s[2] * PFX, s[3] * PFY, s[4] * PFX, s[5] * PFY, s[6] * PFX, s[7] * PFY];
const PURF = new Path2D();
PURF.moveTo(0, -215 * PFY);
for (const raw of OUTLINE_R) {
  const s = scaleSeg(raw);
  PURF.bezierCurveTo(s[0], s[1], s[2], s[3], s[4], s[5]);
}
for (const raw of OUTLINE_L) {
  const s = scaleSeg(raw);
  PURF.bezierCurveTo(s[0], s[1], s[2], s[3], s[4], s[5]);
}
PURF.closePath();

// Arc-length samples along the purfling path, starting at the bottom centre.
const purfPts = [];
{
  const segs = [...OUTLINE_R, ...OUTLINE_L].map(scaleSeg);
  let lx = 0, ly = -215 * PFY;
  purfPts.push(lx, ly);
  for (const s of segs) {
    cubicPts(lx, ly, s[0], s[1], s[2], s[3], s[4], s[5], 40, purfPts);
    lx = s[4]; ly = s[5];
  }
}
const purfLen = [0];
for (let i = 2; i < purfPts.length; i += 2) {
  purfLen.push(purfLen[purfLen.length - 1] + Math.hypot(purfPts[i] - purfPts[i - 2], purfPts[i + 1] - purfPts[i - 1]));
}
const PURF_TOTAL = purfLen[purfLen.length - 1];

function purfPoint(len) {
  const n = purfLen.length;
  if (len <= 0) return [purfPts[0], purfPts[1]];
  for (let i = 1; i < n; i++) {
    if (purfLen[i] >= len) {
      const span = purfLen[i] - purfLen[i - 1] || 1;
      const f = (len - purfLen[i - 1]) / span;
      const x = purfPts[(i - 1) * 2] + (purfPts[i * 2] - purfPts[(i - 1) * 2]) * f;
      const y = purfPts[(i - 1) * 2 + 1] + (purfPts[i * 2 + 1] - purfPts[(i - 1) * 2 + 1]) * f;
      return [x, y];
    }
  }
  return [purfPts[purfPts.length - 2], purfPts[purfPts.length - 1]];
}

// One f-hole: eyes at both ends, an S-shaped tapering stem, two inward notches.
function fHolePath(sign) {
  const hx = 66 * sign;
  const x0 = hx - 2 * sign, y0 = -46;
  const c1x = hx + 14 * sign, c1y = -18;
  const c2x = hx - 16 * sign, c2y = 16;
  const x3 = hx + 2 * sign, y3 = 40;
  const P = [x0, y0];
  cubicPts(x0, y0, c1x, c1y, c2x, c2y, x3, y3, 26, P);
  const n = P.length / 2;
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const ia = Math.max(0, i - 1), ib = Math.min(n - 1, i + 1);
    let tx = P[ib * 2] - P[ia * 2], ty = P[ib * 2 + 1] - P[ia * 2 + 1];
    const m = Math.hypot(tx, ty) || 1;
    tx /= m; ty /= m;
    let nx = -ty, ny = tx;
    if (nx * sign > 0) { nx = -nx; ny = -ny; }
    const w = 4.0 + 2.4 * Math.sin(Math.PI * (i / (n - 1)));
    left.push(P[i * 2] + nx * w, P[i * 2 + 1] + ny * w);
    right.push(P[i * 2] - nx * w, P[i * 2 + 1] - ny * w);
  }
  const p = new Path2D();
  p.moveTo(left[0], left[1]);
  for (let i = 1; i < n; i++) p.lineTo(left[i * 2], left[i * 2 + 1]);
  for (let i = n - 1; i >= 0; i--) p.lineTo(right[i * 2], right[i * 2 + 1]);
  p.closePath();
  p.moveTo(0, 0);
  p.arc(hx - 2 * sign, -57, 9.5, 0, Math.PI * 2);
  p.moveTo(0, 0);
  p.arc(hx + 2 * sign, 51, 11.5, 0, Math.PI * 2);
  const notch = (u) => {
    const idx = Math.round(u * (n - 1));
    const ia = Math.max(0, idx - 1), ib = Math.min(n - 1, idx + 1);
    let tx = P[ib * 2] - P[ia * 2], ty = P[ib * 2 + 1] - P[ia * 2 + 1];
    const m = Math.hypot(tx, ty) || 1;
    tx /= m; ty /= m;
    let nx = -ty, ny = tx;
    if (nx * sign > 0) { nx = -nx; ny = -ny; }
    const w = 4.0 + 2.4 * Math.sin(Math.PI * u);
    const px = P[idx * 2], py = P[idx * 2 + 1];
    p.moveTo(px + tx * 3, py + ty * 3);
    p.lineTo(px + nx * (w + 7), py + ny * (w + 7));
    p.lineTo(px - tx * 3, py - ty * 3);
    p.closePath();
  };
  notch(0.45);
  notch(0.62);
  return p;
}

const HOLE_R = fHolePath(1);
const HOLE_L = fHolePath(-1);

// Offscreen plates: the flat spruce, and the arching shading that the gouge reveals.
function makeOff(draw) {
  const c = document.createElement('canvas');
  c.width = 340;
  c.height = 460;
  const g = c.getContext('2d');
  g.translate(170, 230);
  draw(g);
  return c;
}
const offA = makeOff((g) => {
  g.save();
  g.clip(OUTLINE);
  g.fillStyle = COL.spruce;
  g.fillRect(-170, -230, 340, 460);
  g.strokeStyle = 'rgba(122,92,52,0.16)';
  g.lineWidth = 1.4;
  for (let gx = -136; gx <= 136; gx += 24) {
    g.beginPath();
    g.moveTo(gx + Math.sin(gx) * 3, -220);
    for (let y = -176; y <= 220; y += 44) g.lineTo(gx + Math.sin(y * 0.05 + gx * 0.3) * 4, y);
    g.stroke();
  }
  g.strokeStyle = 'rgba(96,66,40,0.5)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, -218);
  g.lineTo(0, 218);
  g.stroke();
  g.restore();
});
const offB = makeOff((g) => {
  g.save();
  g.clip(OUTLINE);
  const grad = g.createRadialGradient(0, -24, 30, 0, -10, 270);
  grad.addColorStop(0, 'rgba(255,248,230,0.55)');
  grad.addColorStop(0.5, 'rgba(214,172,120,0.10)');
  grad.addColorStop(0.78, 'rgba(122,84,44,0.22)');
  grad.addColorStop(1, 'rgba(94,60,28,0.36)');
  g.fillStyle = grad;
  g.fillRect(-170, -230, 340, 460);
  g.strokeStyle = 'rgba(100,70,40,0.10)';
  g.lineWidth = 1.2;
  g.stroke(buildOutline(0.8));
  g.stroke(buildOutline(0.6));
  g.stroke(buildOutline(0.4));
  g.restore();
});

const hero = document.querySelector('.hero');
const copy = document.querySelector('[data-copy]');
const canvas = document.querySelector('[data-canvas]');
const chips = document.querySelector('[data-chips]');
const archEl = document.querySelector('[data-arch]');
const purflEl = document.querySelector('[data-purfl]');
const holesEl = document.querySelector('[data-holes]');
const stateEl = document.querySelector('[data-state]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, u = 1, s0 = 0, vh = 720;
let plateCx = 0, plateCy = 0, s = 1, toolsY = 0;
let vignette = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.55, Math.min(1.15, Math.min(W / 1280, H / 720)));
  const narrow = W < 960;
  const copyBottom = copy.getBoundingClientRect().bottom;
  s0 = narrow ? Math.min(copyBottom + 8, H * 0.42) : 0;
  vh = Math.max(90, H - s0);
  s = Math.max(0.3, Math.min(vh * 0.6 / 430, (W * 0.4) / 300));
  plateCx = narrow ? W * 0.5 : W * 0.615;
  plateCy = s0 + vh * 0.5;
  toolsY = s0 + vh * 0.905;
  vignette = ctx.createRadialGradient(W / 2, s0 + vh / 2, Math.min(W, vh) * 0.35, W / 2, s0 + vh / 2, Math.max(W, vh) * 0.72);
  vignette.addColorStop(0, 'rgba(70,50,26,0)');
  vignette.addColorStop(1, 'rgba(70,50,26,0.18)');
}

let lastArch = '', lastPurfl = '', lastHoles = -1, lastState = '';

function drawTool(parkX, kind) {
  ctx.save();
  ctx.translate(parkX, toolsY);
  if (kind === 'gouge') {
    ctx.rotate(-0.06);
    ctx.fillStyle = COL.handle;
    ctx.beginPath();
    ctx.roundRect(-46 * u, -6 * u, 46 * u, 12 * u, 6 * u);
    ctx.fill();
    ctx.fillStyle = COL.steel;
    ctx.beginPath();
    ctx.moveTo(0, -5 * u);
    ctx.lineTo(30 * u, -3 * u);
    ctx.lineTo(30 * u, 3 * u);
    ctx.lineTo(0, 5 * u);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'knife') {
    ctx.fillStyle = COL.handle;
    ctx.beginPath();
    ctx.roundRect(-30 * u, -4 * u, 30 * u, 8 * u, 4 * u);
    ctx.fill();
    ctx.fillStyle = COL.steel;
    ctx.beginPath();
    ctx.moveTo(0, -3.5 * u);
    ctx.lineTo(24 * u, 0);
    ctx.lineTo(0, 3.5 * u);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = COL.steel;
    ctx.fillRect(0, -3 * u, 72 * u, 6 * u);
    ctx.fillStyle = COL.handle;
    ctx.beginPath();
    ctx.roundRect(72 * u, -7 * u, 30 * u, 14 * u, 6 * u);
    ctx.fill();
  }
  ctx.restore();
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const fade = Math.min(1, (LOOP - t) / FADE);
  const archP = clamp01((t - FLAT_END) / (ARCH_END - FLAT_END));
  const purfP = clamp01((t - ARCH_END) / (PURFL_END - ARCH_END));
  const fh1P = clamp01((t - REST_END) / (FH1_END - REST_END));
  const fh2P = clamp01((t - (FH1_END + 0.1)) / (FH2_END - FH1_END - 0.1));

  ctx.globalAlpha = 1;
  ctx.fillStyle = COL.bench;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = COL.seam;
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 5; i++) {
    const y = s0 + ((vh * 0.56) / 6) * i + vh * 0.42;
    if (y < H) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  }
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  ctx.globalAlpha = fade;

  const gougeActive = archP > 0 && archP < 1;
  const knifeActive = purfP > 0 && purfP < 1;
  const sawKind = fh1P > 0 && fh1P < 1 ? 1 : fh2P > 0 && fh2P < 1 ? 2 : 0;
  if (!gougeActive) drawTool(W * 0.7, 'gouge');
  if (!knifeActive) drawTool(W * 0.775, 'knife');
  if (!sawKind) drawTool(W * 0.845, 'saw');

  // Plate shadow.
  ctx.fillStyle = 'rgba(70,50,26,0.2)';
  ctx.beginPath();
  ctx.ellipse(plateCx, plateCy + 226 * s + 12, 165 * s, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Plate, drawn in its own local units.
  ctx.save();
  ctx.translate(plateCx, plateCy);
  ctx.scale(s, s);
  ctx.drawImage(offA, -170, -230);
  if (archP > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-172, -232, 344, 4 + ease(archP) * 460);
    ctx.clip();
    ctx.drawImage(offB, -170, -230);
    ctx.restore();
  }
  if (purfP > 0) {
    const revealed = ease(purfP) * PURF_TOTAL;
    ctx.lineCap = 'butt';
    ctx.setLineDash([revealed, 100000]);
    ctx.strokeStyle = COL.slot;
    ctx.lineWidth = 7;
    ctx.stroke(PURF);
    ctx.strokeStyle = COL.purflBlack;
    ctx.lineWidth = 4.4;
    ctx.stroke(PURF);
    ctx.strokeStyle = COL.purflWhite;
    ctx.lineWidth = 1.7;
    ctx.stroke(PURF);
    ctx.setLineDash([]);
  }
  const holes = [[HOLE_R, fh1P, 1], [HOLE_L, fh2P, -1]];
  for (const [path, p, sign] of holes) {
    if (p <= 0) continue;
    const hx = 66 * sign;
    ctx.save();
    ctx.beginPath();
    ctx.rect(hx - 30, -80, 60, p * 152);
    ctx.clip();
    ctx.fillStyle = COL.hole;
    ctx.fill(path);
    if (p < 1) {
      ctx.strokeStyle = 'rgba(40,28,16,0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx - 28, -80 + p * 152);
      ctx.lineTo(hx + 28, -80 + p * 152);
      ctx.stroke();
    }
    ctx.restore();
    if (p >= 1) {
      ctx.strokeStyle = 'rgba(240,226,192,0.28)';
      ctx.lineWidth = 1.3;
      ctx.stroke(path);
    }
  }
  ctx.strokeStyle = COL.pencil;
  ctx.lineWidth = 1.6;
  ctx.stroke(OUTLINE);
  ctx.restore();

  // Active tools at their work positions.
  if (gougeActive) {
    const gy = plateCy + (-190 + ease(archP) * 400) * s;
    const gx = plateCx + Math.sin(t * 7) * 58 * s;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(-0.55);
    ctx.fillStyle = COL.handle;
    ctx.beginPath();
    ctx.roundRect(-44 * u, -7 * u, 44 * u, 14 * u, 6 * u);
    ctx.fill();
    ctx.fillStyle = '#b9b3a6';
    ctx.beginPath();
    ctx.moveTo(0, -6 * u);
    ctx.lineTo(34 * u, -4.5 * u);
    ctx.lineTo(34 * u, 4.5 * u);
    ctx.lineTo(0, 6 * u);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (knifeActive) {
    const revealed = ease(purfP) * PURF_TOTAL;
    const pt = purfPoint(revealed);
    const ahead = purfPoint(Math.min(PURF_TOTAL, revealed + 4));
    const ang = Math.atan2(ahead[1] - pt[1], ahead[0] - pt[0]);
    ctx.save();
    ctx.translate(plateCx + pt[0] * s, plateCy + pt[1] * s);
    ctx.rotate(ang);
    ctx.fillStyle = COL.handle;
    ctx.beginPath();
    ctx.roundRect(-30 * u, -4.5 * u, 30 * u, 9 * u, 4 * u);
    ctx.fill();
    ctx.fillStyle = '#9a948a';
    ctx.beginPath();
    ctx.moveTo(0, -4 * u);
    ctx.lineTo(22 * u, 0);
    ctx.lineTo(0, 4 * u);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (sawKind) {
    const p = sawKind === 1 ? fh1P : fh2P;
    const sign = sawKind === 1 ? 1 : -1;
    const hx = plateCx + 66 * sign * s;
    const hy = plateCy + (-80 + p * 152) * s;
    ctx.save();
    ctx.translate(hx + Math.sin(p * 40) * 6 * s, hy);
    ctx.rotate(0.3);
    ctx.fillStyle = COL.steel;
    ctx.fillRect(-30 * u, -2.5 * u, 46 * u, 5 * u);
    ctx.fillStyle = COL.handle;
    ctx.beginPath();
    ctx.roundRect(-52 * u, -6 * u, 24 * u, 12 * u, 5 * u);
    ctx.fill();
    ctx.restore();
  }

  const archMm = (ARCH_MM * ease(archP)).toFixed(1);
  const purflPct = String(Math.round(purfP * 100));
  const holesDone = fh2P >= 1 ? 2 : fh1P >= 1 ? 1 : 0;
  const state = t < FLAT_END ? 'FLAT SPRUCE'
    : archP < 1 ? 'ARCHING'
    : purfP < 1 ? 'PURFLING'
    : t < REST_END ? 'RESTING'
    : fh2P < 1 ? 'CUTTING'
    : 'COMPLETE';
  if (archMm !== lastArch) { archEl.textContent = archMm; lastArch = archMm; }
  if (purflPct !== lastPurfl) { purflEl.textContent = purflPct; lastPurfl = purflPct; }
  if (holesDone !== lastHoles) { holesEl.textContent = String(holesDone); lastHoles = holesDone; }
  if (state !== lastState) { stateEl.textContent = state; lastState = state; }
  chips.style.opacity = String(Math.max(0, Math.min(1, fade)));
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
