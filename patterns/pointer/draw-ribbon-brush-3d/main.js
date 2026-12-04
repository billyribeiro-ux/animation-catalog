/**
 * Calligraphic ribbon brush.
 *
 * The stroke is a strip of filled quads. Each pointer segment gives a direction, whose
 * perpendicular sets the strip's two edges; the strip's width tapers with pointer speed
 * (slow is broad, fast is thin). A phase value advances with distance travelled and with
 * turning, and the quad's fill lightness is keyed to cos(phase) — so the flat ribbon reads
 * as a twisting 3D band with light sweeping across it. A specimen swash is drawn once at
 * load so the brush shows itself before the first gesture.
 */

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

// --- Tunables ---------------------------------------------------------------------------------
const W_MAX = 26; // ribbon width when drawing slowly
const W_MIN = 3.5; // ribbon width at speed
const TAPER_SPEED = 2.2; // px/ms of pointer speed at which the ribbon reaches W_MIN
const WIDTH_SMOOTH = 0.3; // how quickly width glides toward the taper target
const TWIST_PER_PX = 0.045; // radians of twist per px travelled
const TURN_GAIN = 0.9; // extra twist radians per radian of turning
const BASE_LIGHT = 42; // hsl lightness of the ink at phase 0
const LIGHT_AMP = 20; // lightness swing as the ribbon twists
// ---------------------------------------------------------------------------------------------

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let started = false;
let px = 0;
let py = 0;
let lastTime = 0;
let prevL = null;
let prevR = null;
let prevDir = null;
let width = W_MAX * 0.5;
let phase = 0;

function sizeCanvas() {
  const rect = hero.getBoundingClientRect();
  const snapshot = document.createElement('canvas');
  snapshot.width = canvas.width;
  snapshot.height = canvas.height;
  if (snapshot.width > 0) snapshot.getContext('2d').drawImage(canvas, 0, 0);
  canvas.width = Math.max(1, Math.round(rect.width * DPR));
  canvas.height = Math.max(1, Math.round(rect.height * DPR));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (snapshot.width > 0) {
    ctx.drawImage(snapshot, 0, 0, snapshot.width, snapshot.height, 0, 0, rect.width, rect.height);
  }
}

function begin(x, y, time) {
  started = true;
  px = x;
  py = y;
  lastTime = time;
  width = W_MAX * 0.5;
  phase = 0;
  prevDir = null;
  prevL = { x, y: y - width / 2 };
  prevR = { x, y: y + width / 2 };
}

function step(x, y, time) {
  if (!started) {
    begin(x, y, time);
    return;
  }
  const dx = x - px;
  const dy = y - py;
  const len = Math.hypot(dx, dy);
  if (len < 0.6) return;
  const dtMs = Math.max(time - lastTime, 1);
  const speed = len / dtMs;
  const taper = Math.max(0, 1 - speed / TAPER_SPEED);
  width += (W_MIN + (W_MAX - W_MIN) * taper - width) * WIDTH_SMOOTH;

  const dir = { x: dx / len, y: dy / len };
  if (prevDir) {
    const dot = Math.max(-1, Math.min(1, prevDir.x * dir.x + prevDir.y * dir.y));
    const turn = Math.acos(dot);
    phase += len * TWIST_PER_PX + turn * TURN_GAIN;
  }
  prevDir = dir;

  const nx = -dir.y;
  const ny = dir.x;
  const half = width / 2;
  const curL = { x: x + nx * half, y: y + ny * half };
  const curR = { x: x - nx * half, y: y - ny * half };

  const light = BASE_LIGHT + LIGHT_AMP * Math.cos(phase);
  ctx.fillStyle = `hsl(230, 16%, ${light.toFixed(1)}%)`;
  ctx.beginPath();
  ctx.moveTo(prevL.x, prevL.y);
  ctx.lineTo(curL.x, curL.y);
  ctx.lineTo(curR.x, curR.y);
  ctx.lineTo(prevR.x, prevR.y);
  ctx.closePath();
  ctx.fill();

  const facing = Math.cos(phase);
  if (facing > 0.25) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(prevL.x, prevL.y);
    ctx.lineTo(curL.x, curL.y);
    ctx.stroke();
  } else if (facing < -0.25) {
    ctx.strokeStyle = 'rgba(23, 26, 38, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(prevR.x, prevR.y);
    ctx.lineTo(curR.x, curR.y);
    ctx.stroke();
  }

  px = x;
  py = y;
  lastTime = time;
  prevL = curL;
  prevR = curR;
}

// A specimen swash so the brush shows itself before the first gesture.
function specimen() {
  const w = canvas.width / DPR;
  const h = canvas.height / DPR;
  const p0 = { x: w * 0.66, y: h * 0.38 };
  const c1 = { x: w * 0.82, y: h * 0.1 };
  const c2 = { x: w * 0.99, y: h * 0.55 };
  const p3 = { x: w * 0.78, y: h * 0.74 };
  const steps = 90;
  let prev = p0;
  begin(p0.x, p0.y, performance.now());
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const point = {
      x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p3.y,
    };
    const dist = Math.hypot(point.x - prev.x, point.y - prev.y);
    step(point.x, point.y, lastTime + dist / 1.1);
    prev = point;
  }
}

hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  step(e.clientX - rect.left, e.clientY - rect.top, e.timeStamp);
});
hero.addEventListener('pointerdown', (e) => {
  const rect = hero.getBoundingClientRect();
  begin(e.clientX - rect.left, e.clientY - rect.top, e.timeStamp);
});
hero.addEventListener('pointerleave', () => {
  started = false;
});
window.addEventListener('resize', () => {
  sizeCanvas();
  started = false;
});

sizeCanvas();
specimen();
