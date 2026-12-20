/**
 * Treadle spinning wheel. Every frame is a pure function of one clock: the drive wheel and
 * flyer turn, the treadle rocks, the drafted wool takes its twist on the way to the orifice,
 * and the wound cop grows in layers on the spindle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUILD_START = 0.35; // seconds in when the cop starts to grow
const BUILD_END = 7.8; // seconds when the cop is fully wound
const HOLD_END = 12.5; // seconds when the hold ends and the fade begins
const FADE = 0.5; // seconds the fade back to the bare bobbin takes
const LOOP = 13.0;
const WHEEL_RPS = 1.5; // drive wheel revolutions per second
const TWIST_TPI = 9.5; // twists per inch shown in the readout
const COP_MIN = 12; // bare bobbin diameter, px at 720p
const COP_MAX = 88; // fully wound cop diameter, px at 720p
const RPM = Math.round(WHEEL_RPS * 60);
const COL = {
  bg: '#191310', floor: '#231a13', wood: '#8a5a34', woodDark: '#5d3b20', woodDeep: '#3c2917',
  benchTop: '#6e4d2c', brass: '#d3a75c', wool: '#e8bd6a', woolDeep: '#c9963e', strand: '#f2c268',
  band: '#241a12', steel: '#cfc8ba', basket: '#7a5a33',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const copy = document.querySelector('[data-copy]');
const canvas = document.querySelector('[data-canvas]');
const chips = document.querySelector('[data-chips]');
const copEl = document.querySelector('[data-cop]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, u = 1, s0 = 0, vh = 720;
let cx = 0, cy = 0, R = 0, benchY = 0, floorY = 0, fy = 0, whorlX = 0, tipX = 0, copCx = 0;
let bx = 0, bw = 0, bh = 0, basketTop = 0, pvx = 0, pvy = 0;
const puffs = [];
let lamp = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.55, Math.min(1.15, Math.min(W / 1280, H / 720)));
  const narrow = W < 960;
  const copyBottom = copy.getBoundingClientRect().bottom;
  s0 = narrow ? Math.min(copyBottom + 8, H * 0.45) : 0;
  vh = Math.max(80, H - s0);
  cx = W * 0.285;
  cy = s0 + vh * 0.38;
  R = Math.max(24, Math.min(vh * 0.245, W * 0.30));
  benchY = s0 + vh * 0.66;
  floorY = s0 + vh * 0.86;
  fy = s0 + vh * 0.565;
  whorlX = W * 0.76;
  tipX = whorlX - 130 * u;
  copCx = whorlX - 64 * u;
  bx = W * 0.864;
  bw = 120 * u;
  bh = 78 * u;
  basketTop = benchY - bh;
  pvx = W * 0.16;
  pvy = floorY - 46 * u;
  puffs.length = 0;
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 13; i++) {
    puffs.push({ dx: (rnd() - 0.5) * 88 * u, dy: (rnd() - 0.5) * 30 * u, r: (9 + rnd() * 9) * u, deep: rnd() < 0.4 });
  }
  lamp = ctx.createRadialGradient(W * 0.2, s0 + vh * 0.24, 0, W * 0.2, s0 + vh * 0.24, Math.max(W, vh) * 0.7);
  lamp.addColorStop(0, 'rgba(255,190,110,0.12)');
  lamp.addColorStop(1, 'rgba(255,190,110,0)');
}

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

let lastCop = -1;

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const fade = Math.min(1, (LOOP - t) / FADE);
  const wheelA = t * WHEEL_RPS * Math.PI * 2;
  const copP = clamp01((t - BUILD_START) / (BUILD_END - BUILD_START));
  const copD = (COP_MIN + (COP_MAX - COP_MIN) * copP) * u;

  ctx.globalAlpha = 1;
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = COL.floor;
  ctx.fillRect(0, floorY, W, H - floorY);

  ctx.globalAlpha = fade;

  // Bench: legs and a top in two segments, with a gap under the wheel for the footman.
  ctx.fillStyle = COL.woodDeep;
  ctx.fillRect(W * 0.1, benchY, 14 * u, floorY - benchY);
  ctx.fillRect(W * 0.5, benchY, 14 * u, floorY - benchY);
  ctx.fillRect(W * 0.885, benchY, 14 * u, floorY - benchY);
  const gapL = W * 0.262, gapR = W * 0.318;
  ctx.fillStyle = COL.benchTop;
  ctx.fillRect(W * 0.05, benchY, gapL - W * 0.05, 13 * u);
  ctx.fillRect(gapR, benchY, W * 0.94 - gapR, 13 * u);
  ctx.fillStyle = 'rgba(255,220,170,0.18)';
  ctx.fillRect(W * 0.05, benchY, gapL - W * 0.05, 2);
  ctx.fillRect(gapR, benchY, W * 0.94 - gapR, 2);

  // Uprights for the wheel and the flyer.
  ctx.fillStyle = COL.woodDeep;
  ctx.fillRect(cx - 9 * u, cy, 18 * u, benchY - cy);
  ctx.fillRect(whorlX - 9 * u, fy, 18 * u, benchY - fy);

  // Drive band, wheel rim to flyer whorl.
  const dirA = Math.atan2(fy - cy, whorlX - cx);
  ctx.strokeStyle = COL.band;
  ctx.lineWidth = 5 * u;
  for (const s of [-0.3, 0.3]) {
    const px = cx + R * Math.cos(dirA + s);
    const py = cy + R * Math.sin(dirA + s);
    const wy = fy + (s < 0 ? -30 : 30) * u;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo((px + whorlX) / 2, (py + wy) / 2 + 16 * u, whorlX, wy);
    ctx.stroke();
  }

  // Footman strap from the crank pin down to the treadle.
  const crankX = cx + 26 * u * Math.cos(wheelA);
  const crankY = cy + 26 * u * Math.sin(wheelA);
  const tEndX = pvx + 170 * u;
  const tEndY = pvy - Math.sin(wheelA) * 12 * u;
  ctx.strokeStyle = '#9b9284';
  ctx.lineWidth = 3.5 * u;
  ctx.beginPath();
  ctx.moveTo(crankX, crankY);
  ctx.quadraticCurveTo((crankX + tEndX) / 2, (crankY + tEndY) / 2 - 12 * u, tEndX, tEndY);
  ctx.stroke();

  // Drive wheel: rim, spokes, brass marker pin, hub.
  ctx.strokeStyle = COL.wood;
  ctx.lineWidth = 13 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = COL.woodDark;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, R + 7 * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40,24,12,0.45)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 11 * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = COL.wood;
  ctx.lineWidth = 7 * u;
  for (let i = 0; i < 8; i++) {
    const a = wheelA + (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + 24 * u * Math.cos(a), cy + 24 * u * Math.sin(a));
    ctx.lineTo(cx + (R - 10 * u) * Math.cos(a), cy + (R - 10 * u) * Math.sin(a));
    ctx.stroke();
  }
  ctx.fillStyle = COL.brass;
  ctx.beginPath();
  ctx.arc(cx + (R - 6 * u) * Math.cos(wheelA), cy + (R - 6 * u) * Math.sin(wheelA), 5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COL.woodDark;
  ctx.beginPath();
  ctx.arc(cx, cy, 20 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COL.brass;
  ctx.beginPath();
  ctx.arc(cx, cy, 8 * u, 0, Math.PI * 2);
  ctx.fill();

  // Flyer shaft, whorl, spinning arms, orifice hook.
  ctx.strokeStyle = COL.steel;
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.moveTo(whorlX - 8 * u, fy - 3 * u);
  ctx.lineTo(tipX, fy - 3 * u);
  ctx.stroke();
  ctx.fillStyle = COL.woodDark;
  ctx.beginPath();
  ctx.arc(whorlX, fy, 30 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COL.band;
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.arc(whorlX, fy, 30 * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COL.brass;
  ctx.beginPath();
  ctx.arc(whorlX, fy, 7 * u, 0, Math.PI * 2);
  ctx.fill();
  const armA = wheelA * 2.4;
  ctx.strokeStyle = COL.brass;
  ctx.lineWidth = 5 * u;
  ctx.lineCap = 'round';
  for (const k of [0, 1]) {
    const a = armA + k * Math.PI;
    let c = Math.cos(a);
    const sn = Math.sin(a);
    if (Math.abs(c) < 0.18) c = c < 0 ? -0.18 : 0.18;
    const ex = whorlX - 10 * u - 92 * u * c;
    const ey = fy - 3 * u - 8 * u * sn;
    ctx.beginPath();
    ctx.moveTo(whorlX - 8 * u, fy - 3 * u);
    ctx.quadraticCurveTo((whorlX - 10 * u + ex) / 2, (fy - 3 * u + ey) / 2 - 6 * u, ex, ey);
    ctx.stroke();
  }
  ctx.strokeStyle = COL.steel;
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.arc(tipX + 4 * u, fy - 12 * u, 8 * u, Math.PI * 1.02, Math.PI * 1.98);
  ctx.stroke();

  // Bobbin core and the growing cop, wound in layers.
  const copW = 54 * u;
  const copX = copCx - copW / 2;
  const copY = fy - 3 * u - copD / 2;
  const rr = Math.max(1, Math.min(9 * u, copD / 2));
  ctx.fillStyle = '#8a8074';
  ctx.fillRect(copCx - copW / 2 + 3 * u, fy - 9 * u, copW - 6 * u, 12 * u);
  ctx.fillStyle = COL.woolDeep;
  ctx.beginPath();
  ctx.roundRect(copX, copY, copW, copD, rr);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(copX, copY, copW, copD, rr);
  ctx.clip();
  ctx.strokeStyle = 'rgba(122,80,28,0.42)';
  ctx.lineWidth = 1.6 * u;
  for (let sx = copX - copD; sx < copX + copW + copD; sx += 7 * u) {
    ctx.beginPath();
    ctx.moveTo(sx, copY + copD + 2);
    ctx.lineTo(sx + copD * 0.5, copY - 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(96,58,18,0.3)';
  ctx.fillRect(copX + copW - 9 * u, copY, 9 * u, copD);
  ctx.restore();
  ctx.strokeStyle = COL.strand;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(tipX + 7 * u, fy - 11 * u);
  ctx.lineTo(copCx - copW * 0.3, fy - 3 * u - copD / 2 + 3 * u);
  ctx.stroke();

  // Basket and loose fleece.
  ctx.fillStyle = COL.basket;
  ctx.beginPath();
  ctx.roundRect(bx - bw / 2, basketTop, bw, bh, 7 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(50,32,15,0.5)';
  ctx.lineWidth = 2 * u;
  for (let i = 1; i <= 3; i++) {
    const y = basketTop + (bh * i) / 4;
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2, y);
    ctx.quadraticCurveTo(bx, y + 4 * u, bx + bw / 2, y);
    ctx.stroke();
  }
  for (const p of puffs) {
    ctx.fillStyle = p.deep ? COL.woolDeep : COL.wool;
    ctx.beginPath();
    ctx.arc(bx + p.dx, basketTop - 12 * u + p.dy, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drafting zone: fibres fanning out of the fleece, then the twisted strand.
  const ox = bx - 16 * u;
  const oy = basketTop - 24 * u;
  const cpx = ox + (tipX - ox) * 0.55;
  const cpy = oy + (fy - 10 * u - oy) * 0.55;
  ctx.strokeStyle = COL.wool;
  ctx.lineWidth = 1.5 * u;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(ox + (i - 2) * 7 * u, oy + (i % 2) * 5 * u);
    ctx.quadraticCurveTo((ox + cpx) / 2, oy - 10 * u, cpx, cpy);
    ctx.stroke();
  }
  const sx0 = cpx + (tipX - cpx) * 0.3;
  const sy0 = cpy + (fy - 11 * u - cpy) * 0.3;
  ctx.strokeStyle = COL.strand;
  ctx.lineWidth = 2.4 * u;
  ctx.beginPath();
  ctx.moveTo(sx0, sy0);
  ctx.lineTo(tipX + 2 * u, fy - 11 * u);
  ctx.stroke();
  ctx.strokeStyle = COL.woolDeep;
  ctx.lineWidth = 2 * u;
  const scroll = (t * 1.4) % 1;
  for (let i = 0; i < 7; i++) {
    const p = (i / 7 + scroll) % 1;
    const px = sx0 + (tipX - sx0) * p;
    const py = sy0 + (fy - 11 * u - sy0) * p;
    ctx.beginPath();
    ctx.moveTo(px - 4 * u * Math.cos(0.95), py - 4 * u * Math.sin(0.95));
    ctx.lineTo(px + 4 * u * Math.cos(0.95), py + 4 * u * Math.sin(0.95));
    ctx.stroke();
  }

  // Treadle rocking under the bench.
  ctx.fillStyle = COL.woodDeep;
  ctx.fillRect(pvx - 5 * u, pvy, 10 * u, floorY - pvy);
  ctx.save();
  ctx.translate(pvx, pvy);
  ctx.rotate(Math.atan2(tEndY - pvy, tEndX - pvx));
  ctx.fillStyle = COL.benchTop;
  ctx.beginPath();
  ctx.roundRect(-14 * u, -5 * u, 198 * u, 10 * u, 5 * u);
  ctx.fill();
  ctx.fillStyle = COL.brass;
  ctx.beginPath();
  ctx.arc(170 * u, 0, 4 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const copMm = Math.round((copD / u) * 0.9);
  if (copMm !== lastCop) { copEl.textContent = String(copMm); lastCop = copMm; }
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
