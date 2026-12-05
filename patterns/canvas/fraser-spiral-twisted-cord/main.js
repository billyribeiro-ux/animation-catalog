/**
 * Fraser spiral illusion, drawn with twisted cords.
 *
 * The plate is a set of concentric rings. Each ring is laid with short cords head to tail,
 * and every cord is a chain of oblique dashes whose direction is the local tangent tilted by
 * a constant TWIST_DEG. The visual system integrates the dash orientations across rings and
 * reads one continuous spiral, although no spiral geometry is drawn. The rings' start phase
 * drifts slowly and the twist breathes, so the illusion seems to tighten and relax.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RINGS = 6; // concentric rings of cords
const CORDS = 48; // cords laid around each ring
const SEGMENTS = 5; // oblique dashes per cord
const TWIST_DEG = 26; // dash tilt from the local tangent, same sign everywhere
const SPAN = 1.55; // arc each cord covers, in cord steps (above 1 = woven overlap)
const DRIFT_SPEED = 0.42; // rad/s of the ring-phase breathing
const DRIFT_AMPLITUDE = 0.32; // radians each ring's phase wobbles
const TWIST_BREATH = 0.16; // fraction by which the twist deepens and relaxes
const INK_SCALE = 0.62; // artwork buffer scale, CSS-upscaled for a soft print look
const INK = '#241c11';
const ACCENT = '#b1451c';
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('.plate');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const buffer = document.createElement('canvas');
const bctx = buffer.getContext('2d');

function layout() {
  const w = Math.max(1, plate.clientWidth);
  const h = Math.max(1, plate.clientHeight);
  const size = Math.round(Math.min(w, h) * INK_SCALE);
  if (size < 4) return;
  if (buffer.width !== size || buffer.height !== size) {
    buffer.width = size;
    buffer.height = size;
  }
  canvas.width = Math.round(w * Math.min(window.devicePixelRatio || 1, 1.5));
  canvas.height = Math.round(h * Math.min(window.devicePixelRatio || 1, 1.5));
}

function render(time) {
  const s = buffer.width;
  if (s < 4) return;
  const c = s / 2;
  const rMin = s * 0.115;
  const rMax = s * 0.455;
  const twist = ((TWIST_DEG * Math.PI) / 180) * (1 + TWIST_BREATH * Math.sin(time * 0.33));
  const step = (Math.PI * 2) / CORDS;
  const dash = s * 0.031;

  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.clearRect(0, 0, s, s);
  bctx.fillStyle = '#f8f3e7';
  bctx.fillRect(0, 0, s, s);
  bctx.lineWidth = Math.max(1, s * 0.0055);
  bctx.lineCap = 'round';

  for (let ring = 0; ring < RINGS; ring++) {
    const f = RINGS === 1 ? 0 : ring / (RINGS - 1);
    const radius = rMin + (rMax - rMin) * f;
    const phase = ring * 0.62 + Math.sin(time * DRIFT_SPEED + ring * 0.85) * DRIFT_AMPLITUDE;
    const span = step * SPAN;
    for (let cord = 0; cord < CORDS; cord++) {
      const a0 = phase + cord * step;
      const accent = (cord * 5 + ring * 3) % 23 === 0;
      bctx.strokeStyle = accent ? ACCENT : INK;
      bctx.globalAlpha = accent ? 0.92 : 0.9 - 0.06 * Math.sin(ring * 1.7 + cord * 0.6);
      bctx.beginPath();
      for (let k = 0; k <= SEGMENTS; k++) {
        const u = k / SEGMENTS;
        const a = a0 + span * u;
        const px = c + Math.cos(a) * radius;
        const py = c + Math.sin(a) * radius;
        // dash direction: tangent tilted by the twist, with a slight rope wobble
        const dir = a + Math.PI / 2 + twist + 0.2 * Math.sin(u * 5.3 + cord * 1.3 + ring * 0.7);
        const half = dash * (0.85 + 0.2 * Math.sin(u * 4.1 + cord * 0.9)) * 0.5;
        bctx.moveTo(px - Math.cos(dir) * half, py - Math.sin(dir) * half);
        bctx.lineTo(px + Math.cos(dir) * half, py + Math.sin(dir) * half);
      }
      bctx.stroke();
    }
  }
  bctx.globalAlpha = 1;

  // Blit the artwork buffer, fitted to the plate.
  const w = canvas.width;
  const h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const size = Math.min(w, h);
  ctx.drawImage(buffer, (w - size) / 2, (h - size) / 2, size, size);
}

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(() => layout()).observe(plate);
