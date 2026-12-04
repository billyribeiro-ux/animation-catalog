/**
 * Chronometer rings. The static dial — ivory face, 240-tick chapter ring, Roman hour
 * numerals, brand, beats sub-dial — is baked once per resize into an offscreen canvas; every
 * frame then blits it and draws only the moving parts: the seconds, minutes and hours
 * progress arcs, the beats needle and a ticking digital readout, all swept smoothly from the
 * real clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DIAL_X = 0.62;        // dial centre as a fraction of width (falls back to 0.5 when narrow)
const BEAT_SECONDS = 4;     // one revolution of the small beats dial
const ACCENT = '#d4482c';
const MINUTE_COLOR = '#7fa3c4';
const HOUR_COLOR = '#26303c';
const INK = '#1d2530';
const IVORY = '#f1ebdb';
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// The dial uses the catalog serif and sans inside canvas, so load them before baking.
try {
  await Promise.all([
    document.fonts.load('500 28px "Lora Var"'),
    document.fonts.load('600 10px "Inter Var"'),
  ]);
} catch {
  /* canvas falls back to system serif/sans */
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let R = 1;
const bg = document.createElement('canvas');
const bctx = bg.getContext('2d');
const dial = document.createElement('canvas');
const dctx = dial.getContext('2d');

function bakeDial() {
  const size = Math.ceil(R * 2 * DPR);
  dial.width = size;
  dial.height = size;
  dctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  dctx.translate(R, R);

  // Face with a soft rim shade.
  const face = dctx.createRadialGradient(0, -R * 0.3, R * 0.2, 0, 0, R);
  face.addColorStop(0, '#f7f2e5');
  face.addColorStop(0.82, IVORY);
  face.addColorStop(1, '#ddd3bd');
  dctx.fillStyle = face;
  dctx.beginPath();
  dctx.arc(0, 0, R, 0, TAU);
  dctx.fill();

  // Outer bezel and hairline.
  dctx.strokeStyle = INK;
  dctx.lineWidth = 1.5;
  dctx.beginPath();
  dctx.arc(0, 0, R - 1, 0, TAU);
  dctx.stroke();
  dctx.lineWidth = 0.7;
  dctx.strokeStyle = 'rgba(29, 37, 48, 0.55)';
  dctx.beginPath();
  dctx.arc(0, 0, R * 0.985, 0, TAU);
  dctx.stroke();

  // Chapter ring: 240 minute ticks, every fifth heavier.
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * TAU;
    const major = i % 5 === 0;
    const r1 = R * (major ? 0.898 : 0.916);
    const r2 = R * 0.946;
    dctx.beginPath();
    dctx.moveTo(Math.sin(a) * r1, -Math.cos(a) * r1);
    dctx.lineTo(Math.sin(a) * r2, -Math.cos(a) * r2);
    dctx.lineWidth = major ? 1.6 : 0.6;
    dctx.strokeStyle = major ? 'rgba(29, 37, 48, 0.9)' : 'rgba(29, 37, 48, 0.45)';
    dctx.stroke();
  }

  // Hour ring, numerals and inner ticks.
  dctx.beginPath();
  dctx.arc(0, 0, R * 0.7, 0, TAU);
  dctx.strokeStyle = 'rgba(29, 37, 48, 0.8)';
  dctx.lineWidth = 1;
  dctx.stroke();
  dctx.textAlign = 'center';
  dctx.textBaseline = 'middle';
  dctx.fillStyle = INK;
  dctx.font = `500 ${Math.round(R * 0.1)}px "Lora Var", Georgia, serif`;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    dctx.save();
    dctx.translate(Math.sin(a) * R * 0.61, -Math.cos(a) * R * 0.61);
    dctx.fillText(ROMAN[i], 0, 0);
    dctx.restore();
    dctx.beginPath();
    dctx.moveTo(Math.sin(a) * R * 0.705, -Math.cos(a) * R * 0.705);
    dctx.lineTo(Math.sin(a) * R * 0.728, -Math.cos(a) * R * 0.728);
    dctx.lineWidth = 1.4;
    dctx.strokeStyle = INK;
    dctx.stroke();
  }

  // Brand and small print.
  dctx.fillStyle = INK;
  dctx.font = `600 ${Math.round(R * 0.052)}px "Inter Var", sans-serif`;
  if ('letterSpacing' in dctx) dctx.letterSpacing = `${R * 0.012}px`;
  dctx.fillText('MERIDIAN', 0, -R * 0.3);
  dctx.fillStyle = ACCENT;
  dctx.font = `italic 500 ${Math.round(R * 0.042)}px "Lora Var", Georgia, serif`;
  if ('letterSpacing' in dctx) dctx.letterSpacing = `${R * 0.004}px`;
  dctx.fillText('chronomètre', 0, -R * 0.22);

  // Beats sub-dial at six o'clock.
  const sy = R * 0.24;
  const sr = R * 0.155;
  dctx.strokeStyle = 'rgba(29, 37, 48, 0.8)';
  dctx.lineWidth = 1;
  dctx.beginPath();
  dctx.arc(0, sy, sr, 0, TAU);
  dctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    dctx.beginPath();
    dctx.moveTo(Math.sin(a) * sr * 0.78, sy - Math.cos(a) * sr * 0.78);
    dctx.lineTo(Math.sin(a) * sr * 0.95, sy - Math.cos(a) * sr * 0.95);
    dctx.lineWidth = i % 2 ? 0.8 : 1.5;
    dctx.strokeStyle = INK;
    dctx.stroke();
  }
  dctx.fillStyle = 'rgba(29, 37, 48, 0.75)';
  dctx.font = `600 ${Math.round(R * 0.026)}px "Inter Var", sans-serif`;
  if ('letterSpacing' in dctx) dctx.letterSpacing = `${R * 0.007}px`;
  dctx.fillText('BEATS', 0, sy + sr * 0.42);
  if ('letterSpacing' in dctx) dctx.letterSpacing = '0px';
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const narrow = W < 860;
  cx = narrow ? W * 0.5 : W * DIAL_X;
  cy = H * (narrow ? 0.62 : 0.5);
  R = Math.min(H * 0.4, (narrow ? W * 0.44 : W * 0.31));
  bg.width = canvas.width;
  bg.height = canvas.height;
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const room = bctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, Math.max(W, H) * 0.85);
  room.addColorStop(0, '#1a2028');
  room.addColorStop(1, '#0d1015');
  bctx.fillStyle = room;
  bctx.fillRect(0, 0, W, H);
  const shadow = bctx.createRadialGradient(cx, cy + R * 0.08, R * 0.6, cx, cy + R * 0.08, R * 1.22);
  shadow.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  bctx.fillStyle = shadow;
  bctx.fillRect(cx - R * 1.3, cy - R * 1.2, R * 2.6, R * 2.7);
  bakeDial();
}

function arc(r, frac, color, width) {
  if (frac <= 0.0004) return;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

const two = (v) => String(v).padStart(2, '0');

function paint(t) {
  const now = new Date();
  const ms = now.getMilliseconds();
  const s = now.getSeconds() + ms / 1000;
  const m = now.getMinutes() + s / 60;
  const h = (now.getHours() % 12) + m / 60;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(bg, 0, 0, W, H);
  ctx.drawImage(dial, cx - R, cy - R, R * 2, R * 2);

  arc(R * 0.925, s / 60, ACCENT, 6);
  arc(R * 0.79, m / 60, MINUTE_COLOR, 4);
  arc(R * 0.7, h / 12, HOUR_COLOR, 4);

  // Beats needle: one revolution per BEAT_SECONDS.
  const ba = ((t / BEAT_SECONDS) % 1) * TAU;
  const bx = cx + Math.sin(ba) * R * 0.115;
  const by = cy + R * 0.24 - Math.cos(ba) * R * 0.115;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.sin(ba) * R * 0.03, cy + R * 0.24 + Math.cos(ba) * R * 0.03);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy + R * 0.24, R * 0.017, 0, TAU);
  ctx.fill();

  // Ticking digital readout under the brand.
  ctx.fillStyle = INK;
  ctx.font = `500 ${Math.round(R * 0.052)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`,
    cx,
    cy - R * 0.115
  );
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.026, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(29, 37, 48, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function frame(now) {
  paint(now / 1000);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
paint(0);
requestAnimationFrame(frame);
