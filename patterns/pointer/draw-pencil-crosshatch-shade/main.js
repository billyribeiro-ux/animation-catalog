/**
 * Crosshatch shading. Scrubbing the pointer stamps short graphite strokes into a persistent
 * ink layer; a coarse grid remembers how many passes have crossed each patch and rotates the
 * stroke angle one step per pass, so reworked areas darken into tone like layered hatching.
 * A third canvas draws the pencil tip and the next stroke angle under the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 14; // px of the patch grid that counts passes
const ANGLES = [-42, 26, -10, 58, 12, 78]; // stroke angle per pass, degrees
const STROKE_ALPHA = 0.2; // graphite opacity of one stroke
const STROKES_PER_DAB = 4; // parallel strokes in one dab
const SPACING = 4.5; // px between the parallel strokes
const STROKE_LEN = 18; // px length of a stroke
const DAB_STEP = 8; // px between dabs along the pointer path
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const base = plate.querySelector('[data-base]');
const ink = plate.querySelector('[data-ink]');
const pen = plate.querySelector('[data-pen]');
const bctx = base.getContext('2d');
const ictx = ink.getContext('2d');
const pctx = pen.getContext('2d');
const passesOut = document.querySelector('[data-passes]');

const passes = new Map();
const tip = { x: 0, y: 0, tx: 0, ty: 0, inside: false };
let W = 1;
let H = 1;

function build() {
  W = Math.max(1, plate.clientWidth);
  H = Math.max(1, plate.clientHeight);
  for (const c of [base, ink, pen]) {
    c.width = W;
    c.height = H;
  }
  passes.clear();
  bctx.fillStyle = '#fffcf3';
  bctx.fillRect(0, 0, W, H);
  drawStillLife();
  ictx.clearRect(0, 0, W, H);
}

// A drawing-exercise still life: a sphere and a jar over a ground line, waiting for tone.
function drawStillLife() {
  const s = Math.min(W, H);
  bctx.lineCap = 'round';
  bctx.lineWidth = 1.6;
  bctx.strokeStyle = 'rgba(52, 48, 44, 0.75)';
  bctx.beginPath();
  bctx.arc(W * 0.28, H * 0.4, s * 0.155, 0, Math.PI * 2);
  bctx.stroke();
  bctx.beginPath();
  bctx.moveTo(W * 0.42, H * 0.42);
  bctx.bezierCurveTo(W * 0.44, H * 0.3, W * 0.56, H * 0.3, W * 0.58, H * 0.42);
  bctx.lineTo(W * 0.62, H * 0.66);
  bctx.lineTo(W * 0.38, H * 0.66);
  bctx.closePath();
  bctx.stroke();
  bctx.beginPath();
  bctx.ellipse(W * 0.5, H * 0.42, W * 0.055, H * 0.02, 0, 0, Math.PI * 2);
  bctx.stroke();
  bctx.strokeStyle = 'rgba(52, 48, 44, 0.35)';
  bctx.beginPath();
  bctx.ellipse(W * 0.28, H * 0.6, s * 0.15, s * 0.038, 0, 0, Math.PI * 2);
  bctx.stroke();
  bctx.beginPath();
  bctx.ellipse(W * 0.5, H * 0.68, W * 0.11, H * 0.028, 0, 0, Math.PI * 2);
  bctx.stroke();
  bctx.strokeStyle = 'rgba(52, 48, 44, 0.55)';
  bctx.beginPath();
  bctx.moveTo(W * 0.1, H * 0.78);
  bctx.lineTo(W * 0.9, H * 0.78);
  bctx.stroke();
}

function stroke(x, y, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const nx = -sin;
  const ny = cos;
  ictx.lineCap = 'round';
  // a faint broad-side sweep under the crisp strokes builds tone faster
  ictx.strokeStyle = `rgba(52, 48, 44, 0.05)`;
  ictx.lineWidth = 5;
  ictx.beginPath();
  ictx.moveTo(x + nx * SPACING - (cos * STROKE_LEN) / 2, y + ny * SPACING - (sin * STROKE_LEN) / 2);
  ictx.lineTo(x + nx * SPACING + (cos * STROKE_LEN) / 2, y + ny * SPACING + (sin * STROKE_LEN) / 2);
  ictx.stroke();
  ictx.lineWidth = 1.4;
  for (let k = 0; k < STROKES_PER_DAB; k++) {
    const off = (k - (STROKES_PER_DAB - 1) / 2) * SPACING + (Math.random() * 2 - 1);
    const len = STROKE_LEN * (0.7 + Math.random() * 0.6);
    ictx.strokeStyle = `rgba(52, 48, 44, ${(STROKE_ALPHA + Math.random() * 0.08).toFixed(3)})`;
    ictx.beginPath();
    ictx.moveTo(x + nx * off - (cos * len) / 2, y + ny * off - (sin * len) / 2);
    ictx.lineTo(x + nx * off + (cos * len) / 2, y + ny * off + (sin * len) / 2);
    ictx.stroke();
  }
}

function dab(x, y) {
  const key = `${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`;
  const pass = passes.get(key) || 0;
  passes.set(key, pass + 1);
  const deg = ANGLES[pass % ANGLES.length] + (Math.random() * 6 - 3);
  stroke(x, y, (deg * Math.PI) / 180);
  return pass;
}

function scrub(x, y, px, py) {
  const dist = Math.hypot(x - px, y - py);
  const steps = Math.max(1, Math.ceil(dist / DAB_STEP));
  let pass = 0;
  for (let s = 0; s <= steps; s++) {
    pass = dab(px + ((x - px) * s) / steps, py + ((y - py) * s) / steps);
  }
  const deg = ANGLES[pass % ANGLES.length];
  passesOut.textContent = `pass ${String(pass + 1).padStart(2, '0')} · next ${deg}°`;
}

plate.addEventListener('pointermove', (e) => {
  const rect = base.getBoundingClientRect();
  const x = ((e.clientX - rect.left) * W) / rect.width;
  const y = ((e.clientY - rect.top) * H) / rect.height;
  if (!tip.inside) {
    tip.inside = true;
    tip.x = x;
    tip.y = y;
    tip.tx = x;
    tip.ty = y;
  } else {
    scrub(x, y, tip.tx, tip.ty);
  }
  tip.tx = x;
  tip.ty = y;
});
plate.addEventListener('pointerleave', () => {
  tip.inside = false;
});

function frame() {
  pctx.clearRect(0, 0, W, H);
  if (tip.inside) {
    tip.x += (tip.tx - tip.x) * 0.25;
    tip.y += (tip.ty - tip.y) * 0.25;
    const key = `${Math.floor(tip.tx / CELL)}:${Math.floor(tip.ty / CELL)}`;
    const pass = passes.get(key) || 0;
    const a = (ANGLES[pass % ANGLES.length] * Math.PI) / 180;
    pctx.strokeStyle = 'rgba(52, 48, 44, 0.5)';
    pctx.lineWidth = 1.4;
    pctx.lineCap = 'round';
    pctx.beginPath();
    pctx.moveTo(tip.x - Math.cos(a) * 13, tip.y - Math.sin(a) * 13);
    pctx.lineTo(tip.x + Math.cos(a) * 13, tip.y + Math.sin(a) * 13);
    pctx.stroke();
    pctx.fillStyle = '#8a4b26';
    pctx.beginPath();
    pctx.arc(tip.x, tip.y, 2.4, 0, Math.PI * 2);
    pctx.fill();
  }
  requestAnimationFrame(frame);
}

build();
new ResizeObserver(build).observe(plate);
requestAnimationFrame(frame);
