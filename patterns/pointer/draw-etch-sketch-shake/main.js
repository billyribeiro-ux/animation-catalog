/**
 * Etch-a-sketch drawing with a shake-to-erase finale.
 *
 * While the pointer is held on the screen the drag is decomposed into knob steps: a chunk of
 * horizontal travel and a chunk of vertical travel alternate, so every stroke is a staircase
 * of short segments, and the two red knobs rotate by the amount they would have been turned.
 * Each segment is stamped onto an offscreen powder layer (a pale groove with a dark line in
 * it). Shaking — the button, for the gate the drag itself is the show — sweeps an erosion
 * front along the drawing: segments dissolve into filings that puff upward, tumble under
 * gravity, bounce on the ledge and fade.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 7; // px per knob step; the stylus never moves less than this
const LINE_W = 5; // dark line width
const GROOVE_W = 10; // pale groove width around the line
const ERASE_SWEEP = 0.5; // seconds for the erosion front to cross the drawing
const FILING_GRAVITY = 1350;
const FILING_LIFE = 2.4; // seconds a filing lives
const MAX_FILINGS = 2400;
const KNOB_DEG_PER_STEP = 7;
// ---------------------------------------------------------------------------------------------

const device = document.querySelector('[data-device]');
const screen = document.querySelector('[data-screen]');
const ctx = screen.getContext('2d');
const knobV = document.querySelector('[data-knob-v]');
const knobH = document.querySelector('[data-knob-h]');
const note = document.querySelector('[data-note]');
const shakeBtn = document.querySelector('[data-shake]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const W = 460;
const H = 340;

let grain = null;
let drawing = null; // offscreen powder layer with the strokes
let drawCtx = null;
const segs = []; // { x0, y0, x1, y1, cum, eraseAt }
let pathLen = 0;
const cursor = { x: W / 2, y: H / 2 };
let knobVDeg = 0;
let knobHDeg = 0;

let shaking = false;
let shakeAt = 0;
let filings = []; // { x, y, vx, vy, born }

function buildGrain() {
  grain = document.createElement('canvas');
  grain.width = Math.round(W * DPR);
  grain.height = Math.round(H * DPR);
  const g = grain.getContext('2d');
  g.scale(DPR, DPR);
  g.fillStyle = '#a2a69c';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(60, 66, 55, 0.06)' : 'rgba(235, 240, 225, 0.07)';
    g.fillRect(Math.random() * W, Math.random() * H, 1.3, 1.3);
  }
  const vig = g.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, W * 0.7);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(30, 34, 26, 0.22)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
}

function buildLayers() {
  screen.width = Math.round(W * DPR);
  screen.height = Math.round(H * DPR);
  buildGrain();
  drawing = document.createElement('canvas');
  drawing.width = Math.round(W * DPR);
  drawing.height = Math.round(H * DPR);
  drawCtx = drawing.getContext('2d');
  drawCtx.scale(DPR, DPR);
  drawCtx.lineCap = 'round';
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function stampSeg(seg) {
  drawCtx.strokeStyle = 'rgba(216, 219, 208, 0.5)';
  drawCtx.lineWidth = GROOVE_W;
  drawCtx.beginPath();
  drawCtx.moveTo(seg.x0, seg.y0);
  drawCtx.lineTo(seg.x1, seg.y1);
  drawCtx.stroke();
  drawCtx.strokeStyle = 'rgba(38, 38, 43, 0.92)';
  drawCtx.lineWidth = LINE_W;
  drawCtx.beginPath();
  drawCtx.moveTo(seg.x0, seg.y0);
  drawCtx.lineTo(seg.x1, seg.y1);
  drawCtx.stroke();
}

let accX = 0;
let accY = 0;
let last = null;
let drawingDown = false;

screen.addEventListener('pointerdown', (e) => {
  drawingDown = true;
  screen.setPointerCapture(e.pointerId);
  const rect = screen.getBoundingClientRect();
  const sx = W / rect.width;
  cursor.x = clamp((e.clientX - rect.left) * sx, 5, W - 5);
  cursor.y = clamp((e.clientY - rect.top) * (H / rect.height), 5, H - 5);
  accX = 0;
  accY = 0;
  last = { x: e.clientX, y: e.clientY };
});
screen.addEventListener('pointermove', (e) => {
  if (!drawingDown || shaking) return;
  accX += e.clientX - last.x;
  accY += e.clientY - last.y;
  last = { x: e.clientX, y: e.clientY };
  while (Math.abs(accX) >= STEP || Math.abs(accY) >= STEP) {
    let sx = 0;
    let sy = 0;
    if (Math.abs(accX) >= Math.abs(accY)) {
      if (Math.abs(accX) >= STEP) {
        sx = Math.sign(accX) * STEP;
        accX -= sx;
      } else {
        sy = Math.sign(accY) * STEP;
        accY -= sy;
      }
    } else if (Math.abs(accY) >= STEP) {
      sy = Math.sign(accY) * STEP;
      accY -= sy;
    } else {
      sx = Math.sign(accX) * STEP;
      accX -= sx;
    }
    const nx = clamp(cursor.x + sx, 5, W - 5);
    const ny = clamp(cursor.y + sy, 5, H - 5);
    if (nx !== cursor.x || ny !== cursor.y) {
      const seg = { x0: cursor.x, y0: cursor.y, x1: nx, y1: ny, cum: pathLen, eraseAt: Infinity };
      pathLen += Math.hypot(nx - cursor.x, ny - cursor.y);
      segs.push(seg);
      stampSeg(seg);
      cursor.x = nx;
      cursor.y = ny;
    }
    if (sx) {
      knobHDeg += Math.sign(sx) * KNOB_DEG_PER_STEP;
      knobH.style.transform = `rotate(${knobHDeg}deg)`;
    }
    if (sy) {
      knobVDeg += Math.sign(sy) * KNOB_DEG_PER_STEP;
      knobV.style.transform = `rotate(${knobVDeg}deg)`;
    }
  }
});
const lift = () => {
  drawingDown = false;
};
screen.addEventListener('pointerup', lift);
screen.addEventListener('pointercancel', lift);

function spawnFilings() {
  const step = Math.max(6, pathLen / MAX_FILINGS);
  const now = performance.now() / 1000;
  shakeAt = now;
  filings = [];
  for (const seg of segs) {
    seg.eraseAt = shakeAt + (seg.cum / Math.max(pathLen, 1)) * ERASE_SWEEP;
    const d = Math.hypot(seg.x1 - seg.x0, seg.y1 - seg.y0);
    for (let s = 0; s < d; s += step) {
      const f = s / d;
      filings.push({
        x: seg.x0 + (seg.x1 - seg.x0) * f,
        y: seg.y0 + (seg.y1 - seg.y0) * f,
        vx: (Math.random() - 0.5) * 220,
        vy: -Math.random() * 130 - 30,
        born: shakeAt + (seg.cum / Math.max(pathLen, 1)) * ERASE_SWEEP,
        tone: Math.random(),
      });
    }
  }
  device.classList.add('shaking');
}

function shake() {
  if (shaking) return;
  if (segs.length) {
    shaking = true;
    spawnFilings();
  } else {
    // nothing drawn yet: give the empty frame a playful rattle anyway
    device.classList.add('shaking');
  }
}
shakeBtn.addEventListener('click', shake);
device.addEventListener('animationend', () => device.classList.remove('shaking'));

function render(now, dt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(grain, 0, 0, W, H);
  if (!shaking) {
    ctx.drawImage(drawing, 0, 0, W, H);
  } else {
    ctx.lineCap = 'round';
    for (const seg of segs) {
      if (now >= seg.eraseAt) continue;
      ctx.strokeStyle = 'rgba(38, 38, 43, 0.92)';
      ctx.lineWidth = LINE_W;
      ctx.beginPath();
      ctx.moveTo(seg.x0, seg.y0);
      ctx.lineTo(seg.x1, seg.y1);
      ctx.stroke();
    }
    let alive = 0;
    for (const f of filings) {
      const age = now - f.born;
      if (age < 0) {
        alive++;
        continue;
      }
      if (age > FILING_LIFE) continue;
      alive++;
      f.vy += FILING_GRAVITY * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= 0.99;
      if (f.y > H - 12) {
        f.y = H - 12;
        f.vy *= -0.34;
        f.vx *= 0.6;
      }
      const fade = age < 0.08 ? age / 0.08 : Math.max(0, 1 - (age - 1.4) / 1.0);
      ctx.globalAlpha = Math.max(0, Math.min(1, fade));
      ctx.fillStyle = f.tone > 0.75 ? '#77787f' : f.tone > 0.3 ? '#3f4046' : '#56575e';
      ctx.fillRect(f.x, f.y, 2.2, 3.2);
    }
    ctx.globalAlpha = 1;
    if (!alive && now > shakeAt + ERASE_SWEEP + 0.4) {
      segs.length = 0;
      pathLen = 0;
      filings = [];
      shaking = false;
      drawCtx.clearRect(0, 0, W, H);
      cursor.x = W / 2;
      cursor.y = H / 2;
      note.textContent = 'clean screen · draw again';
    }
  }
  if (!shaking && drawingDown) {
    ctx.strokeStyle = 'rgba(38, 38, 43, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cursor.x, cursor.y, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
}

let lastMs = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.04, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  render(nowMs / 1000, Math.max(0.001, dt));
  requestAnimationFrame(frame);
}

buildLayers();
requestAnimationFrame(frame);
