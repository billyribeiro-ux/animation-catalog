/**
 * Ferrofluid under a hand-held magnet.
 *
 * A dark pool fills the lower part of the frame; its surface carries two slow travelling
 * waves. The pointer acts as the magnet and is followed with an ease (a lerp that is still
 * travelling half a second after the pointer stops). Each spike column grows with the local
 * field strength - a gaussian of the distance to the magnet - leans its tip toward the magnet,
 * and tall crowns shed satellite droplets that migrate toward it. Canvas text reports the
 * field at the strongest spike.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPIKE_GAP = 15;     // px between spike columns at 720p
const POOL_LINE = 0.66;   // resting surface height, fraction of the frame
const SIGMA = 150;        // field falloff radius, px at 720p scale
const H_MAX = 235;        // tallest spike, px at 720p scale
const H_BASE = 5;         // resting ripple height, px at 720p scale
const LEAN = 0.55;        // how far spike tips lean toward the magnet
const MAG_EASE = 3.2;     // how quickly the magnet follows the pointer, 1/s
const WAVE_SPEED = 1.2;   // speed of the ambient surface waves, rad/s
const DROPLETS = 3;       // satellite droplets above the strongest crowns
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let bgGrad = null;
let poolGrad = null;

let mx = 0;
let my = 0;
let tx = 0;
let ty = 0;
let started = false;

hero.addEventListener('pointermove', (e) => {
  tx = e.clientX;
  ty = e.clientY;
  if (!started) {
    mx = tx;
    my = ty;
    started = true;
  }
});

const SURF_MAX = 140;
const surf = new Float32Array(SURF_MAX * 2);

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.65, Math.min(1.3, Math.min(w / 1280, h / 720)));
  bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#edece7');
  bgGrad.addColorStop(1, '#dcd9d0');
  poolGrad = ctx.createLinearGradient(0, POOL_LINE * h - H_MAX * u, 0, h);
  poolGrad.addColorStop(0, '#1b1e24');
  poolGrad.addColorStop(1, '#060709');
  if (!started) {
    mx = tx = w * 0.5;
    my = ty = h * 0.5;
  }
}

function draw(t, dt) {
  const follow = 1 - Math.exp(-MAG_EASE * dt);
  mx += (tx - mx) * follow;
  my += (ty - my) * follow;

  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  const y0 = POOL_LINE * h;
  const sig = SIGMA * u;
  const gap = SPIKE_GAP * u;
  const pad = 24 * u;

  // Sample the wavy surface for the pool body.
  const step = 22 * u;
  let n = 0;
  for (let x = 0; x <= w + step; x += step) {
    const wy =
      y0 +
      Math.sin(x * 0.012 / u + t * 1.35) * 3 * u +
      Math.sin(x * 0.027 / u - t * 0.9) * 2.4 * u;
    if (n < SURF_MAX) {
      surf[n * 2] = x;
      surf[n * 2 + 1] = wy;
      n++;
    }
  }

  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(surf[0], surf[1]);
  for (let i = 1; i < n; i++) ctx.lineTo(surf[i * 2], surf[i * 2 + 1]);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(230, 235, 244, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(surf[0], surf[1]);
  for (let i = 1; i < n; i++) ctx.lineTo(surf[i * 2], surf[i * 2 + 1]);
  ctx.stroke();

  // A quiet horizon hairline and ruler ticks.
  ctx.strokeStyle = 'rgba(23, 24, 28, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, y0);
  ctx.lineTo(w, y0);
  ctx.stroke();
  for (let gx = pad; gx < w; gx += 80 * u) {
    ctx.beginPath();
    ctx.moveTo(gx, y0 + 6 * u);
    ctx.lineTo(gx, y0 + 12 * u);
    ctx.stroke();
  }

  // Spike crowns.
  let sPeak = 0;
  let distMin = 0;
  ctx.fillStyle = '#101216';
  for (let x = pad + gap / 2; x < w - pad; x += gap) {
    const wy =
      y0 +
      Math.sin(x * 0.012 / u + t * 1.35) * 3 * u +
      Math.sin(x * 0.027 / u - t * 0.9) * 2.4 * u;
    const dx = mx - x;
    const dy = my - wy;
    const d2 = dx * dx + dy * dy;
    const s = Math.exp(-d2 / (2 * sig * sig));
    if (s > sPeak) {
      sPeak = s;
      distMin = Math.sqrt(d2);
    }
    const pulse = 0.94 + 0.06 * Math.sin(t * 2 + x * 0.02);
    const hgt = (H_BASE + H_MAX * s * pulse) * u;
    if (hgt < 7 * u) continue;
    const leanX = Math.max(-hgt * 0.5, Math.min(hgt * 0.5, dx * LEAN * (0.3 + s)));
    const tipX = x + leanX;
    const bw = 3.5 * u + hgt * 0.055;

    ctx.beginPath();
    ctx.moveTo(x - bw, wy + 2);
    ctx.quadraticCurveTo(x - bw * 0.35, wy - hgt * 0.55, tipX, wy - hgt);
    ctx.quadraticCurveTo(x + bw * 0.35, wy - hgt * 0.55, x + bw, wy + 2);
    ctx.closePath();
    ctx.fill();

    if (hgt > 26 * u) {
      ctx.strokeStyle = 'rgba(214, 220, 232, 0.38)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - bw * 0.55, wy);
      ctx.quadraticCurveTo(x - bw * 0.2, wy - hgt * 0.5, tipX - 1, wy - hgt + 3);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.moveTo(x + bw * 0.6, wy);
      ctx.quadraticCurveTo(x + bw * 0.25, wy - hgt * 0.5, tipX + 1, wy - hgt + 3);
      ctx.stroke();
    }

    // Satellite droplets migrate toward the magnet above strong crowns.
    if (s > 0.55) {
      const rise = (s - 0.55) * 2.2;
      for (let d = 0; d < DROPLETS; d++) {
        const bob = Math.sin(t * 3 + x * 0.05 + d * 2.1) * 3 * u;
        const dx2 = tipX + leanX * (0.25 + d * 0.3);
        const dy2 = wy - hgt - (9 + d * 10) * u - bob;
        ctx.globalAlpha = Math.min(1, rise) * (0.85 - d * 0.22);
        ctx.beginPath();
        ctx.arc(dx2, dy2, (2.8 - d * 0.6) * u, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // Field readout.
  ctx.fillStyle = 'rgba(60, 62, 66, 0.85)';
  ctx.font = `500 ${Math.round(11 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'right';
  ctx.fillText(
    `field ${(sPeak * 0.98).toFixed(2)} T   ·   range ${Math.round(distMin / u)} px`,
    w - 4 * u * 30,
    8 * u * 10
  );
  ctx.textAlign = 'left';
}

let last = 0;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  draw(t, dt);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
