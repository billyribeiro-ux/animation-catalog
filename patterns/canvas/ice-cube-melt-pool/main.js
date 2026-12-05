/**
 * Ice cube melting on a warm wooden table, as a looping time-lapse.
 *
 * A pseudo-iso cube rounds its corners, slumps and shrinks along a melt curve; drips fall
 * from the side faces, ripples spread through the meltwater pool, steam curls off the top,
 * and after a hold the loop rewinds. Everything is a pure function of the loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 12; // seconds per melt cycle
const MELT_END = 8.6; // seconds until the cube is a puddle
const HOLD_END = 10.6; // seconds the puddle holds before the rewind
const CUBE_HW = 108; // half-width of the top face at u = 1
const POOL_MAX = 185; // pool radius at full melt, px at u = 1
const DRIP_EVERY = 0.75; // seconds between scheduled drips
const RIPPLE_LIFE = 1.3; // seconds a ripple lives
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const massOut = document.querySelector('[data-mass]');
const poolOut = document.querySelector('[data-pool]');
const modeOut = document.querySelector('[data-mode]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let u = 1;
let wood = null;
let shadow = null;
let sheen = null;

function mulberry(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRadial(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeWood() {
  wood = document.createElement('canvas');
  wood.width = Math.round(W * DPR);
  wood.height = Math.round(H * DPR);
  const g = wood.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const rng = mulberry(9);
  const planks = 5;
  const ph = H / planks;
  for (let p = 0; p < planks; p++) {
    g.fillStyle = `hsl(26, 44%, ${33 + p * 3 + rng() * 2}%)`;
    g.fillRect(0, p * ph, W, ph + 1);
    for (let k = 0; k < 26; k++) {
      const y = p * ph + rng() * ph;
      g.strokeStyle = rng() > 0.5 ? 'rgba(66, 40, 22, 0.13)' : 'rgba(255, 222, 178, 0.05)';
      g.lineWidth = 0.8 + rng() * 1.4;
      g.beginPath();
      g.moveTo(-10, y);
      g.bezierCurveTo(W * 0.3, y + (rng() - 0.5) * 14, W * 0.7, y + (rng() - 0.5) * 14, W + 10, y + (rng() - 0.5) * 8);
      g.stroke();
    }
    const kx = rng() * W;
    const ky = p * ph + ph * (0.3 + rng() * 0.4);
    const kg = g.createRadialGradient(kx, ky, 1, kx, ky, 16 + rng() * 10);
    kg.addColorStop(0, 'rgba(52, 30, 16, 0.75)');
    kg.addColorStop(0.6, 'rgba(74, 46, 26, 0.4)');
    kg.addColorStop(1, 'rgba(74, 46, 26, 0)');
    g.fillStyle = kg;
    g.beginPath();
    g.ellipse(kx, ky, 18, 11, rng(), 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(30, 18, 10, 0.5)';
    g.fillRect(0, p * ph - 1, W, 2);
  }
  const warm = g.createRadialGradient(W * 0.2, H * 0.1, 0, W * 0.2, H * 0.1, Math.max(W, H) * 0.8);
  warm.addColorStop(0, 'rgba(255, 224, 178, 0.12)');
  warm.addColorStop(1, 'rgba(255, 224, 178, 0)');
  g.fillStyle = warm;
  g.fillRect(0, 0, W, H);
  const vig = g.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(30, 16, 8, 0)');
  vig.addColorStop(1, 'rgba(26, 13, 7, 0.42)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  u = Math.max(0.6, Math.min(1.15, Math.min(W, H) / 720));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  makeWood();
  shadow = makeRadial(256, [
    [0, 'rgba(22, 13, 8, 0.5)'],
    [0.6, 'rgba(22, 13, 8, 0.22)'],
    [1, 'rgba(22, 13, 8, 0)'],
  ]);
  sheen = makeRadial(256, [
    [0.5, 'rgba(255, 255, 255, 0)'],
    [0.68, 'rgba(255, 255, 255, 0.3)'],
    [0.82, 'rgba(255, 255, 255, 0)'],
  ]);
}

const smooth = (x) => x * x * (3 - 2 * x);
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function meltP(loopT) {
  if (loopT < MELT_END) return smooth(loopT / MELT_END);
  if (loopT < HOLD_END) return 1;
  return 1 - smooth((loopT - HOLD_END) / (LOOP - HOLD_END));
}

function roundedPoly(pts, r) {
  const n = pts.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const l1 = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
    const l2 = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
    const rr = Math.min(r, l1 * 0.45, l2 * 0.45);
    const a = { x: p1.x - ((p1.x - p0.x) / l1) * rr, y: p1.y - ((p1.y - p0.y) / l1) * rr };
    const b = { x: p1.x + ((p2.x - p1.x) / l2) * rr, y: p1.y + ((p2.y - p1.y) / l2) * rr };
    if (i === 0) ctx.moveTo(a.x, a.y);
    else ctx.lineTo(a.x, a.y);
    ctx.quadraticCurveTo(p1.x, p1.y, b.x, b.y);
  }
  ctx.closePath();
}

function drawPool(cx, cy, poolP, t) {
  if (poolP < 0.03) return 0;
  const base = (26 + POOL_MAX * u * Math.pow(poolP, 0.7)) * (poolP < 1 ? 1 : 1);
  const pts = [];
  const squash = 0.4;
  for (let a = 0; a < Math.PI * 2; a += 0.24) {
    const rr = base * (1 + 0.13 * Math.sin(a * 3 + t * 0.4) + 0.08 * Math.sin(a * 5 - t * 0.26));
    pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * squash });
  }
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(148, 188, 206, 0.6)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(96, 134, 156, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(t * 0.22) * 0.5);
  ctx.globalAlpha = 0.55 * poolP;
  ctx.drawImage(sheen, -190 * u, -190 * u, 380 * u, 380 * u);
  ctx.restore();
  return base;
}

function drawCube(cx, cy, e, t) {
  const s = 1 - 0.66 * e;
  const pp = e;
  const hw = CUBE_HW * u * s * (1 - 0.16 * pp);
  const hh = hw * 0.48;
  const ch = 122 * u * s * (1 - 0.3 * pp);
  const tcy = cy - ch;
  const N = { x: cx, y: tcy - hh + pp * 16 * u };
  const E = { x: cx + hw, y: tcy + pp * 8 * u };
  const S = { x: cx, y: tcy + hh };
  const Wp = { x: cx - hw, y: tcy + pp * 8 * u };
  const Eb = { x: cx + hw, y: cy };
  const Sb = { x: cx, y: cy + hh };
  const Wb = { x: cx - hw, y: cy };
  const rr = (4 + 24 * pp) * u;

  ctx.save();
  ctx.globalAlpha = 0.42 * (1 - pp * 0.3);
  ctx.drawImage(shadow, cx - hw * 2.3, cy - hw * 0.9, hw * 4.6, hw * 1.9);
  ctx.restore();

  const gradL = ctx.createLinearGradient(Wp.x, 0, S.x, 0);
  gradL.addColorStop(0, 'rgba(168, 202, 218, 0.95)');
  gradL.addColorStop(1, 'rgba(140, 176, 196, 0.95)');
  roundedPoly([Wp, S, Sb, Wb], rr * 0.8);
  ctx.fillStyle = gradL;
  ctx.fill();
  const gradR = ctx.createLinearGradient(S.x, 0, E.x, 0);
  gradR.addColorStop(0, 'rgba(196, 226, 240, 0.95)');
  gradR.addColorStop(1, 'rgba(158, 194, 212, 0.95)');
  roundedPoly([S, E, Eb, Sb], rr * 0.8);
  ctx.fillStyle = gradR;
  ctx.fill();

  const gradT = ctx.createLinearGradient(0, N.y, 0, S.y);
  gradT.addColorStop(0, '#f4fcff');
  gradT.addColorStop(1, '#cfe9f4');
  roundedPoly([N, E, S, Wp], rr);
  ctx.fillStyle = gradT;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(Wp.x, Wp.y);
  ctx.lineTo(S.x, S.y);
  ctx.lineTo(E.x, E.y);
  ctx.stroke();

  // inner melt streaks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 3; k++) {
    const h1 = hash(k * 7 + 2);
    const h2 = hash(k * 13 + 5);
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.5 + h1 * hw * 0.6, tcy - hh * 0.4 + h2 * hh * 0.6);
    ctx.lineTo(cx - hw * 0.2 + h2 * hw * 0.5, tcy + hh * 0.1 + h1 * hh * 0.5);
    ctx.stroke();
  }
  // travelling glint
  const gx = cx + Math.sin(t * 0.4) * hw * 0.4;
  ctx.save();
  ctx.translate(gx, N.y + hh * 0.4);
  ctx.rotate(-0.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fillRect(-7 * u, -2 * u, 14 * u, 4 * u);
  ctx.restore();
  return { hw, hh, ch, E, S, Wp, N, tcy };
}

function drawDrips(cx, geom, loopT, e, poolP) {
  if (e <= 0.05 || e >= 0.99) return;
  const k = Math.floor(loopT / DRIP_EVERY);
  const t0 = k * DRIP_EVERY + hash(k) * 0.4;
  const age = loopT - t0;
  const side = hash(k * 3) > 0.5 ? 1 : -1;
  const dx = cx + side * geom.hw * (0.35 + hash(k * 5) * 0.45);
  const y0 = cy0 + geom.hh * 0.2;
  const fall = 22 * u + hash(k * 9) * 14 * u;
  if (age >= 0 && age < 0.32 && poolP > 0.05) {
    const p = age / 0.32;
    const y = y0 + fall * p * p;
    ctx.fillStyle = 'rgba(216, 240, 250, 0.9)';
    ctx.beginPath();
    ctx.ellipse(dx, y, 2.6 * u, 4 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (age >= 0.32 && age < 0.32 + RIPPLE_LIFE && poolP > 0.05) {
    const ra = (age - 0.32) / RIPPLE_LIFE;
    ctx.strokeStyle = `rgba(230, 246, 252, ${(1 - ra) * 0.55})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(dx, cy0 + 4 * u, (6 + ra * 46) * u, (2 + ra * 16) * u, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

let cy0 = 0;

function drawSteam(cx, tcy, loopT, e) {
  if (e < 0.06 || e > 0.98) return;
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const prog = ((loopT * 0.2 + k * 0.37) % 1 + 1) % 1;
    const a = Math.sin(Math.PI * prog) * 0.13;
    const bx = cx + (k - 1) * 24 * u;
    const by = tcy - 12 * u;
    const rise = prog * 120 * u;
    const sway = Math.sin(prog * 6 + k * 2) * 16 * u * prog;
    ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
    ctx.lineWidth = 9 * u;
    ctx.beginPath();
    ctx.moveTo(bx, by - rise);
    ctx.quadraticCurveTo(bx + sway * 0.4, by - rise - 20 * u, bx + sway, by - rise - 40 * u);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.8})`;
    ctx.lineWidth = 3 * u;
    ctx.stroke();
  }
}

function render(t) {
  const loopT = t % LOOP;
  const e = meltP(loopT);
  const cx = W * 0.52;
  cy0 = H * 0.56;

  ctx.drawImage(wood, 0, 0, W, H);
  const poolP = Math.pow(e, 0.6);
  const poolR = drawPool(cx, cy0 + 8 * u, poolP, t);
  const geom = drawCube(cx, cy0, e, t);
  drawDrips(cx, geom, loopT, e, poolP);
  drawSteam(cx, geom.N.y, loopT, e);

  const rewind = loopT >= HOLD_END;
  massOut.textContent = Math.round((0.34 + 0.66 * (1 - e)) * 100) + '%';
  poolOut.textContent = ((poolR / (POOL_MAX * u)) * 18).toFixed(1) + ' CM';
  modeOut.textContent = rewind ? 'REWIND' : '·';
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
render(0.001);
requestAnimationFrame(frame);
