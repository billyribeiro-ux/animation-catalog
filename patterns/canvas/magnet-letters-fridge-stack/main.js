/**
 * Fridge-magnet letters with simple physics. Each tile is a verlet particle with a circular
 * collider: gravity pulls, pairwise impulses separate overlaps, the door frame walls them in,
 * and tangential relative velocity feeds a little spin. Pressing grabs the nearest tile and
 * carries it; releasing throws it with the pointer's velocity (or pops the whole pile when
 * pressed on empty metal), so every drop re-tosses the letters. Tiles are prerendered
 * sprites, so the frame loop only blits twelve images.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['FRIDGE', 'POETRY'];
const TILE = 62;        // tile size in CSS px
const GRAVITY = 1500;   // px / s²
const SUBSTEPS = 3;     // physics sub-steps per frame
const RADIUS = 0.44;    // collider radius as a share of the tile
const THROW = 0.85;     // share of the pointer velocity kept on release
const MIN_TOSS = 300;   // minimum upward speed on release, px/s
const POP_RADIUS = 260; // presses farther than this from any tile pop the pile instead
// -----------------------------------------------------------------------------------------------

const door = document.querySelector('.door');
const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const COLORS = ['#d94f35', '#3e6fd9', '#37a45c', '#e6b23a', '#8a5bd0', '#2fb0c9'];
const QUARTER = Math.PI / 2;

let W = 1, H = 1;
const tiles = [];
let grabbed = null;
const pointer = { x: 0, y: 0, vx: 0, vy: 0, lastT: 0 };

function makeSprite(color, ch) {
  const s = TILE + 10;
  const cv = document.createElement('canvas');
  cv.width = Math.round(s * DPR);
  cv.height = Math.round(s * DPR);
  const a = cv.getContext('2d');
  a.scale(DPR, DPR);
  a.fillStyle = 'rgba(15, 18, 22, 0.2)';
  a.beginPath();
  a.roundRect(6.5, 9.5, TILE, TILE, 11);
  a.fill();
  const g = a.createLinearGradient(2, 2, 2, TILE + 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  g.addColorStop(0.25, 'rgba(255, 255, 255, 0)');
  g.addColorStop(0.8, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  a.fillStyle = color;
  a.beginPath();
  a.roundRect(2, 2, TILE, TILE, 11);
  a.fill();
  a.fillStyle = g;
  a.beginPath();
  a.roundRect(2, 2, TILE, TILE, 11);
  a.fill();
  a.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  a.lineWidth = 1.4;
  a.beginPath();
  a.roundRect(3, 3, TILE - 2, TILE - 2, 10);
  a.stroke();
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  a.font = `800 ${TILE * 0.52}px "Inter Var", sans-serif`;
  a.fillStyle = 'rgba(0, 0, 0, 0.28)';
  a.fillText(ch, s / 2 + 0.8, s / 2 + TILE * 0.06 + 1.4);
  a.fillStyle = '#fdfaf4';
  a.fillText(ch, s / 2 + 0.8, s / 2 + TILE * 0.06);
  return cv;
}

function layout() {
  const oldW = W, oldH = H;
  W = Math.max(200, door.clientWidth);
  H = Math.max(200, door.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (oldW > 1 && tiles.length) {
    const sx = W / oldW, sy = H / oldH;
    for (const t of tiles) {
      t.x *= sx; t.px *= sx;
      t.y *= sy; t.py *= sy;
    }
  }
  for (const t of tiles) constrain(t);
}

function constrain(t) {
  const pad = TILE * 0.56;
  const floorY = H - pad - 8;
  const ceilY = pad * 0.5;
  const leftX = pad;
  const rightX = W - pad;
  if (t.y > floorY) { t.y = floorY; t.py = t.y + (t.y - t.py) * 0.55; }
  if (t.y < ceilY) { t.y = ceilY; t.py = t.y + (t.y - t.py) * 0.55; }
  if (t.x < leftX) { t.x = leftX; t.px = t.x + (t.x - t.px) * 0.55; }
  if (t.x > rightX) { t.x = rightX; t.px = t.x + (t.x - t.px) * 0.55; }
}

function physics(h) {
  for (const t of tiles) {
    if (t === grabbed) {
      t.px = t.x;
      t.py = t.y;
      t.x += (pointer.x - t.x) * 0.5;
      t.y += (pointer.y - t.y) * 0.5;
      t.av *= 0.9;
    } else {
      const vx = (t.x - t.px) * 0.996;
      const vy = (t.y - t.py) * 0.996;
      t.px = t.x;
      t.py = t.y;
      t.x += vx;
      t.y += vy + GRAVITY * h * h;
      t.ang += t.av * h;
      t.av *= 0.99;
    }
  }
  const minD = TILE * RADIUS * 2;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < tiles.length; i++) {
      for (let j = i + 1; j < tiles.length; j++) {
        const a = tiles[i], b = tiles[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD || d2 < 0.01) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, ny = dy / d;
        const overlap = (minD - d) * 0.5;
        const wa = a === grabbed ? 0.1 : 0.5;
        const wb = b === grabbed ? 0.1 : 0.5;
        a.x -= nx * overlap * 2 * wa;
        a.y -= ny * overlap * 2 * wa;
        b.x += nx * overlap * 2 * wb;
        b.y += ny * overlap * 2 * wb;
        const rvx = (a.x - a.px) - (b.x - b.px);
        const rvy = (a.y - a.py) - (b.y - b.py);
        const tang = rvx * -ny + rvy * nx;
        a.av = Math.max(-5, Math.min(5, a.av + tang * 0.9 / (TILE * RADIUS)));
        b.av = Math.max(-5, Math.min(5, b.av - tang * 0.9 / (TILE * RADIUS)));
      }
    }
  }
  for (const t of tiles) {
    if (t !== grabbed) {
      const flat = Math.round(t.ang / QUARTER) * QUARTER;
      t.ang += (flat - t.ang) * 0.05;
    }
    constrain(t);
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  const s = TILE + 10;
  for (const t of tiles) {
    if (t === grabbed) continue;
    ctx.save();
    ctx.translate(t.x - s / 2 + 1, t.y - s / 2 + 1);
    ctx.rotate(t.ang);
    ctx.drawImage(t.sprite, -s / 2 - 1, -s / 2 - 1, s, s);
    ctx.restore();
  }
  if (grabbed) {
    ctx.save();
    ctx.translate(grabbed.x - s / 2 + 1, grabbed.y - s / 2 + 1);
    ctx.rotate(grabbed.ang);
    ctx.drawImage(grabbed.sprite, -s / 2 - 1, -s / 2 - 1, s, s);
    ctx.restore();
  }
}

function tileAt(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const t of tiles) {
    const d = (t.x - x) * (t.x - x) + (t.y - y) * (t.y - y);
    if (d < bestD) { bestD = d; best = t; }
  }
  return bestD <= POP_RADIUS * POP_RADIUS ? best : null;
}

canvas.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  const rect = canvas.getBoundingClientRect();
  pointer.x = ev.clientX - rect.left;
  pointer.y = ev.clientY - rect.top;
  pointer.lastT = ev.timeStamp;
  pointer.vx = 0;
  pointer.vy = 0;
  const t = tileAt(pointer.x, pointer.y);
  if (t) {
    grabbed = t;
  } else {
    for (const t2 of tiles) {
      t2.py = t2.y - (120 + Math.random() * 160);
      t2.px = t2.x + (Math.random() - 0.5) * 260;
      t2.av += (Math.random() - 0.5) * 8;
    }
  }
});

canvas.addEventListener('pointermove', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = ev.clientX - rect.left;
  const y = ev.clientY - rect.top;
  const dt = Math.max(0.006, (ev.timeStamp - pointer.lastT) / 1000);
  pointer.lastT = ev.timeStamp;
  pointer.vx = pointer.vx * 0.5 + ((x - pointer.x) / dt) * 0.5;
  pointer.vy = pointer.vy * 0.5 + ((y - pointer.y) / dt) * 0.5;
  pointer.x = x;
  pointer.y = y;
});

function release() {
  if (!grabbed) return;
  const h = 1 / 60;
  let vx = Math.max(-1100, Math.min(1100, pointer.vx)) * THROW;
  let vy = Math.max(-1100, Math.min(1100, pointer.vy)) * THROW;
  if (vy > -MIN_TOSS) vy = -(MIN_TOSS + Math.random() * 150);
  vx += (Math.random() - 0.5) * 220;
  grabbed.px = grabbed.x - vx * h;
  grabbed.py = grabbed.y - vy * h;
  grabbed.av += (Math.random() - 0.5) * 9;
  grabbed = null;
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

const letters = WORDS.join('').split('');
Promise.all([
  document.fonts.load(`800 ${TILE * 0.52}px "Inter Var"`),
]).then(() => {
  letters.forEach((ch, i) => {
    const x = W * (0.16 + 0.68 * (i % 6) / 5) + (Math.random() - 0.5) * 14;
    const y = -TILE * (0.8 + (i / 6) * 2.6 + Math.random() * 0.6);
    tiles.push({
      ch, sprite: makeSprite(COLORS[i % COLORS.length], ch),
      x, y, px: x - (Math.random() - 0.5) * 60, py: y,
      ang: (Math.random() - 0.5) * 0.7, av: (Math.random() - 0.5) * 4,
    });
  });
  layout();
  let last = null;
  function frame(now) {
    if (last === null) last = now;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    const h = dt / SUBSTEPS;
    for (let i = 0; i < SUBSTEPS; i++) physics(h);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});

new ResizeObserver(layout).observe(door);
