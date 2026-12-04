/**
 * Magnetic dot repulsion. A dense lattice of beads is pushed away from the pointer through a
 * smooth falloff and springs home when it passes — iron filings parting around a magnet.
 * Displaced beads warm from ink to ember so the field's shape reads at a glance. Beads are
 * blitted from a pre-rendered sprite ramp, which keeps the software-rendered frame cheap.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 27; // px between lattice neighbours
const FIELD_RADIUS = 170; // px radius of the repulsion falloff
const PUSH = 46; // px a bead is displaced at the falloff's centre
const STIFFNESS = 150; // spring strength pulling a bead to its displaced target
const DAMPING = 19; // spring friction; ~24.5 would be critical
const BEAD = 2.3; // bead radius at rest, px
const INK = [34, 31, 26]; // bead colour at rest
const EMBER = [194, 65, 12]; // bead colour at full displacement
const MAX_DT = 0.1; // seconds; wall-clock clamp for one frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-field]');
const ctx = canvas.getContext('2d');

// Nine bead sprites from ink to ember, so per-bead colour is a lookup, not a per-frame string.
const SPRITES = [];
for (let i = 0; i < 9; i++) {
  const t = i / 8;
  const c = INK.map((v, j) => Math.round(v + (EMBER[j] - v) * t));
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 12;
  const g = sprite.getContext('2d');
  g.fillStyle = `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  g.beginPath();
  g.arc(6, 6, 5, 0, Math.PI * 2);
  g.fill();
  SPRITES.push(sprite);
}
// A hairline ring that marks the pointer itself.
const RING = (() => {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 44;
  const g = sprite.getContext('2d');
  g.strokeStyle = 'rgba(194, 65, 12, 0.5)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(22, 22, 15, 0, Math.PI * 2);
  g.stroke();
  return sprite;
})();

const dots = [];
let width = 0;
let height = 0;
let px = -1e4;
let py = -1e4;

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
      dots.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, tx: hx, ty: hy });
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
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const dx = d.x - px;
    const dy = d.y - py;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < FIELD_RADIUS && dist > 0.01) {
      const push = (smooth(1 - dist / FIELD_RADIUS) * PUSH) / dist;
      d.tx = d.hx + dx * push;
      d.ty = d.hy + dy * push;
    } else {
      d.tx = d.hx;
      d.ty = d.hy;
    }
    d.vx += ((d.tx - d.x) * STIFFNESS - d.vx * DAMPING) * h;
    d.vy += ((d.ty - d.y) * STIFFNESS - d.vy * DAMPING) * h;
    d.x += d.vx * h;
    d.y += d.vy * h;
  }
}

function render() {
  ctx.clearRect(0, 0, width, height);
  const size = BEAD * 2;
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const dx = d.x - d.hx;
    const dy = d.y - d.hy;
    const disp = Math.min(1, Math.sqrt(dx * dx + dy * dy) / PUSH);
    ctx.drawImage(SPRITES[Math.min(8, (disp * 9) | 0)], d.x - BEAD, d.y - BEAD, size, size);
  }
  if (px > -100) ctx.drawImage(RING, px - 22, py - 22);
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min((now - previous) / 1000, MAX_DT);
  previous = now;
  // Wall-clock sub-steps, so slow frames advance the springs by the same amount as fast ones.
  const steps = Math.max(1, Math.min(5, Math.ceil(dt / 0.02)));
  for (let s = 0; s < steps; s++) physics(dt / steps);
  render();
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
