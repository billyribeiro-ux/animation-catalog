/**
 * Glowing P31 green phosphor XY oscilloscope sweeping 3D-projected harmonic Lissajous knots.
 *
 * Smoothly blends between integer harmonic triples while rotating the 3D knot and advancing a
 * luminous electron beam head with trailing phosphor persistence inside an etched CRT graticule.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 280; // samples along the closed harmonic curve
const MORPH_PERIOD = 7.2; // seconds to transition between harmonic knot ratios
const ROTATE_Y = 0.65; // radians per second around vertical axis
const ROTATE_X = 0.38; // radians per second pitch oscillation
const BEAM_SPEED = 0.85; // revolutions of the bright leading beam head per second
const PERSPECTIVE = 3.2; // camera distance for 3D projection
const HARMONICS = [
  [3, 2, 5],
  [5, 4, 3],
  [2, 3, 4],
  [4, 5, 3],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ratioOut = document.querySelector('[data-ratio]');
const phaseOut = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-bake phosphor beam head flare sprite once.
const beamSprite = document.createElement('canvas');
beamSprite.width = 48;
beamSprite.height = 48;
const bctx = beamSprite.getContext('2d');
const bg = bctx.createRadialGradient(24, 24, 1, 24, 24, 24);
bg.addColorStop(0, 'rgba(235, 255, 240, 1)');
bg.addColorStop(0.25, 'rgba(110, 255, 160, 0.85)');
bg.addColorStop(0.6, 'rgba(34, 197, 94, 0.25)');
bg.addColorStop(1, 'rgba(34, 197, 94, 0)');
bctx.fillStyle = bg;
bctx.fillRect(0, 0, 48, 48);

const ptsX = new Float32Array(SEGMENTS + 1);
const ptsY = new Float32Array(SEGMENTS + 1);
const ptsZ = new Float32Array(SEGMENTS + 1);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawGraticule(x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fillStyle = '#05110a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.clip();

  // Etched CRT grid lines (10x8 divisions) with center hairline ticks.
  const cols = 10;
  const rows = 8;
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.11)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < cols; i++) {
    const gx = Math.round(x + (w * i) / cols) + 0.5;
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
  }
  for (let j = 1; j < rows; j++) {
    const gy = Math.round(y + (h * j) / rows) + 0.5;
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
  }
  ctx.stroke();

  // Central axes and subdivision ticks.
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.24)';
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.moveTo(x, cy);
  ctx.lineTo(x + w, cy);
  const subX = w / (cols * 5);
  for (let gx = x; gx <= x + w; gx += subX) {
    ctx.moveTo(gx, cy - 3.5);
    ctx.lineTo(gx, cy + 3.5);
  }
  const subY = h / (rows * 5);
  for (let gy = y; gy <= y + h; gy += subY) {
    ctx.moveTo(cx - 3.5, gy);
    ctx.lineTo(cx + 3.5, gy);
  }
  ctx.stroke();
  ctx.restore();
}

function render(now) {
  ctx.fillStyle = '#040b07';
  ctx.fillRect(0, 0, width, height);

  // Frame the oscilloscope tube cleanly on the right side of the hero.
  const marginY = height * 0.09;
  const scopeH = height - marginY * 2;
  const scopeW = Math.min(width * 0.58, scopeH * 1.32);
  const scopeX = Math.max(width * 0.37, width - scopeW - width * 0.055);
  const scopeY = (height - scopeH) * 0.5;
  const cx = scopeX + scopeW * 0.5;
  const cy = scopeY + scopeH * 0.5;
  const scale = Math.min(scopeW, scopeH) * 0.42;

  drawGraticule(scopeX, scopeY, scopeW, scopeH);

  // Morph smoothly between successive 3D harmonic ratios.
  const slot = (now / MORPH_PERIOD) % HARMONICS.length;
  const idx0 = Math.floor(slot);
  const idx1 = (idx0 + 1) % HARMONICS.length;
  const frac = slot - idx0;
  const ease = frac * frac * (3 - 2 * frac);

  const a = HARMONICS[idx0][0] + (HARMONICS[idx1][0] - HARMONICS[idx0][0]) * ease;
  const b = HARMONICS[idx0][1] + (HARMONICS[idx1][1] - HARMONICS[idx0][1]) * ease;
  const c = HARMONICS[idx0][2] + (HARMONICS[idx1][2] - HARMONICS[idx0][2]) * ease;
  const phase = now * 0.68;

  ratioOut.textContent = `${a.toFixed(1)} : ${b.toFixed(1)} : ${c.toFixed(1)}`;
  phaseOut.textContent = `${(phase % (Math.PI * 2)).toFixed(2)} rad`;

  const ry = now * ROTATE_Y + 0.4;
  const rx = Math.sin(now * ROTATE_X) * 0.62 + 0.35;
  const cyRot = Math.cos(ry);
  const syRot = Math.sin(ry);
  const cxRot = Math.cos(rx);
  const sxRot = Math.sin(rx);

  for (let i = 0; i <= SEGMENTS; i++) {
    const u = (i / SEGMENTS) * Math.PI * 2;
    const x0 = Math.sin(a * u + phase);
    const y0 = Math.sin(b * u + phase * 0.7);
    const z0 = Math.cos(c * u - phase * 0.45);

    // Rotate Y then X.
    const x1 = x0 * cyRot - z0 * syRot;
    const z1 = x0 * syRot + z0 * cyRot;
    const y2 = y0 * cxRot - z1 * sxRot;
    const z2 = y0 * sxRot + z1 * cxRot;

    const inv = PERSPECTIVE / (PERSPECTIVE - z2 * 0.85);
    ptsX[i] = cx + x1 * scale * inv;
    ptsY[i] = cy + y2 * scale * inv;
    ptsZ[i] = z2;
  }

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(scopeX, scopeY, scopeW, scopeH, 18);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Three-layer phosphor bloom pass along the full knot.
  const passes = [
    { width: 10, color: 'rgba(34, 197, 94, 0.12)' },
    { width: 4.5, color: 'rgba(74, 222, 128, 0.28)' },
    { width: 1.7, color: 'rgba(167, 243, 208, 0.85)' },
  ];
  for (let p = 0; p < passes.length; p++) {
    ctx.beginPath();
    for (let i = 0; i <= SEGMENTS; i++) {
      if (i === 0) ctx.moveTo(ptsX[i], ptsY[i]);
      else ctx.lineTo(ptsX[i], ptsY[i]);
    }
    ctx.strokeStyle = passes[p].color;
    ctx.lineWidth = passes[p].width;
    ctx.stroke();
  }

  // Hot trailing phosphor arc right behind the active electron beam head.
  const head = ((now * BEAM_SPEED) % 1) * SEGMENTS;
  const tailLen = Math.floor(SEGMENTS * 0.24);
  for (let k = 0; k < tailLen; k++) {
    const i1 = (Math.floor(head) - k + SEGMENTS) % SEGMENTS;
    const i0 = (i1 - 1 + SEGMENTS) % SEGMENTS;
    const energy = 1 - k / tailLen;
    ctx.strokeStyle = `rgba(215, 255, 228, ${(energy * energy * 0.95).toFixed(3)})`;
    ctx.lineWidth = 2.4 + energy * 2.8;
    ctx.beginPath();
    ctx.moveTo(ptsX[i0], ptsY[i0]);
    ctx.lineTo(ptsX[i1], ptsY[i1]);
    ctx.stroke();
  }

  // Glowing phosphor spot at the beam head.
  const hi = Math.floor(head) % SEGMENTS;
  const hx = ptsX[hi];
  const hy = ptsY[hi];
  ctx.drawImage(beamSprite, hx - 22, hy - 22, 44, 44);

  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
