/**
 * Hex dome field. A wall of flat-top hexagonal tiles reads its distance from a smoothed
 * pointer point and lifts by a gaussian falloff, tilting with the dome's slope (each face is
 * squashed vertically by that tilt and shifted toward the crest) and shading from slate to
 * sage-teal toward the top. Faces are batched into lightness bands so the whole wall costs
 * about ten fill calls per frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEX = 30; // hexagon circumradius, px
const DOME_RADIUS = 240; // falloff radius of the dome, px
const LIFT = 88; // height of the dome crest, px
const FOLLOW = 8.5; // how fast the field chases the pointer, per second
const SHIMMER = 0.05; // ambient ripple amplitude across the wall
const BANDS = 9; // lightness bands in the stepped shading
// ---------------------------------------------------------------------------------------------

const LEVELS = [
  '#141a22', '#18212b', '#1e2833', '#26333f', '#2f414d',
  '#3a505c', '#47626b', '#5a7d7d', '#79c2ae',
];
const GROUT = '#0a0e12';
const WALL = '#080b0f';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const crest = document.querySelector('[data-crest]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let tiles = 0;
let cx, cy, band, offX, offY, squash, radii; // per-tile scratch, written every frame
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
let time = 0;

function resize() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const stepX = HEX * 1.5;
  const stepY = HEX * Math.sqrt(3);
  const cols = Math.ceil((W + HEX * 4) / stepX) + 1;
  const rows = Math.ceil((H + HEX * 4) / stepY) + 2;
  tiles = cols * rows;
  cx = new Float32Array(tiles);
  cy = new Float32Array(tiles);
  band = new Uint8Array(tiles);
  offX = new Float32Array(tiles);
  offY = new Float32Array(tiles);
  squash = new Float32Array(tiles);
  radii = new Float32Array(tiles);
  let index = 0;
  for (let col = -1; col < cols; col++) {
    const x = col * stepX;
    const dip = col % 2 ? stepY / 2 : 0;
    for (let row = -1; row < rows; row++) {
      cx[index] = x;
      cy[index] = row * stepY + dip;
      index++;
    }
  }
  tiles = index;
  pointer.x = W / 2;
  pointer.y = H / 2;
}

function hexPath(context, px, py, r, sq, ox, oy) {
  context.moveTo(px + ox + r, py + oy);
  for (let k = 1; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    context.lineTo(px + ox + Math.cos(a) * r, py + oy + Math.sin(a) * r * sq);
  }
  context.closePath();
}

function wallQuads(context, px, py, r, sq, ox, oy, wall) {
  for (let k = 0; k < 3; k++) {
    const a1 = (k * Math.PI) / 3;
    const a2 = ((k + 1) * Math.PI) / 3;
    const x1 = px + ox + Math.cos(a1) * r;
    const y1 = py + oy + Math.sin(a1) * r * sq;
    const x2 = px + ox + Math.cos(a2) * r;
    const y2 = py + oy + Math.sin(a2) * r * sq;
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.lineTo(x2, y2 + wall);
    context.lineTo(x1, y1 + wall);
    context.closePath();
  }
}

function evaluate() {
  let peak = 0;
  for (let i = 0; i < tiles; i++) {
    const dx = cx[i] - pointer.sx;
    const dy = cy[i] - pointer.sy;
    const d = Math.sqrt(dx * dx + dy * dy) + 0.001;
    const ripple = 1 + SHIMMER * Math.sin(time * 1.4 + (cx[i] + cy[i]) * 0.012);
    const h = LIFT * Math.exp(-((d / DOME_RADIUS) ** 2)) * ripple;
    const share = h / LIFT;
    const tilt = Math.min(0.72, share * Math.min(1, d / DOME_RADIUS) * 1.55);
    band[i] = Math.min(BANDS - 1, Math.floor(share * BANDS));
    offX[i] = (-dx / d) * h * 0.22;
    offY[i] = -h - (dy / d) * h * 0.22;
    squash[i] = 1 - tilt * 0.5;
    radii[i] = HEX * 0.94 * (1 + share * 0.1);
    if (h > peak) peak = h;
  }
  return peak;
}

function draw(peak) {
  ctx.fillStyle = GROUT;
  ctx.fillRect(0, 0, W, H);

  // Extrusion walls, batched into one dark fill under the lifted faces.
  ctx.beginPath();
  for (let i = 0; i < tiles; i++) {
    if (offY[i] > -1.2) continue;
    wallQuads(ctx, cx[i], cy[i], radii[i], squash[i], offX[i], offY[i], -offY[i] * 0.5);
  }
  ctx.fillStyle = WALL;
  ctx.fill();

  // Faces, batched per lightness band.
  for (let b = 0; b < BANDS; b++) {
    let started = false;
    for (let i = 0; i < tiles; i++) {
      if (band[i] !== b) continue;
      if (!started) {
        ctx.beginPath();
        started = true;
      }
      hexPath(ctx, cx[i], cy[i], radii[i], squash[i], offX[i], offY[i]);
    }
    if (started) {
      ctx.fillStyle = LEVELS[b];
      ctx.fill();
    }
  }
  crest.textContent = String(Math.round((peak / LIFT) * 100)).padStart(2, '0') + '%';
}

window.addEventListener('pointermove', (event) => {
  const box = hero.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
});

new ResizeObserver(resize).observe(hero);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  time += dt;
  pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-FOLLOW * dt));
  pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-FOLLOW * dt));
  const peak = evaluate();
  draw(peak);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
