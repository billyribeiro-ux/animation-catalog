/**
 * Troxler fixation dissolve.
 *
 * A photograph fills a framed plate. While the pointer rests on the amber fixation dot at
 * the plate's centre, everything beyond a hold radius around the gaze accumulates melt and
 * fades into the page matte, fastest in the far periphery. Moving the pointer lays down a
 * trail of restoration that re-lights what the glance crossed, and the gaze itself holds an
 * open pool wherever it rests. The whole field is derived from the pointer's position and
 * its stillness clock, so any frame is a pure function of the interaction.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg';
const GRID_W = 104;        // melt-field resolution across the plate
const GRID_H = 60;
const MELT_TIME = 0.55;    // seconds of stillness for the far field to reach full melt
const MELT_MAX = 0.92;     // deepest melt; a faint ghost of the plate always remains
const RAMP_IN = 0.16;      // eccentricity (of plate half-diagonal) where melting starts
const RAMP_OUT = 0.62;     // eccentricity where the melt is complete
const HOLD_RADIUS = 0.30;  // eccentricity the gaze itself holds open
const TRAIL_RADIUS = 116;   // px a glance restores around each point it crossed
const TRAIL_TTL = 2.6;     // seconds a glance's restoration lingers
const TRAIL_SPACING = 18;  // px between recorded glance points
const TRAIL_MAX = 26;      // glance points kept
const DOT_RING_R = 26;     // fixation ring radius at 720p
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const plate = document.querySelector('[data-plate]');
const gazeEl = document.querySelector('[data-gaze]');
const stillEl = document.querySelector('[data-still]');
const dissolvedEl = document.querySelector('[data-dissolved]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const matte = [20, 22, 26]; // the page matte the plate melts into
let W = 1;
let H = 1;
let rect = { x: 0, y: 0, w: 1, h: 1 };
let halfDiag = 1;

const melt = new Float32Array(GRID_W * GRID_H);
const mask = document.createElement('canvas');
mask.width = GRID_W;
mask.height = GRID_H;
const mctx = mask.getContext('2d');
const maskData = mctx.createImageData(GRID_W, GRID_H);
for (let i = 0; i < GRID_W * GRID_H; i++) {
  maskData.data[i * 4] = matte[0];
  maskData.data[i * 4 + 1] = matte[1];
  maskData.data[i * 4 + 2] = matte[2];
}

const image = new Image();
image.src = IMAGE_SRC;
let hasImage = false;
image.onload = () => {
  hasImage = true;
};

const gaze = { x: 0, y: 0, inside: false };
let lastMoveMs = -1e9;
let trail = [];
let lastTrail = null;
let nowMs = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const box = plate.getBoundingClientRect();
  rect = { x: box.left, y: box.top, w: Math.max(8, box.width), h: Math.max(8, box.height) };
  halfDiag = Math.hypot(rect.w, rect.h) / 2;
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function onMove(event) {
  gaze.x = event.clientX;
  gaze.y = event.clientY;
  gaze.inside = true;
  lastMoveMs = nowMs;
  if (!lastTrail || Math.hypot(gaze.x - lastTrail.x, gaze.y - lastTrail.y) >= TRAIL_SPACING) {
    lastTrail = { x: gaze.x, y: gaze.y, t: nowMs };
    trail.push(lastTrail);
    if (trail.length > TRAIL_MAX) trail.shift();
  }
}
window.addEventListener('pointermove', onMove);
window.addEventListener('mousemove', onMove);
document.documentElement.addEventListener('mouseleave', () => {
  gaze.inside = false;
});

function paintFallback() {
  // A banded landscape, only used if the plate image is unavailable.
  const sky = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h * 0.62);
  sky.addColorStop(0, '#f2e6c8');
  sky.addColorStop(1, '#d9a05e');
  ctx.fillStyle = sky;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = '#7c4a34';
  ctx.beginPath();
  ctx.ellipse(rect.x + rect.w * 0.32, rect.y + rect.h * 0.95, rect.w * 0.5, rect.h * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#54301f';
  ctx.beginPath();
  ctx.ellipse(rect.x + rect.w * 0.78, rect.y + rect.h * 1.05, rect.w * 0.46, rect.h * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDot() {
  const dx = rect.x + rect.w / 2;
  const dy = rect.y + rect.h / 2;
  const unit = Math.max(0.6, Math.min(1.1, Math.min(W / 1280, H / 720)));
  const ring = DOT_RING_R * unit;
  ctx.fillStyle = 'rgba(232, 176, 106, 0.10)';
  ctx.beginPath();
  ctx.arc(dx, dy, ring * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(236, 231, 220, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(dx, dy, ring, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(dx + Math.cos(a) * (ring + 3), dy + Math.sin(a) * (ring + 3));
    ctx.lineTo(dx + Math.cos(a) * (ring + 10), dy + Math.sin(a) * (ring + 10));
    ctx.stroke();
  }
  ctx.fillStyle = '#e8b06a';
  ctx.beginPath();
  ctx.arc(dx, dy, 4.5 * unit, 0, Math.PI * 2);
  ctx.fill();
}

let prevMs = 0;
function frame(now) {
  nowMs = now;
  const dt = Math.min(0.1, Math.max(0.001, (now - prevMs) / 1000));
  prevMs = now;
  const still = gaze.inside ? Math.max(0, (now - lastMoveMs) / 1000) : 0;

  // advance the melt field
  const fill = 1 - Math.exp(-dt / MELT_TIME);
  const drain = 1 - Math.exp(-dt / (MELT_TIME * 2.4));
  trail = trail.filter((p) => nowMs - p.t < TRAIL_TTL * 1000 + 50);
  const cw = rect.w / GRID_W;
  const ch = rect.h / GRID_H;
  let sum = 0;
  for (let iy = 0; iy < GRID_H; iy++) {
    const py = rect.y + (iy + 0.5) * ch;
    const row = iy * GRID_W;
    for (let ix = 0; ix < GRID_W; ix++) {
      const i = row + ix;
      const px = rect.x + (ix + 0.5) * cw;
      const ecc = Math.hypot(px - gaze.x, py - gaze.y) / halfDiag;
      if (gaze.inside) {
        const target = MELT_MAX * smooth(RAMP_IN, RAMP_OUT, ecc);
        melt[i] += (target - melt[i]) * fill;
      } else {
        melt[i] += (0 - melt[i]) * drain;
      }
      let m = melt[i];
      if (gaze.inside) m -= (1 - smooth(0, HOLD_RADIUS, ecc)) * 1.2;
      for (let ti = 0; ti < trail.length; ti++) {
        const p = trail[ti];
        const s = 1 - (nowMs - p.t) / (TRAIL_TTL * 1000);
        if (s <= 0) continue;
        const d = Math.hypot(px - p.x, py - p.y);
        m -= s * (1 - smooth(0, TRAIL_RADIUS, d)) * 1.5;
      }
      if (m < 0) m = 0;
      else if (m > MELT_MAX) m = MELT_MAX;
      sum += m;
      maskData.data[i * 4 + 3] = Math.round(m * 255);
    }
  }

  // paint
  ctx.fillStyle = '#0c0d10';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgb(20, 22, 26)';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  if (hasImage && image.naturalWidth > 0) {
    const s = Math.max(rect.w / image.naturalWidth, rect.h / image.naturalHeight);
    const dw = image.naturalWidth * s;
    const dh = image.naturalHeight * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    ctx.drawImage(image, rect.x + (rect.w - dw) / 2, rect.y + (rect.h - dh) / 2, dw, dh);
    ctx.restore();
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    paintFallback();
    ctx.restore();
  }
  mctx.putImageData(maskData, 0, 0);
  ctx.drawImage(mask, rect.x, rect.y, rect.w, rect.h);
  drawDot();

  // readouts, derived from the drawing itself
  const pct = Math.round((sum / (GRID_W * GRID_H) / MELT_MAX) * 100);
  const dotDist = Math.hypot(gaze.x - (rect.x + rect.w / 2), gaze.y - (rect.y + rect.h / 2));
  const gazeWord = !gaze.inside ? 'AT REST' : dotDist < halfDiag * HOLD_RADIUS * 0.9 ? 'ON THE DOT' : 'SCANNING';
  if (gazeEl.textContent !== gazeWord) gazeEl.textContent = gazeWord;
  const stillWord = `${still.toFixed(1)} s`;
  if (stillEl.textContent !== stillWord) stillEl.textContent = stillWord;
  const pctWord = `${pct}%`;
  if (dissolvedEl.textContent !== pctWord) dissolvedEl.textContent = pctWord;

  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
