/**
 * Wave Interference.
 *
 * Three coherent circular wave sources superpose into a low-resolution offscreen ImageData
 * buffer (320x180) mapped through a precomputed 256-step bioluminescent palette LUT, then
 * smoothly scaled to fill the viewport with crisp vector emitter reticles layered on top.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIELD_W = 320; // offscreen simulation buffer width (kept <= 480 for software speed)
const FIELD_H = 180; // offscreen simulation buffer height
const WAVENUMBER = 0.44; // spatial wave frequency (radians per buffer pixel)
const SPEED = 4.6; // outward wave propagation speed (radians per second)
const ORBIT_RADIUS = 0.085; // slow orbital drift of the twin emitters
const DAMPING = 0.0042; // gentle radial distance attenuation
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseReadout = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Offscreen pixel buffer allocated once; zero allocations during rendering.
const offscreen = document.createElement('canvas');
offscreen.width = FIELD_W;
offscreen.height = FIELD_H;
const offCtx = offscreen.getContext('2d');
const imageData = offCtx.createImageData(FIELD_W, FIELD_H);
const pixels = new Uint32Array(imageData.data.buffer);

// Precompute 256-entry RGBA LUT (little-endian ABGR packed for fast Uint32 writes):
// deep ocean trench -> Prussian blue -> luminous cyan -> crisp ice-white crest.
const lut = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let r;
  let g;
  let b;
  if (t < 0.42) {
    const u = t / 0.42;
    r = Math.round(5 + u * 6);
    g = Math.round(13 + u * 27);
    b = Math.round(24 + u * 44);
  } else if (t < 0.78) {
    const u = (t - 0.42) / 0.36;
    r = Math.round(11 + u * 35);
    g = Math.round(40 + u * 145);
    b = Math.round(68 + u * 148);
  } else {
    const u = (t - 0.78) / 0.22;
    r = Math.round(46 + u * 195);
    g = Math.round(185 + u * 67);
    b = Math.round(216 + u * 38);
  }
  lut[i] = (255 << 24) | (b << 16) | (g << 8) | r;
}

const pointer = { active: false, x: 0.68, y: 0.5 };

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const angle = now * 0.52;
  const phase = now * SPEED;

  // Three coherent wave emitters biased toward the right half for clear editorial framing.
  const s1x = FIELD_W * (0.55 + Math.cos(angle) * ORBIT_RADIUS);
  const s1y = FIELD_H * (0.34 + Math.sin(angle) * ORBIT_RADIUS * 1.4);

  const s2x = FIELD_W * (0.81 - Math.cos(angle) * ORBIT_RADIUS);
  const s2y = FIELD_H * (0.66 - Math.sin(angle) * ORBIT_RADIUS * 1.4);

  const s3x = FIELD_W * (pointer.active ? pointer.x : 0.68 + Math.sin(angle * 0.7) * 0.04);
  const s3y = FIELD_H * (pointer.active ? pointer.y : 0.49 + Math.cos(angle * 0.9) * 0.05);

  let idx = 0;
  for (let y = 0; y < FIELD_H; y++) {
    const dy1 = y - s1y;
    const dy2 = y - s2y;
    const dy3 = y - s3y;
    const dy1Sq = dy1 * dy1;
    const dy2Sq = dy2 * dy2;
    const dy3Sq = dy3 * dy3;

    for (let x = 0; x < FIELD_W; x++) {
      const dx1 = x - s1x;
      const dx2 = x - s2x;
      const dx3 = x - s3x;

      const d1 = Math.sqrt(dx1 * dx1 + dy1Sq);
      const d2 = Math.sqrt(dx2 * dx2 + dy2Sq);
      const d3 = Math.sqrt(dx3 * dx3 + dy3Sq);

      const w1 = Math.sin(d1 * WAVENUMBER - phase) / (1 + d1 * DAMPING);
      const w2 = Math.sin(d2 * WAVENUMBER - phase + 0.5) / (1 + d2 * DAMPING);
      const w3 = Math.sin(d3 * WAVENUMBER - phase * 1.0 + 1.8) * 0.85 / (1 + d3 * DAMPING);

      // Map combined wave height [-2.6..2.6] into [0..255] with crisp crest contrast
      const sum = (w1 + w2 + w3) * 0.36;
      const norm = 0.5 + 0.5 * Math.tanh(sum * 1.75);
      const shade = norm < 0 ? 0 : norm > 1 ? 255 : (norm * 255) | 0;
      pixels[idx++] = lut[shade];
    }
  }

  offCtx.putImageData(imageData, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(offscreen, 0, 0, width, height);

  // Crisp full-resolution emitter reticles layered over the wave tank
  const emitters = [
    [s1x / FIELD_W * width, s1y / FIELD_H * height, 'S1'],
    [s2x / FIELD_W * width, s2y / FIELD_H * height, 'S2'],
    [s3x / FIELD_W * width, s3y / FIELD_H * height, 'S3'],
  ];

  ctx.save();
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  for (let i = 0; i < emitters.length; i++) {
    const [ex, ey, label] = emitters[i];
    const pulseR = 12 + ((now * 28 + i * 11) % 24);
    ctx.strokeStyle = 'rgba(255, 130, 92, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(ex, ey, pulseR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(235, 247, 251, 0.78)';
    ctx.beginPath();
    ctx.moveTo(ex - 9, ey);
    ctx.lineTo(ex + 9, ey);
    ctx.moveTo(ex, ey - 9);
    ctx.lineTo(ex, ey + 9);
    ctx.stroke();

    ctx.fillStyle = '#ff825c';
    ctx.beginPath();
    ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(235, 247, 251, 0.85)';
    ctx.fillText(label, ex + 10, ey - 8);
  }
  ctx.restore();

  phaseReadout.textContent = `${(phase % (Math.PI * 2)).toFixed(2)} rad`;
}

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  pointer.active = true;
  pointer.x = (event.clientX - rect.left) / rect.width;
  pointer.y = (event.clientY - rect.top) / rect.height;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
