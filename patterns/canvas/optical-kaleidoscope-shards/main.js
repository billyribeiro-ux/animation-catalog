/**
 * Kaleidoscope of stained-glass shards. Five tumbling shards live in one base wedge and are
 * cloned across twelve sectors; odd clones are mirrored, so reflections join seamlessly at
 * every boundary. Each clone is clipped to a true sector, so the mosaic always lands inside
 * its pane no matter how far the shards drift.
 */

const TAU = Math.PI * 2;

// --- Tunables ---------------------------------------------------------------------------------
const WEDGES = 12;
const SHARDS = 5;
const DISC_R = 0.44;        // rosette radius, share of the smaller viewport side
const CENTER = [0.62, 0.5]; // rosette centre, viewport fractions
const TWIRL = 0.05;         // rad/s steady rotation of the whole rosette
const SWAY = 0.18;          // rad of slow sway added to the twirl
const SEED = 4;
const BG = '#0a0705';
const CAME = 'rgba(12, 8, 5, 0.85)';
const GOLD = 'rgba(217, 142, 43, 0.55)';
const GLASS = ['#c33b2c', '#d98e2b', '#e4c65a', '#3f7d4e', '#2e5f8a', '#6a4a8c', '#a03a5e'];
// ---------------------------------------------------------------------------------------------

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry(SEED);
const SECTOR = TAU / WEDGES;
const MID = SECTOR / 2;
const shards = [];
for (let i = 0; i < SHARDS; i++) {
  const pts = [];
  for (let k = 0; k < 4; k++) {
    const a = k * TAU / 4 + (rnd() - 0.5) * 0.9;
    const rr = 0.55 + rnd() * 0.75;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  shards.push({
    pts,
    color: GLASS[i % GLASS.length],
    r0: 0.16 + rnd() * 0.66,
    a0: (rnd() - 0.5) * 0.12,
    size: 0.1 + rnd() * 0.12,
    rot0: rnd() * TAU,
    spin: (rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.55),
    sp1: 0.35 + rnd() * 0.5,
    q1: rnd() * TAU,
    sp2: 0.3 + rnd() * 0.4,
    q2: rnd() * TAU,
  });
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let R0 = 1;
let CX = 0;
let CY = 0;
let bgGlow = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  CX = W * CENTER[0];
  CY = H * CENTER[1];
  R0 = DISC_R * Math.min(W, H);
  bgGlow = ctx.createRadialGradient(CX, CY, 0, CX, CY, R0 * 1.35);
  bgGlow.addColorStop(0, 'rgba(201, 140, 60, 0.13)');
  bgGlow.addColorStop(1, 'rgba(201, 140, 60, 0)');
}

function drawShard(sh, t) {
  const rad = (sh.r0 + Math.sin(t * sh.sp2 + sh.q2) * 0.07) * R0;
  const a = MID + sh.a0 + Math.sin(t * sh.sp1 + sh.q1) * 0.13;
  const x = Math.cos(a) * rad;
  const y = Math.sin(a) * rad;
  const size = sh.size * R0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sh.rot0 + t * sh.spin);
  ctx.beginPath();
  ctx.moveTo(sh.pts[0][0] * size, sh.pts[0][1] * size);
  ctx.lineTo(sh.pts[1][0] * size, sh.pts[1][1] * size);
  ctx.lineTo(sh.pts[2][0] * size, sh.pts[2][1] * size);
  ctx.lineTo(sh.pts[3][0] * size, sh.pts[3][1] * size);
  ctx.closePath();
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = sh.color;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = CAME;
  ctx.lineWidth = Math.max(2, R0 * 0.012);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sh.pts[3][0] * size * 0.85, sh.pts[3][1] * size * 0.85);
  ctx.lineTo(sh.pts[0][0] * size * 0.85, sh.pts[0][1] * size * 0.85);
  ctx.stroke();
  ctx.restore();
}

function frame(nowMs) {
  const t = nowMs / 1000;

  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(t * TWIRL + Math.sin(t * 0.13) * SWAY);

  for (let w = 0; w < WEDGES; w++) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, R0, w * SECTOR, (w + 1) * SECTOR);
    ctx.closePath();
    ctx.clip();
    ctx.rotate(w % 2 === 0 ? w * SECTOR : (w + 1) * SECTOR);
    if (w % 2 === 1) ctx.scale(1, -1);
    for (let i = 0; i < SHARDS; i++) drawShard(shards[i], t);
    ctx.restore();
  }

  // Lead lines on the wedge boundaries, the rim and the central medallion.
  ctx.strokeStyle = 'rgba(12, 8, 5, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let w = 0; w < WEDGES; w++) {
    const a = w * SECTOR;
    ctx.moveTo(Math.cos(a) * R0 * 0.04, Math.sin(a) * R0 * 0.04);
    ctx.lineTo(Math.cos(a) * R0, Math.sin(a) * R0);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R0, 0, TAU);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R0 * 0.07, 0, TAU);
  ctx.fillStyle = BG;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  for (let w = 0; w < WEDGES; w++) {
    const a = (w + 0.5) * SECTOR;
    ctx.fillRect(Math.cos(a) * R0 * 0.11 - 1.5, Math.sin(a) * R0 * 0.11 - 1.5, 3, 3);
  }

  ctx.restore();
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
