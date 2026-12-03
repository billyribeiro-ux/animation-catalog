/**
 * Hurricane spiral bands satellite view.
 *
 * Top-down tropical cyclone rendered from pre-baked cloud puff sprites arranged along
 * logarithmic spiral rain bands. Inner bands rotate faster than outer bands around a calm,
 * dark ocean eye.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ARM_COUNT = 5; // primary spiral rain bands
const PUFFS_PER_ARM = 68; // cloud puffs along each spiral arm
const ROTATION_SPEED = 0.75; // base angular velocity in rad/s
const EYE_RADIUS = 32; // radius of the clear eye in px at 720p
const SPIRAL_TIGHTNESS = 2.65; // radians of wrap from eye to outer edge
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-render soft cloud puff sprite once.
const puff = document.createElement('canvas');
puff.width = 96;
puff.height = 96;
const pctx = puff.getContext('2d');
const pg = pctx.createRadialGradient(48, 48, 4, 48, 48, 46);
pg.addColorStop(0, 'rgba(242, 248, 255, 0.72)');
pg.addColorStop(0.5, 'rgba(205, 224, 242, 0.34)');
pg.addColorStop(1, 'rgba(180, 210, 238, 0)');
pctx.fillStyle = pg;
pctx.fillRect(0, 0, 96, 96);

const knots = [];
for (let arm = 0; arm < ARM_COUNT; arm++) {
  const baseAngle = (arm / ARM_COUNT) * Math.PI * 2;
  for (let i = 0; i < PUFFS_PER_ARM; i++) {
    const t = i / (PUFFS_PER_ARM - 1);
    const jitter = (((arm * 31 + i * 17) % 100) / 100 - 0.5) * 0.24;
    knots.push({
      arm,
      t,
      baseAngle,
      jitter,
      sizeMul: 0.65 + ((i * 23 + arm * 11) % 10) * 0.08,
      alpha: (1 - t * 0.68) * (0.55 + ((i * 13) % 5) * 0.1),
    });
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const cx = width * 0.64;
  const cy = height * 0.52;
  const maxR = Math.min(width, height) * 0.52;
  const eyeR = EYE_RADIUS * (Math.min(width, height) / 720);

  // Deep ocean backdrop.
  const sea = ctx.createRadialGradient(cx, cy, eyeR * 0.5, cx, cy, Math.max(width, height) * 0.8);
  sea.addColorStop(0, '#0a2540');
  sea.addColorStop(0.45, '#071b30');
  sea.addColorStop(1, '#040e1a');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, width, height);

  // Subtle satellite lat/lon graticule.
  ctx.strokeStyle = 'rgba(108, 197, 232, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 80; x < width; x += 120) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 80; y < height; y += 120) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Spiral rain bands (differential rotation: inner core spins faster).
  for (const k of knots) {
    const r = eyeR + Math.pow(k.t, 1.15) * (maxR - eyeR);
    const spin = now * ROTATION_SPEED * (1.45 - k.t * 0.85);
    const theta = k.baseAngle + k.t * SPIRAL_TIGHTNESS - spin + k.jitter;
    const x = cx + Math.cos(theta) * r;
    const y = cy + Math.sin(theta) * r;
    const size = (24 + k.t * 58) * k.sizeMul * (Math.min(width, height) / 720);
    ctx.globalAlpha = k.alpha;
    ctx.drawImage(puff, x - size, y - size, size * 2, size * 2);
  }

  // Dense eyewall collar.
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 - now * ROTATION_SPEED * 1.6;
    const x = cx + Math.cos(a) * (eyeR * 1.18);
    const y = cy + Math.sin(a) * (eyeR * 1.18);
    const s = eyeR * 0.82;
    ctx.drawImage(puff, x - s, y - s, s * 2, s * 2);
  }

  // Clear low-pressure eye.
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#071b30';
  ctx.beginPath();
  ctx.arc(cx, cy, eyeR * 0.72, 0, Math.PI * 2);
  ctx.fill();

  // Satellite crosshair reticle over the eye.
  ctx.strokeStyle = 'rgba(143, 220, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, eyeR * 1.55, 0, Math.PI * 2);
  ctx.moveTo(cx - eyeR * 2.1, cy);
  ctx.lineTo(cx - eyeR * 1.7, cy);
  ctx.moveTo(cx + eyeR * 1.7, cy);
  ctx.lineTo(cx + eyeR * 2.1, cy);
  ctx.moveTo(cx, cy - eyeR * 2.1);
  ctx.lineTo(cx, cy - eyeR * 1.7);
  ctx.moveTo(cx, cy + eyeR * 1.7);
  ctx.lineTo(cx, cy + eyeR * 2.1);
  ctx.stroke();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
