/**
 * Magnetic dot attraction. Each bead of a dark lattice owns a spring whose rest position
 * slides toward the pointer inside a falloff radius, so the grid bunches into a glowing
 * cluster with a slight overshoot — visible spring tension. Strongly pulled beads grow a
 * hairline thread to the pointer. Beads are blitted from a pre-rendered sprite ramp.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 27; // px between lattice neighbours
const FIELD_RADIUS = 200; // px radius of the attraction falloff
const PULL = 0.6; // share of the distance to the pointer a bead covers at the centre
const STIFFNESS = 70; // spring strength; deliberately underdamped for visible tension
const DAMPING = 11; // spring friction; critical would be about 16.7
const BEAD = 2.2; // bead radius at rest, px
const DIM = [96, 104, 118]; // bead colour at rest
const LIT = [255, 196, 107]; // bead colour when fully captured
const THREAD_MIN = 0.16; // displacement (share of PULL) before a bead grows a thread
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-field]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');

const SPRITES = [];
for (let i = 0; i < 9; i++) {
  const t = i / 8;
  const c = DIM.map((v, j) => Math.round(v + (LIT[j] - v) * t));
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 12;
  const g = sprite.getContext('2d');
  g.fillStyle = `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  g.beginPath();
  g.arc(6, 6, 5, 0, Math.PI * 2);
  g.fill();
  SPRITES.push(sprite);
}
// A soft amber halo for the attractor, rendered once and blitted every frame.
const HALO = (() => {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const g = sprite.getContext('2d');
  const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255, 196, 107, 0.5)');
  glow.addColorStop(1, 'rgba(255, 196, 107, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 64, 64);
  return sprite;
})();
const CORE = (() => {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 8;
  const g = sprite.getContext('2d');
  g.fillStyle = '#ffc46b';
  g.beginPath();
  g.arc(4, 4, 3.4, 0, Math.PI * 2);
  g.fill();
  return sprite;
})();

const dots = [];
let width = 0;
let height = 0;
let px = -1e4;
let py = -1e4;
let hudTick = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = width;
  canvas.height = height;
  dots.length = 0;
  const cols = Math.ceil(width / SPACING) + 1;
  const rows = Math.ceil(height / SPACING) + 1;
  const ox = (width - (cols - 1) * SPACING) / 2;
  const oy = (height - (rows - 1) * SPACING) / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hx = ox + c * SPACING;
      const hy = oy + r * SPACING;
      dots.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, tx: hx, ty: hy, s: 0 });
    }
  }
}

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});
document.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) {
    px = -1e4;
    py = -1e4;
  }
});

const smooth = (t) => t * t * (3 - 2 * t);

function physics(h) {
  const active = px > -100;
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    let s = 0;
    if (active) {
      const dx = d.hx - px;
      const dy = d.hy - py;
      s = smooth(Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / FIELD_RADIUS));
    }
    d.s = s;
    d.tx = d.hx + (px - d.hx) * PULL * s;
    d.ty = d.hy + (py - d.hy) * PULL * s;
    d.vx += ((d.tx - d.x) * STIFFNESS - d.vx * DAMPING) * h;
    d.vy += ((d.ty - d.y) * STIFFNESS - d.vy * DAMPING) * h;
    d.x += d.vx * h;
    d.y += d.vy * h;
  }
}

function render(now) {
  ctx.clearRect(0, 0, width, height);
  const size = BEAD * 2;
  // Tension threads: one path for every pulled bead, stroked once.
  ctx.beginPath();
  let captured = 0;
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    if (d.s > THREAD_MIN && px > -100) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(px, py);
    }
    if (d.s > 0.1) captured++;
  }
  ctx.strokeStyle = 'rgba(255, 196, 107, 0.15)';
  ctx.lineWidth = 1;
  ctx.stroke();
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    ctx.drawImage(SPRITES[Math.min(8, (d.s * 9) | 0)], d.x - BEAD, d.y - BEAD, size, size);
  }
  if (px > -100) {
    ctx.globalAlpha = 0.5 + 0.15 * Math.sin(now * 0.004);
    ctx.drawImage(HALO, px - 32, py - 32, 64, 64);
    ctx.globalAlpha = 1;
    ctx.drawImage(CORE, px - 4, py - 4, 8, 8);
  }
  if (++hudTick % 10 === 0) countEl.textContent = String(captured);
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min((now - previous) / 1000, 0.1);
  previous = now;
  const steps = Math.max(1, Math.min(5, Math.ceil(dt / 0.02)));
  for (let s = 0; s < steps; s++) physics(dt / steps);
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
