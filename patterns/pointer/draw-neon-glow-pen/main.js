/**
 * Neon glow pen.
 *
 * Pointer strokes are smoothed through quadratic midpoints and rendered additively in four
 * passes per segment — a wide haze, a mid glow, a tight halo and a near-white core — which
 * builds a believable neon tube without blur filters. The hue starts from a rotating
 * palette entry per stroke and travels along the line as it is drawn, so long strokes
 * shift colour like hand-bent glass.
 */

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

// --- Tunables ---------------------------------------------------------------------------------
const PASSES = [
  { width: 26, alpha: 0.05 }, // wide haze
  { width: 12, alpha: 0.13 }, // mid glow
  { width: 5.5, alpha: 0.3 }, // tight halo
  { width: 2, alpha: 0.95, core: true }, // white-hot core
];
const HUE_STEPS = 0.16; // hue advance per px drawn
const STROKE_HUES = [186, 322, 46, 274, 138]; // palette cycled per stroke
// ---------------------------------------------------------------------------------------------

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let hueIndex = 0;
let strokeHue = STROKE_HUES[0];
let travelled = 0;
let p1 = null; // most recent point
let p2 = null; // the point before it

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

function pass(hue, path) {
  for (const p of PASSES) {
    ctx.strokeStyle = p.core
      ? `hsla(${hue.toFixed(0)}, 55%, 88%, ${p.alpha})`
      : `hsla(${hue.toFixed(0)}, 100%, 62%, ${p.alpha})`;
    ctx.lineWidth = p.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    path();
    ctx.stroke();
  }
}

function draw(x, y) {
  ctx.globalCompositeOperation = 'lighter';
  const hue = (strokeHue + travelled * HUE_STEPS) % 360;
  if (!p2) {
    const start = p1;
    pass(hue, () => {
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(x, y);
    });
  } else {
    const m0 = { x: (p2.x + p1.x) / 2, y: (p2.y + p1.y) / 2 };
    const m1 = { x: (p1.x + x) / 2, y: (p1.y + y) / 2 };
    pass(hue, () => {
      ctx.moveTo(m0.x, m0.y);
      ctx.quadraticCurveTo(p1.x, p1.y, m1.x, m1.y);
    });
  }
  ctx.globalCompositeOperation = 'source-over';
}

hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  const p = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  if (!p1) {
    p1 = p;
    strokeHue = STROKE_HUES[hueIndex % STROKE_HUES.length];
    hueIndex += 1;
    travelled = 0;
    return;
  }
  travelled += Math.hypot(p.x - p1.x, p.y - p1.y);
  draw(p.x, p.y);
  p2 = p1;
  p1 = p;
});
hero.addEventListener('pointerleave', () => {
  p1 = null;
  p2 = null;
});
window.addEventListener('resize', () => {
  sizeCanvas();
  p1 = null;
  p2 = null;
});

sizeCanvas();
