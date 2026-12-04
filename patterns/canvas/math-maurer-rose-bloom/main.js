/**
 * Maurer rose bloom. The rose r = sin(n*theta) is drawn softly, and over it the Maurer rose:
 * 360 straight chords connecting the points at theta_k = k*d degrees, k = 0..360. The
 * increment d drifts slowly between D_MIN and D_MAX, so the chord web continuously rewires,
 * and the whole bloom rotates and breathes. Chords are bucketed by index into hue bands, one
 * stroked path per band, with 'lighter' compositing for the glow. Redrawn every frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PETALS = 6; // n in r = sin(n*theta)
const STEPS = 360; // chords drawn per web
const D_MIN = 22; // degrees: lower end of the d drift
const D_MAX = 72; // degrees: upper end of the d drift
const D_SPEED = 0.14; // rad/s of the d oscillation
const TURN_SPEED = 0.045; // rad/s of the whole bloom's rotation
const BREATHE = 0.035; // peak scale breathing, as a fraction
const ECHO_OFFSET = 137; // degrees added to d for the dim echo web
const BUCKETS = 10; // hue bands the chords are bucketed into
const ROSE_ALPHA = 0.38; // alpha of the soft rose outline
const ECHO_ALPHA = 0.24; // alpha of the echo web
const VIEW = 0.36; // bloom radius as a share of the min dimension
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dReadout = document.querySelector('[data-d]');
const thetaReadout = document.querySelector('[data-theta]');

const TURN = Math.PI * 2;
const DEG = Math.PI / 180;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// One soft violet glow behind the bloom, rendered once and blitted per frame.
const glow = document.createElement('canvas');
glow.width = 160;
glow.height = 160;
{
  const gctx = glow.getContext('2d');
  const grad = gctx.createRadialGradient(80, 80, 0, 80, 80, 80);
  grad.addColorStop(0, 'rgba(147, 86, 220, 0.5)');
  grad.addColorStop(0.5, 'rgba(147, 86, 220, 0.14)');
  grad.addColorStop(1, 'rgba(147, 86, 220, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 160, 160);
}

let width = 2;
let height = 2;
let cx = 1;
let cy = 1;
let minDim = 2;

function layout() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  if (w === width && h === height) return;
  width = w;
  height = h;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = width / 2;
  cy = height * 0.52;
  minDim = Math.min(width, height);
}

// Rose petal point at theta radians, radius normalised to R.
function rosePoint(theta, R, out) {
  const r = Math.sin(PETALS * theta) * R;
  out.x = Math.cos(theta) * r;
  out.y = Math.sin(theta) * r;
}

const p0 = { x: 0, y: 0 };
const p1 = { x: 0, y: 0 };

function render(now) {
  layout();
  const d = D_MIN + (D_MAX - D_MIN) * (0.5 - 0.5 * Math.cos(now * D_SPEED));
  const rot = now * TURN_SPEED;
  const R = minDim * VIEW * (1 + BREATHE * Math.sin(now * 0.5));

  ctx.fillStyle = '#0e0a14';
  ctx.fillRect(0, 0, width, height);

  // Glow behind the bloom.
  const glowSize = R * 2.6;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.5 + 0.18 * Math.sin(now * 0.8);
  ctx.drawImage(glow, cx - glowSize / 2, cy - glowSize / 2, glowSize, glowSize);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  // The rose outline itself, soft.
  ctx.strokeStyle = 'rgba(255, 158, 203, ' + ROSE_ALPHA + ')';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const N_OUT = 720;
  for (let i = 0; i <= N_OUT; i++) {
    rosePoint((i / N_OUT) * TURN, R, p0);
    if (i === 0) ctx.moveTo(p0.x, p0.y);
    else ctx.lineTo(p0.x, p0.y);
  }
  ctx.stroke();

  // Maurer chord web, one path per hue bucket; consecutive buckets share their end point.
  ctx.globalCompositeOperation = 'lighter';
  const per = STEPS / BUCKETS;
  for (let b = 0; b < BUCKETS; b++) {
    ctx.strokeStyle = 'hsla(' + ((330 + b * 7) % 360) + ', 88%, 70%, 0.85)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    const k0 = b * per;
    const k1 = (b + 1) * per;
    for (let k = k0; k <= k1; k++) {
      const th = k * d * DEG;
      rosePoint(th, R, p1);
      if (k === k0) ctx.moveTo(p1.x, p1.y);
      else ctx.lineTo(p1.x, p1.y);
    }
    ctx.stroke();
  }

  // Dim echo web at d + offset for depth.
  const d2 = d + ECHO_OFFSET;
  ctx.strokeStyle = 'rgba(178, 140, 255, ' + ECHO_ALPHA + ')';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 0; k <= STEPS; k++) {
    const th = k * d2 * DEG;
    rosePoint(th, R, p1);
    if (k === 0) ctx.moveTo(p1.x, p1.y);
    else ctx.lineTo(p1.x, p1.y);
  }
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';

  ctx.restore();

  dReadout.textContent = d.toFixed(1) + '°';
  thetaReadout.textContent = String(Math.round(((rot * 180) / Math.PI + 360) % 360)).padStart(3, '0') + '°';
}

layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
