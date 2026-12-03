/**
 * Cubic Bezier silk ribbon loom.
 *
 * Five luminous silk ribbon families — each made of finely spaced parallel cubic Bezier
 * filaments — weave, braid and crossfade across the canvas while subtle vertical warp threads
 * anchor the textile structure. Driven purely by the animation clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RIBBON_COUNT = 5; // distinct silk ribbon bundles weaving across the loom
const THREADS_PER_RIBBON = 18; // fine Bezier filaments inside each silk ribbon
const WEAVE_SPEED = 0.82; // angular speed of the control-point shuttle motion (rad/s)
const CROSSFADE_SPEED = 0.65; // luminance crossfade rate between ribbons (rad/s)
const RIBBON_SPREAD = 92; // maximum px vertical thickness of a fanned ribbon
const WARP_LINES = 24; // subtle vertical loom guide threads in the backdrop
const PALETTE = [
  ['rgba(255, 198, 134, 0.08)', 'rgba(255, 184, 118, 0.44)', 'rgba(246, 126, 148, 0.22)'],
  ['rgba(246, 120, 152, 0.08)', 'rgba(242, 112, 166, 0.42)', 'rgba(156, 116, 252, 0.22)'],
  ['rgba(148, 132, 255, 0.08)', 'rgba(136, 166, 255, 0.42)', 'rgba(116, 232, 236, 0.22)'],
  ['rgba(255, 224, 186, 0.08)', 'rgba(255, 212, 164, 0.38)', 'rgba(232, 146, 118, 0.20)'],
  ['rgba(120, 226, 232, 0.08)', 'rgba(142, 210, 255, 0.38)', 'rgba(186, 134, 255, 0.20)'],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let bgGrad = null;
const ribbonGrads = [];

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  bgGrad = ctx.createRadialGradient(
    width * 0.56,
    height * 0.42,
    0,
    width * 0.56,
    height * 0.42,
    Math.max(width, height) * 0.72
  );
  bgGrad.addColorStop(0, '#181226');
  bgGrad.addColorStop(0.55, '#0e0b18');
  bgGrad.addColorStop(1, '#090710');

  ribbonGrads.length = 0;
  for (let r = 0; r < RIBBON_COUNT; r++) {
    const stops = PALETTE[r % PALETTE.length];
    const g = ctx.createLinearGradient(0, 0, width, 0);
    g.addColorStop(0, stops[0]);
    g.addColorStop(0.28, stops[1]);
    g.addColorStop(0.68, stops[2]);
    g.addColorStop(1, stops[0]);
    ribbonGrads.push(g);
  }
}

function render(now) {
  const t = now + 2.4;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle vertical warp threads anchoring the loom.
  ctx.strokeStyle = 'rgba(255, 224, 198, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < WARP_LINES; i++) {
    const x = (i / WARP_LINES) * width;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  ctx.stroke();

  // Weaving luminous silk Bezier bundles.
  ctx.globalCompositeOperation = 'lighter';
  const midY = height * 0.43;
  const ampY = height * 0.27;
  const spreadScale = Math.min(1.2, height / 720);

  for (let r = 0; r < RIBBON_COUNT; r++) {
    const phase = r * 1.28;
    const crossfade = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * CROSSFADE_SPEED + phase));

    // Anchor and control-point trajectories oscillate smoothly like a Jacquard harness.
    const yStart = midY + Math.sin(t * WEAVE_SPEED * 0.7 + phase) * ampY * 0.55;
    const yEnd = midY + Math.cos(t * WEAVE_SPEED * 0.62 + phase * 1.4) * ampY * 0.55;

    const cp1x = width * (0.28 + 0.09 * Math.sin(t * WEAVE_SPEED * 0.5 + phase));
    const cp1y = midY + Math.sin(t * WEAVE_SPEED * 1.1 + phase) * ampY;

    const cp2x = width * (0.72 + 0.09 * Math.cos(t * WEAVE_SPEED * 0.46 + phase * 1.2));
    const cp2y = midY - Math.sin(t * WEAVE_SPEED * 0.95 + phase * 1.6) * ampY;

    // Ribbon twist causes threads to cross through a luminous waist and fan apart.
    const twistA = Math.sin(t * WEAVE_SPEED * 0.85 + phase);
    const twistB = Math.cos(t * WEAVE_SPEED * 0.75 + phase * 1.3);
    const spread = RIBBON_SPREAD * spreadScale;

    ctx.strokeStyle = ribbonGrads[r];

    for (let k = 0; k < THREADS_PER_RIBBON; k++) {
      const u = k / (THREADS_PER_RIBBON - 1) - 0.5; // -0.5 .. 0.5
      const edgeFade = 1 - Math.abs(u) * 1.1;
      const offsetStart = u * spread * 0.9;
      const offsetCp1 = u * spread * (1.25 * twistA);
      const offsetCp2 = u * spread * (-1.25 * twistB);
      const offsetEnd = -u * spread * 0.9;

      ctx.globalAlpha = crossfade * (0.35 + 0.65 * Math.max(0.15, edgeFade));
      ctx.lineWidth = k === 0 || k === THREADS_PER_RIBBON - 1 ? 1.5 : 1.05;

      ctx.beginPath();
      ctx.moveTo(-24, yStart + offsetStart);
      ctx.bezierCurveTo(
        cp1x,
        cp1y + offsetCp1,
        cp2x,
        cp2y + offsetCp2,
        width + 24,
        yEnd + offsetEnd
      );
      ctx.stroke();
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
