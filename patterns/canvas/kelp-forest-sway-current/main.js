/**
 * Kelp forest. Each frond is a chain of joints recomputed every frame: a sway
 * wave climbs the frond and its amplitude grows toward the tip, scaled by a
 * current that breathes and gusts. Blades follow their joint and trail
 * downstream; schools of fish cross as silhouettes and bubbles rise from the
 * floor. Everything is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRONDS = 15;
const SEGMENTS = 12;
const SWAY_AMP = 26; // px of tip sway at full current
const SWAY_SPEED = 0.9; // rad/s along each frond's phase
const TRAVEL = 1.7; // rad of phase per frond height (the wave climbs)
const LEAN = 30; // px the tip streams downstream at full current
const LEAF_EVERY = 2; // a blade every Nth joint
const LEAF_LEN = 32; // px blade length at scale 1
const CURRENT_CYCLE = 30; // seconds for the slow tide breathing
const SCHOOLS = [
  { fy: 0.28, speed: 46, dir: 1, count: 7, size: 1.45 },
  { fy: 0.5, speed: 33, dir: -1, count: 8, size: 1.05 },
];
const BUBBLES = 26;
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-current]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1;
let floorY = 0;
let backdrop = null;
const fronds = [];
const bubbles = [];

const wrap = (v, m) => ((v % m) + m) % m;

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.4, Math.min(W / 1280, H / 720)));
  floorY = H * 0.86;

  let seed = 23;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  fronds.length = 0;
  for (let i = 0; i < FRONDS; i++) {
    fronds.push({
      baseX: ((i + 0.5) / FRONDS) * W + (rand() - 0.5) * W * 0.04,
      floorY,
      len: H * (0.5 + rand() * 0.32),
      phase: rand() * Math.PI * 2,
      grow: 0.8 + rand() * 0.5,
      shade: i % 2,
      px: new Float32Array(SEGMENTS + 1),
      py: new Float32Array(SEGMENTS + 1),
    });
  }

  bubbles.length = 0;
  for (let i = 0; i < BUBBLES; i++) {
    bubbles.push({
      x0: (i % 2 ? W * 0.3 : W * 0.66) + rand() * 30,
      y0: rand() * floorY,
      spd: 26 + rand() * 34,
      r: 1.4 + rand() * 2.2,
      ph: rand() * 7,
    });
  }

  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const b = backdrop.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  const water = b.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, '#59a691');
  water.addColorStop(0.5, '#31796b');
  water.addColorStop(1, '#1b4f46');
  b.fillStyle = water;
  b.fillRect(0, 0, W, H);

  b.save();
  b.globalAlpha = 0.08;
  b.fillStyle = '#f2fff8';
  for (let i = 0; i < 3; i++) {
    const x = W * (0.14 + i * 0.31);
    b.beginPath();
    b.moveTo(x - 30, 0);
    b.lineTo(x + 60, 0);
    b.lineTo(x + 230, floorY);
    b.lineTo(x + 80, floorY);
    b.closePath();
    b.fill();
  }
  b.restore();

  // distant kelp, out of focus behind the live fronds
  b.lineCap = 'round';
  b.strokeStyle = 'rgba(14, 50, 42, 0.45)';
  for (let i = 0; i < 9; i++) {
    const bx = rand() * W;
    const len = H * (0.4 + rand() * 0.3);
    b.lineWidth = 5 + rand() * 5;
    b.beginPath();
    b.moveTo(bx, floorY);
    b.quadraticCurveTo(bx + (rand() - 0.5) * 90, floorY - len * 0.55, bx + (rand() - 0.5) * 140, floorY - len);
    b.stroke();
  }

  const sand = b.createLinearGradient(0, floorY - 10, 0, H);
  sand.addColorStop(0, '#cdb98f');
  sand.addColorStop(1, '#a3906a');
  b.fillStyle = sand;
  b.beginPath();
  b.moveTo(0, floorY + 10);
  b.quadraticCurveTo(W * 0.5, floorY - 18, W, floorY + 8);
  b.lineTo(W, H);
  b.lineTo(0, H);
  b.closePath();
  b.fill();

  for (let i = 0; i < 8; i++) {
    b.fillStyle = i % 2 ? '#8f7c58' : '#6f5f42';
    b.beginPath();
    b.ellipse(rand() * W, floorY + 4 + rand() * (H - floorY - 10), 14 + rand() * 28, 9 + rand() * 12, rand() * 3, 0, Math.PI * 2);
    b.fill();
  }
}

let lastKn = '';

function render(now) {
  const t = now / 1000;
  const breathe = Math.sin((t * Math.PI * 2) / CURRENT_CYCLE);
  const gust = Math.max(0, Math.sin(t * 0.43)) * Math.max(0, Math.sin(t * 0.17 + 1.2));
  const current = Math.min(1.2, 0.5 + 0.28 * breathe + gust * 0.45);

  ctx.drawImage(backdrop, 0, 0, W, H);

  ctx.lineCap = 'round';
  for (const f of fronds) {
    for (let s = 0; s <= SEGMENTS; s++) {
      const u = s / SEGMENTS;
      const sway = Math.sin(t * SWAY_SPEED + f.phase + u * TRAVEL) * SWAY_AMP * (0.12 + 0.88 * u * u) * unit * current;
      f.px[s] = f.baseX + sway + u * u * LEAN * unit * current;
      f.py[s] = f.floorY - u * f.len;
    }
    ctx.beginPath();
    ctx.moveTo(f.px[0], f.py[0]);
    for (let s = 1; s <= SEGMENTS; s++) ctx.lineTo(f.px[s], f.py[s]);
    ctx.strokeStyle = f.shade ? '#1e4a36' : '#24573f';
    ctx.lineWidth = 5 * unit;
    ctx.stroke();

    ctx.beginPath();
    for (let s = LEAF_EVERY; s <= SEGMENTS; s += LEAF_EVERY) {
      const side = ((s / LEAF_EVERY) % 2) * 2 - 1;
      const ta = Math.atan2(f.py[s] - f.py[s - 1], f.px[s] - f.px[s - 1]);
      const la = ta + side * (1.05 + Math.sin(t * 1.3 + f.phase + s) * 0.07) + current * 0.28;
      const bl = LEAF_LEN * unit * f.grow * (0.55 + 0.45 * (s / SEGMENTS));
      const bx = f.px[s];
      const by = f.py[s];
      const c1x = bx + Math.cos(la - side * 0.4) * bl * 0.55;
      const c1y = by + Math.sin(la - side * 0.4) * bl * 0.55;
      const tx = bx + Math.cos(la + current * 0.22) * bl;
      const ty = by + Math.sin(la + current * 0.22) * bl;
      const c2x = bx + Math.cos(la + side * 0.4) * bl * 0.55;
      const c2y = by + Math.sin(la + side * 0.4) * bl * 0.55;
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(c1x, c1y, tx, ty);
      ctx.quadraticCurveTo(c2x, c2y, bx, by);
    }
    ctx.fillStyle = f.shade ? 'rgba(42, 107, 76, 0.95)' : 'rgba(53, 128, 94, 0.95)';
    ctx.fill();
  }

  for (const school of SCHOOLS) {
    const span = W + 180;
    for (let i = 0; i < school.count; i++) {
      const off = wrap(t * school.speed + i * 64 + school.fy * 97, span);
      const fx = school.dir === 1 ? off - 90 : W + 90 - off;
      const fy = H * school.fy + Math.sin(t * 0.7 + i * 1.3) * 12 + Math.sin(i * 2.6) * 8;
      const sc = school.size * unit;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(school.dir * sc, sc);
      ctx.rotate(Math.sin(t * 0.8 + i) * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 5.6, 0, 0, Math.PI * 2);
      const wag = Math.sin(t * 7 + i * 2.1) * 4;
      ctx.moveTo(-14, 0);
      ctx.lineTo(-22, -5.5 + wag);
      ctx.lineTo(-22, 5.5 + wag);
      ctx.closePath();
      ctx.fillStyle = 'rgba(8, 36, 32, 0.95)';
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.beginPath();
  for (const bb of bubbles) {
    const by = wrap(bb.y0 - t * bb.spd, floorY + 24);
    const bx = bb.x0 + Math.sin(t * 1.8 + bb.ph) * 7;
    ctx.moveTo(bx + bb.r, by);
    ctx.arc(bx, by, bb.r, 0, Math.PI * 2);
  }
  ctx.strokeStyle = 'rgba(230, 248, 244, 0.4)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  const kn = (0.4 + current).toFixed(1);
  if (kn !== lastKn) {
    lastKn = kn;
    readout.textContent = `${kn} kn`;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

build();
render(performance.now());
new ResizeObserver(build).observe(hero);
requestAnimationFrame(frame);
