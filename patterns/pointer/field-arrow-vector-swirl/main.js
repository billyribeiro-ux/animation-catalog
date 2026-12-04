/**
 * Vector arrow vortex. A grid of arrows drifts on a slow idle heading; inside the pointer's
 * falloff each arrow blends toward the tangent of the circle around it, so the field reads as
 * a swirling vortex whose strength fades with distance. Arrows lengthen, brighten and turn
 * faster as the local curl grows.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 54; // px between arrows
const FIELD_RADIUS = 280; // px radius of the vortex falloff
const TURN_RATE = 6; // rad/s the arrows align at
const DRIFT = 0.1; // rad/s of the slow idle rotation
const REST_ANGLE = 0.5; // base idle heading, radians
const SLATE = [140, 175, 195]; // arrow colour at rest
const ICE = [172, 226, 255]; // arrow colour at full curl
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-field]');
const ctx = canvas.getContext('2d');
const curlEl = document.querySelector('[data-curl]');
const flowEl = document.querySelector('[data-hud2]');

const arrows = [];
let width = 0;
let height = 0;
let px = -1e4;
let py = -1e4;
let hudTick = 0;
let maxCurl = 0;

// Six colour buckets from slate to ice with the alpha baked in.
const STROKES = [];
for (let i = 0; i < 6; i++) {
  const t = i / 5;
  const c = SLATE.map((v, j) => Math.round(v + (ICE[j] - v) * t));
  STROKES.push(`rgba(${c[0]}, ${c[1]}, ${c[2]}, ${(0.7 + 0.3 * t).toFixed(2)})`);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = width;
  canvas.height = height;
  arrows.length = 0;
  const cols = Math.ceil(width / SPACING) + 1;
  const rows = Math.ceil(height / SPACING) + 1;
  const ox = (width - (cols - 1) * SPACING) / 2;
  const oy = (height - (rows - 1) * SPACING) / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      arrows.push({ x: ox + c * SPACING, y: oy + r * SPACING, a: REST_ANGLE, s: 0 });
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
const shortAngle = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

function physics(h, t) {
  const active = px > -100;
  maxCurl = 0;
  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    // The idle heading: a slow shared rotation plus a gentle position-bound sway.
    const rest = REST_ANGLE + t * DRIFT + 0.22 * Math.sin(t * 0.6 + (a.x + a.y) * 0.006);
    let s = 0;
    if (active) {
      const dx = a.x - px;
      const dy = a.y - py;
      s = smooth(Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / FIELD_RADIUS));
      // Tangent of the circle around the pointer: the radial vector rotated a quarter turn.
      const tangent = Math.atan2(dy, dx) + Math.PI / 2;
      a.target = rest + shortAngle(rest, tangent) * s;
    } else {
      a.target = rest;
    }
    a.s = s;
    if (s > maxCurl) maxCurl = s;
    a.a += shortAngle(a.a, a.target) * (1 - Math.exp(-h * TURN_RATE * (0.5 + s)));
  }
}

function render() {
  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    const len = 12 + 13 * a.s;
    const half = len / 2;
    const ca = Math.cos(a.a);
    const sa = Math.sin(a.a);
    const tipX = a.x + ca * half;
    const tipY = a.y + sa * half;
    const tailX = a.x - ca * half;
    const tailY = a.y - sa * half;
    const head = a.a + Math.PI;
    const hl = 4.5 + 3.5 * a.s;
    ctx.strokeStyle = STROKES[Math.min(5, (a.s * 6) | 0)];
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tipX, tipY);
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + Math.cos(head - 0.5) * hl, tipY + Math.sin(head - 0.5) * hl);
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + Math.cos(head + 0.5) * hl, tipY + Math.sin(head + 0.5) * hl);
    ctx.stroke();
  }
  if (px > -100) {
    ctx.strokeStyle = 'rgba(141, 216, 255, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
}

let previous = performance.now();
function frame(now) {
  const t = now / 1000;
  const dt = Math.min((now - previous) / 1000, 0.1);
  previous = now;
  const steps = Math.max(1, Math.min(4, Math.ceil(dt / 0.025)));
  for (let s = 0; s < steps; s++) physics(dt / steps, t);
  render();
  if (++hudTick % 10 === 0) {
    curlEl.textContent = `${String(Math.round(maxCurl * 100)).padStart(3, '0')}%`;
    flowEl.textContent = px > -100 ? `flow at ${Math.round(px)} · ${Math.round(py)}` : 'flow idle';
  }
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
