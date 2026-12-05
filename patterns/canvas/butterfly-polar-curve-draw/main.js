/**
 * Butterfly polar curve draw.
 *
 * Temple H. Fay's butterfly curve, r(theta) = e^(sin theta) - 2 cos(4 theta) + sin^5((2 theta
 * - pi) / 24), is sampled once into a point table. A clock advances the pen along twelve full
 * revolutions of theta, so the wings stroke themselves in wing by wing; the drawn portion is
 * restroked every frame in three colour bands plus a bright core, and a glowing pen sprite
 * rides the tip. After the curve completes it holds, fades, and draws again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THETA_MAX = Math.PI * 12; // twelve revolutions close the curve
const POINTS = 1600;            // samples along theta
const DRAW_TIME = 9.0;          // seconds to sweep the full curve
const WARMUP = 4.6;             // seconds of drawing already done when the page opens
const HOLD = 2.8;               // seconds the finished butterfly holds before fading
const FADE = 1.0;               // seconds the fade takes
const SIZE = 0.36;              // curve reach as a fraction of the smaller viewport edge
const DRIFT = 0.05;             // rad/s the whole drawing slowly turns
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const COLORS = ['#5fd0be', '#8f7bff', '#ff7bb0'];
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pen glow sprite, drawn once.
const glow = document.createElement('canvas');
glow.width = 96;
glow.height = 96;
{
  const gctx = glow.getContext('2d');
  const g = gctx.createRadialGradient(48, 48, 2, 48, 48, 48);
  g.addColorStop(0, 'rgba(255, 244, 230, 0.95)');
  g.addColorStop(0.25, 'rgba(255, 190, 160, 0.5)');
  g.addColorStop(1, 'rgba(255, 170, 150, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 96, 96);
}

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let scale = 100;
const pts = new Float32Array(POINTS * 2);
const thetaOf = (i) => (i / (POINTS - 1)) * THETA_MAX;

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W * 0.6;
  cy = H * 0.52;
  scale = (Math.min(W, H) * 0.5 * SIZE * 2) / 4.9; // r never exceeds about e + 2
  for (let i = 0; i < POINTS; i++) {
    const th = thetaOf(i);
    const r = Math.exp(Math.sin(th)) - 2 * Math.cos(4 * th) + Math.pow(Math.sin((2 * th - Math.PI) / 24), 5);
    pts[i * 2] = Math.sin(th) * r * scale;      // upright: wing tips up
    pts[i * 2 + 1] = -Math.cos(th) * r * scale; // canvas y is down
  }
}

const LOOP = DRAW_TIME + HOLD + FADE;

function render(t) {
  const u = t % LOOP;
  const p = Math.min(1, u / DRAW_TIME);
  const alpha = u > DRAW_TIME + HOLD ? Math.max(0, 1 - (u - DRAW_TIME - HOLD) / FADE) : 1;
  const rot = DRIFT * t;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);

  ctx.fillStyle = '#0e1220';
  ctx.fillRect(0, 0, W, H);

  // Faint polar grid.
  ctx.strokeStyle = 'rgba(150, 165, 220, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let ring = 1; ring <= 4; ring++) {
    ctx.moveTo(cx + ring * scale, cy);
    ctx.arc(cx, cy, ring * scale, 0, TAU);
  }
  ctx.moveTo(cx - 4.6 * scale, cy);
  ctx.lineTo(cx + 4.6 * scale, cy);
  ctx.moveTo(cx, cy - 4.6 * scale);
  ctx.lineTo(cx, cy + 4.6 * scale);
  ctx.stroke();

  const n = Math.max(2, Math.floor(p * (POINTS - 1)));
  const third = Math.floor((POINTS - 1) / 3);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;

  // Wide halo pass, then colour bands, then a bright core.
  const strokeRange = (a0, a1, style, width) => {
    if (a1 - a0 < 2) return;
    ctx.beginPath();
    for (let i = a0; i <= a1; i++) {
      const o = i * 2;
      if (i === a0) ctx.moveTo(pts[o], pts[o + 1]);
      else ctx.lineTo(pts[o], pts[o + 1]);
    }
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  for (let s = 0; s < 3; s++) {
    const a0 = Math.min(n, s * third);
    const a1 = Math.min(n, (s + 1) * third);
    strokeRange(a0, a1, COLORS[s], 8, (ctx.globalAlpha = alpha * 0.14));
    ctx.globalAlpha = alpha;
    strokeRange(a0, a1, COLORS[s], 2.4, 1);
    ctx.globalAlpha = alpha;
  }
  strokeRange(0, n, 'rgba(255, 255, 255, 0.4)', 0.8);
  ctx.restore();

  // The pen, riding the tip in screen space.
  const o = n * 2;
  const px = cx + pts[o] * cos - pts[o + 1] * sin;
  const py = cy + pts[o] * sin + pts[o + 1] * cos;
  const pulse = u >= DRAW_TIME && u < DRAW_TIME + HOLD ? 0.55 + 0.25 * Math.sin(t * 6) : 1;
  ctx.globalAlpha = alpha * pulse;
  ctx.drawImage(glow, px - 48, py - 48);
  ctx.fillStyle = 'rgba(255, 250, 240, 0.95)';
  ctx.beginPath();
  ctx.arc(px, py, 2.6, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Ticking readout.
  const th = thetaOf(Math.min(POINTS - 1, n));
  const r = Math.exp(Math.sin(th)) - 2 * Math.cos(4 * th) + Math.pow(Math.sin((2 * th - Math.PI) / 24), 5);
  ctx.font = '500 11px ' + MONO;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(154, 162, 192, 0.75)';
  ctx.fillText('\u03B8 ' + (th / Math.PI).toFixed(1) + '\u03C0 \u00B7 r ' + r.toFixed(2) + ' \u00B7 ' + Math.round(p * 100) + '% drawn', W - 44, H - 40);
  ctx.textAlign = 'left';
}

layout();
render(WARMUP);

function frame(now) {
  render(WARMUP + now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
