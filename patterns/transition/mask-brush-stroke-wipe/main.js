/**
 * Mask brush stroke wipe transition.
 *
 * A 2D canvas paints overlapping multi-bristle diagonal brush strokes across the viewport to
 * cover the outgoing view, swaps the active view underneath, and then erases the paint layer
 * using destination-out brush strokes to wipe in the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PAINT_DURATION = 0.55; // seconds for brush strokes to paint across the screen
const WIPE_DURATION = 0.6; // seconds for destination-out strokes to wipe away the paint
const STROKE_COUNT = 7; // number of wide overlapping diagonal brush bands
const BRISTLES = 5; // parallel bristle sub-strokes per band for a painterly edge
const INK_COLORS = ['#b54524', '#1d222b']; // paint color per destination view
// ---------------------------------------------------------------------------------------------

const views = gsap.utils.toArray('[data-view]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('[data-trigger]');

let width = window.innerWidth;
let height = window.innerHeight;
let current = 0;
let busy = false;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
}
window.addEventListener('resize', resize);
resize();

// Precompute deterministic bristle offsets so each stroke has a consistent organic edge
const bristleOffsets = Array.from({ length: BRISTLES }, (_, b) => ({
  dy: (b - (BRISTLES - 1) / 2) * 0.16,
  widthScale: 0.34 + ((b * 37) % 10) * 0.025,
  phase: b * 1.15,
}));

function drawBrushPass(progress, erase, color) {
  ctx.save();
  ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
  ctx.strokeStyle = erase ? '#000' : color;
  ctx.lineCap = 'round';

  const bandH = (height * 1.35) / STROKE_COUNT;
  const diagShift = height * 0.28;

  for (let i = 0; i < STROKE_COUNT; i++) {
    const startT = (i / STROKE_COUNT) * 0.45;
    const localP = Math.max(0, Math.min(1, (progress - startT) / 0.55));
    if (localP <= 0) continue;

    const reverse = i % 2 === 1;
    const baseY = -height * 0.12 + i * bandH;
    const x0 = reverse ? width + 140 : -140;
    const x1 = reverse ? -140 : width + 140;
    const y0 = baseY + (reverse ? diagShift : 0);
    const y1 = baseY + (reverse ? 0 : diagShift);

    const curX = x0 + (x1 - x0) * localP;
    const curY = y0 + (y1 - y0) * localP;

    for (let b = 0; b < BRISTLES; b++) {
      const br = bristleOffsets[b];
      const offsetY = br.dy * bandH;
      const wobble = Math.sin(localP * Math.PI * 2 + br.phase + i) * 14;
      ctx.lineWidth = bandH * br.widthScale * 1.35;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + offsetY);
      ctx.quadraticCurveTo(
        (x0 + curX) * 0.5,
        (y0 + curY) * 0.5 + offsetY + wobble,
        curX,
        curY + offsetY
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

function runBrushWipe() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % views.length;
  const paintColor = INK_COLORS[next];

  ctx.clearRect(0, 0, width, height);
  const state = { paint: 0, wipe: 0 };

  const tl = gsap.timeline({
    onComplete() {
      ctx.clearRect(0, 0, width, height);
      current = next;
      busy = false;
    },
  });

  tl.to(state, {
    paint: 1,
    duration: PAINT_DURATION,
    ease: 'power2.inOut',
    onUpdate() {
      ctx.clearRect(0, 0, width, height);
      drawBrushPass(state.paint, false, paintColor);
    },
  })
    .call(() => {
      views[current].classList.remove('is-active');
      views[next].classList.add('is-active');
      trigger.classList.toggle('is-dark', next === 1);
    })
    .to(state, {
      wipe: 1,
      duration: WIPE_DURATION,
      ease: 'power2.inOut',
      onUpdate() {
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = paintColor;
        ctx.fillRect(0, 0, width, height);
        drawBrushPass(state.wipe, true, paintColor);
      },
    });
}

trigger.addEventListener('click', runBrushWipe);
