/**
 * Amber dot-matrix LED marquee. The headline is rasterised once into a long 1-bit strip of
 * dots; the strip scrolls dot by dot under the window. Each visible cell keeps a brightness
 * value that rises fast when its dot lights and decays slowly when it goes dark, so the
 * moving text trails a phosphor ghost. Lit cells are drawn with a prerendered glow sprite
 * plus a hot core sprite under additive compositing - no gradients are made per frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 96;
const ROWS = 14;
const SPEED = 15;         // dots per second of scroll
const RISE = 20;          // brightness approach rate when a dot lights
const FALL = 8;           // brightness decay rate when a dot goes dark but the strip is still
const GHOST_HALF = 0.4;   // dots of scroll for the ghost to halve. Decay follows scroll
                          // distance, not wall time: a time-based ghost stretches over many
                          // dots and lets neighbouring letters overlap into a smear
const SCALE_PX = 8;       // offscreen px per dot when rasterising the text
const MSG = 'LATE EDITION · GLOW THAT LINGERS · PHOSPHOR GHOSTS INCLUDED · CANVAS MARQUEE · NO PIXELS WERE HARMED · ';
// -----------------------------------------------------------------------------------------------

const bgCanvas = document.querySelector('[data-bg]');
const fxCanvas = document.querySelector('[data-fx]');
const clockEl = document.querySelector('[data-clock]');
const bg = bgCanvas.getContext('2d');
const fx = fxCanvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const buf = new Float32Array(COLS * ROWS);
let bits = null;
let stripW = 1;
let pitch = 8, innerW = COLS * 8, innerH = ROWS * 8;

// Prerendered sprites: a wide soft glow and a small hot core, both drawn once.
const glowSpr = document.createElement('canvas');
glowSpr.width = 32;
glowSpr.height = 32;
{
  const g = glowSpr.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255, 160, 30, 0.9)');
  grad.addColorStop(0.5, 'rgba(255, 130, 10, 0.28)');
  grad.addColorStop(1, 'rgba(255, 120, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
}
const coreSpr = document.createElement('canvas');
coreSpr.width = 12;
coreSpr.height = 12;
{
  const g = coreSpr.getContext('2d');
  const grad = g.createRadialGradient(6, 6, 0.5, 6, 6, 6);
  grad.addColorStop(0, '#ffe08a');
  grad.addColorStop(0.6, '#ffbe3d');
  grad.addColorStop(1, '#e8960a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 12, 12);
}

function paintBg() {
  bg.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg.fillStyle = '#0f0903';
  bg.fillRect(0, 0, innerW, innerH);
  const v = bg.createRadialGradient(innerW / 2, innerH / 2, innerH * 0.3, innerW / 2, innerH / 2, innerW * 0.72);
  v.addColorStop(0, 'rgba(0, 0, 0, 0)');
  v.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
  bg.fillStyle = v;
  bg.fillRect(0, 0, innerW, innerH);
  bg.fillStyle = 'rgba(255, 190, 70, 0.06)';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      bg.beginPath();
      bg.arc((c + 0.5) * pitch, (r + 0.5) * pitch, Math.max(0.8, pitch * 0.16), 0, Math.PI * 2);
      bg.fill();
    }
  }
}

function layout() {
  innerW = Math.max(240, bgCanvas.clientWidth || 400);
  pitch = innerW / COLS;
  innerH = pitch * ROWS;
  for (const cv of [bgCanvas, fxCanvas]) {
    cv.width = Math.round(innerW * DPR);
    cv.height = Math.round(innerH * DPR);
    cv.style.height = `${innerH}px`;
  }
  fx.setTransform(DPR, 0, 0, DPR, 0, 0);
  paintBg();
}

// Rasterise the message strip: text drawn 3x on an offscreen canvas at SCALE_PX per dot.
function buildStrip() {
  const cell = SCALE_PX;
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `800 72px "Inter Var", sans-serif`;
  const textW = measure.measureText(MSG).width;
  const canvasW = Math.ceil(textW) + 32;
  const cv = document.createElement('canvas');
  cv.width = canvasW;
  cv.height = ROWS * cell;
  const a = cv.getContext('2d');
  a.font = `800 72px "Inter Var", sans-serif`;
  a.textBaseline = 'middle';
  a.fillStyle = '#fff';
  for (let k = 0; k < 3; k++) a.fillText(MSG, 16 + k * textW, cv.height / 2 + 3);
  stripW = Math.ceil(canvasW / cell);
  bits = new Uint8Array(stripW * ROWS);
  const img = a.getImageData(0, 0, canvasW, cv.height).data;
  for (let c = 0; c < stripW; c++) {
    for (let r = 0; r < ROWS; r++) {
      const x = c * cell + 4;
      const y = r * cell + 4;
      bits[c * ROWS + r] = img[(y * canvasW + x) * 4 + 3] > 140 ? 1 : 0;
    }
  }
}

document.fonts.load('800 72px "Inter Var"').then(buildStrip);

new ResizeObserver(layout).observe(bgCanvas.parentElement);
layout();

const pad2 = (v) => String(v).padStart(2, '0');
let lastSecond = -1;

function draw(dt, t) {
  if (!bits) return;
  const pos = t * SPEED;
  const off = Math.floor(pos) % stripW;
  // Dots scrolled since the previous frame. The ghost decays with scroll distance (half
  // brightness every GHOST_HALF dots), so the trail stays about one dot long whatever the
  // frame rate; the wall-clock rate only cleans cells while nothing scrolls.
  const moved = lastPos === null ? 0 : pos - lastPos;
  lastPos = pos;
  const fall = Math.max(Math.min(1, FALL * dt), 1 - Math.pow(0.5, moved / GHOST_HALF));
  fx.clearRect(0, 0, innerW, innerH);
  fx.globalCompositeOperation = 'lighter';
  for (let c = 0; c < COLS; c++) {
    const base = ((c + off) % stripW) * ROWS;
    const px = (c + 0.5) * pitch;
    for (let r = 0; r < ROWS; r++) {
      const i = c * ROWS + r;
      const target = bits[base + r];
      let b = buf[i];
      b += (target - b) * (target ? Math.min(1, RISE * dt) : fall);
      buf[i] = b;
      if (b <= 0.12) continue;
      const py = (r + 0.5) * pitch;
      fx.globalAlpha = b * b * 0.22;
      fx.drawImage(glowSpr, px - pitch * 0.8, py - pitch * 0.8, pitch * 1.6, pitch * 1.6);
      fx.globalAlpha = Math.min(1, b * 1.9);
      fx.drawImage(coreSpr, px - pitch * 0.25, py - pitch * 0.25, pitch * 0.5, pitch * 0.5);
    }
  }
  fx.globalAlpha = 1;
  fx.globalCompositeOperation = 'source-over';
}

function tickClock() {
  const d = new Date();
  const s = d.getSeconds();
  if (s !== lastSecond) {
    lastSecond = s;
    clockEl.textContent = `LOCAL ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(s)}`;
  }
}

let last = null;
let lastPos = null;
function frame(now) {
  const t = now / 1000;
  if (last === null) last = now;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  tickClock();
  draw(dt, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
