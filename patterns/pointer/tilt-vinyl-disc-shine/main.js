/**
 * Tilt vinyl disc shine.
 *
 * Pre-renders a grooved 180g vinyl record surface onto an offscreen canvas, then composites
 * rotating anisotropic specular light bands and a 33 1/3 RPM center label while tilting the
 * record smoothly in 3D toward the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 24; // maximum 3D tilt angle in degrees along X and Y axes
const TILT_SMOOTH = 0.14; // lerp factor for 3D tilt and specular band rotation
const GROOVE_COUNT = 128; // concentric micro-grooves etched across the vinyl face
const RPM = 12; // subtle ambient platter rotation speed for the label
const BAND_SPREAD = 0.42; // angular half-width of the anisotropic bow-tie sheen in radians
// ---------------------------------------------------------------------------------------------

const discWrap = document.querySelector('[data-disc]');
const shadowEl = document.querySelector('[data-shadow]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let size = 470;
let baseGrooves = null;

const state = {
  tx: 0,
  ty: 0,
  x: 0,
  y: 0,
  sheenAngle: -0.55,
  targetSheen: -0.55,
};

function buildGrooveTexture(pxSize) {
  const off = document.createElement('canvas');
  off.width = Math.round(pxSize * DPR);
  off.height = Math.round(pxSize * DPR);
  const octx = off.getContext('2d');
  octx.scale(DPR, DPR);

  const cx = pxSize / 2;
  const cy = pxSize / 2;
  const r = pxSize / 2;

  // Deep obsidian vinyl lacquer base
  const base = octx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
  base.addColorStop(0, '#141313');
  base.addColorStop(0.45, '#0b0a0a');
  base.addColorStop(0.92, '#121112');
  base.addColorStop(1, '#262322');
  octx.fillStyle = base;
  octx.beginPath();
  octx.arc(cx, cy, r, 0, Math.PI * 2);
  octx.fill();

  // Concentric micro-grooves with realistic track-band separators
  const innerR = r * 0.36;
  const outerR = r * 0.965;
  const trackBands = [0.54, 0.75];

  for (let i = 0; i < GROOVE_COUNT; i++) {
    const t = i / (GROOVE_COUNT - 1);
    const gr = innerR + t * (outerR - innerR);
    const isGap = trackBands.some((b) => Math.abs(t - b) < 0.014);
    const alpha = isGap ? 0.035 : 0.08 + 0.07 * Math.sin(i * 1.9);
    octx.strokeStyle = i % 2 === 0 ? `rgba(255, 248, 238, ${alpha.toFixed(3)})` : `rgba(0, 0, 0, 0.45)`;
    octx.lineWidth = isGap ? 0.6 : 0.95;
    octx.beginPath();
    octx.arc(cx, cy, gr, 0, Math.PI * 2);
    octx.stroke();
  }

  // Outer beveled lip highlight
  octx.strokeStyle = 'rgba(255, 240, 224, 0.24)';
  octx.lineWidth = 2;
  octx.beginPath();
  octx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  octx.stroke();

  return off;
}

function resize() {
  size = Math.max(220, Math.round(discWrap.clientWidth));
  canvas.width = Math.round(size * DPR);
  canvas.height = Math.round(size * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  baseGrooves = buildGrooveTexture(size);
}

window.addEventListener('pointermove', (event) => {
  const rect = discWrap.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const span = Math.max(rect.width * 0.72, 240);

  const nx = Math.max(-1, Math.min(1, (event.clientX - cx) / span));
  const ny = Math.max(-1, Math.min(1, (event.clientY - cy) / span));

  state.tx = nx;
  state.ty = ny;
  // Anisotropic reflection bands align perpendicular to the light-to-viewer vector
  state.targetSheen = Math.atan2(ny, nx) + Math.PI * 0.25;
});

function shortestDiff(from, to) {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function drawAnisotropicBand(cx, cy, r, angle, intensity) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Two opposing bow-tie wedges characteristic of circular brushed grooves
  for (const dir of [0, Math.PI]) {
    ctx.save();
    ctx.rotate(dir);

    // Broad warm-silver specular fan
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.96, -BAND_SPREAD, BAND_SPREAD);
    ctx.closePath();
    const wide = ctx.createRadialGradient(0, 0, r * 0.34, 0, 0, r * 0.96);
    wide.addColorStop(0, `rgba(255, 242, 224, ${(0.06 * intensity).toFixed(3)})`);
    wide.addColorStop(0.55, `rgba(255, 236, 212, ${(0.34 * intensity).toFixed(3)})`);
    wide.addColorStop(0.88, `rgba(210, 226, 255, ${(0.22 * intensity).toFixed(3)})`);
    wide.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = wide;
    ctx.fill();

    // Tight crisp central highlight ridge
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.95, -BAND_SPREAD * 0.28, BAND_SPREAD * 0.28);
    ctx.closePath();
    const core = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 0.95);
    core.addColorStop(0, `rgba(255, 255, 255, ${(0.12 * intensity).toFixed(3)})`);
    core.addColorStop(0.6, `rgba(255, 250, 242, ${(0.56 * intensity).toFixed(3)})`);
    core.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
    ctx.fillStyle = core;
    ctx.fill();

    // Subtle secondary iridescent groove glint offset from main lobe
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.94, BAND_SPREAD * 0.52, BAND_SPREAD * 0.85);
    ctx.closePath();
    ctx.fillStyle = `rgba(235, 132, 78, ${(0.16 * intensity).toFixed(3)})`;
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

function drawLabel(cx, cy, r, spinAngle) {
  const lr = r * 0.335;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(spinAngle);

  // Terracotta-amber pressed paper center label
  const grad = ctx.createRadialGradient(-lr * 0.25, -lr * 0.25, lr * 0.1, 0, 0, lr);
  grad.addColorStop(0, '#eb7844');
  grad.addColorStop(0.65, '#c94c21');
  grad.addColorStop(1, '#933012');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, lr, 0, Math.PI * 2);
  ctx.fill();

  // Inner editorial label rings and micro-copy
  ctx.strokeStyle = 'rgba(248, 238, 224, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, lr * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#faf2e6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(lr * 0.14)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText('SIDE A · 33⅓ RPM', 0, -lr * 0.46);
  ctx.font = `600 ${Math.round(lr * 0.21)}px "Inter Var", sans-serif`;
  ctx.fillText('MIDNIGHT', 0, lr * 0.42);
  ctx.font = `500 ${Math.round(lr * 0.12)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = 'rgba(250, 242, 230, 0.82)';
  ctx.fillText('ATELIER · 018', 0, lr * 0.64);

  // Machined spindle hole
  ctx.fillStyle = '#0d0b0a';
  ctx.beginPath();
  ctx.arc(0, 0, lr * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 242, 226, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

function render(now) {
  state.x += (state.tx - state.x) * TILT_SMOOTH;
  state.y += (state.ty - state.y) * TILT_SMOOTH;
  state.sheenAngle += shortestDiff(state.sheenAngle, state.targetSheen) * TILT_SMOOTH;

  const rotY = state.x * MAX_TILT;
  const rotX = -state.y * MAX_TILT;

  gsap.set(discWrap, { rotateX: rotX, rotateY: rotY, transformPerspective: 1100 });
  gsap.set(shadowEl, { x: 18 - state.x * 34, y: 28 - state.y * 34 });

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2;

  ctx.clearRect(0, 0, size, size);
  if (baseGrooves) {
    ctx.drawImage(baseGrooves, 0, 0, size, size);
  }

  // Primary & subtle crossed anisotropic sheen bands modulated by tilt magnitude
  const tiltMag = Math.hypot(state.x, state.y);
  const intensity = 0.72 + Math.min(1, tiltMag) * 0.55;
  drawAnisotropicBand(cx, cy, r, state.sheenAngle, intensity);
  drawAnisotropicBand(cx, cy, r, state.sheenAngle + 1.15, intensity * 0.22);

  // Soft tilted edge specular highlight
  const rimGrad = ctx.createRadialGradient(
    cx + state.x * r * 0.45,
    cy + state.y * r * 0.45,
    r * 0.2,
    cx,
    cy,
    r
  );
  rimGrad.addColorStop(0, 'rgba(255, 246, 232, 0.08)');
  rimGrad.addColorStop(0.82, 'rgba(255, 246, 232, 0)');
  rimGrad.addColorStop(1, 'rgba(255, 232, 206, 0.24)');
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  const spin = ((now / 1000) * RPM * Math.PI * 2) / 60;
  drawLabel(cx, cy, r, spin);

  const deg = (((state.sheenAngle * 180) / Math.PI) % 360 + 360) % 360;
  const fmt = (n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}°`;
  readout.textContent = `TILT ${fmt(rotX)} / ${fmt(rotY)} · SHEEN ${String(Math.round(deg)).padStart(3, '0')}°`;

  requestAnimationFrame(render);
}

new ResizeObserver(resize).observe(discWrap);
resize();
requestAnimationFrame(render);
