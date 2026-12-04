/**
 * A noise heightmap landscape scrolling toward the viewer, rendered as elevation-shaded
 * ASCII. Each screen row below the horizon is one perspective depth slice of a voxel-style
 * heightmap: terrain is sampled per column, projected, and drawn near-to-far into a
 * per-column coverage buffer, so each slice only paints the band above what nearer ground
 * already covers and far peaks correctly rise over near valleys. Glyph and colour come from
 * slope (a cheap directional light) plus height and distance fog. The camera advances by
 * wall-clock time over an endless procedural field.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_W = 12;          // glyph cell width, CSS px
const CELL_H = 13;          // glyph cell height, CSS px
const SPEED = 30;           // world units per second, forward
const CAM_H = 3.1;          // camera height above the datum plane
const D_NEAR = 2.4;         // depth at the bottom screen row
const HORIZON_AT = 0.42;    // horizon line as a share of viewport height
const X_SPREAD = 1.0;       // world width across the near edge
const AMPL = 2.7;           // peak amplitude of the heightfield
const FOG_DIST = 96;        // distance at which terrain fades into the sky
const RAMP = " .,:;i1tfLCG08@"; // flat/dark to high/bright
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const GLYPH = 26;

// Elevation-tinted ramp colours, lerped once between four anchors.
const ANCHORS = [[23, 41, 58], [55, 83, 110], [127, 163, 191], [238, 246, 253]];
const RAMP_COLORS = [];
for (let i = 0; i < RAMP.length; i++) {
  const u = (i / (RAMP.length - 1)) * (ANCHORS.length - 1);
  const k = Math.min(ANCHORS.length - 2, Math.floor(u));
  const f = u - k;
  const mix = (a, b) => Math.round(a + (b - a) * f);
  RAMP_COLORS.push(`rgb(${mix(ANCHORS[k][0], ANCHORS[k + 1][0])}, ${mix(ANCHORS[k][1], ANCHORS[k + 1][1])}, ${mix(ANCHORS[k][2], ANCHORS[k + 1][2])})`);
}

const atlas = document.createElement('canvas');
atlas.width = GLYPH * (RAMP.length - 1);
atlas.height = GLYPH;
{
  const a = atlas.getContext('2d');
  a.font = `700 ${GLYPH - 7}px ${MONO}`;
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  for (let i = 1; i < RAMP.length; i++) {
    a.fillStyle = RAMP_COLORS[i];
    a.fillText(RAMP[i], (i - 1) * GLYPH + GLYPH / 2, GLYPH / 2 + 1);
  }
}

const fract = (v) => v - Math.floor(v);
const hash2 = (ix, iz) => fract(Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453);
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function heightAt(x, z) {
  const massif = noise(x * 0.085 + 41.7, z * 0.085 + 9.2);
  const relief = 0.3 + 1.7 * massif * massif;
  const h = noise(x * 0.55, z * 0.55) * 0.55 + noise(x * 1.35 + 7.7, z * 1.35 + 3.1) * 0.3 + noise(x * 3.1 + 13.4, z * 3.1 + 21.8) * 0.15;
  return h * relief * AMPL;
}

let W = 1, H = 1, cols = 8, rows = 6, cellW = CELL_W, cellH = CELL_H;
let horizonRow = 2, kDepth = 1, focal = 1;
let ybuffer = new Int16Array(cols);
let curH = new Float32Array(cols);
let prevH = new Float32Array(cols);
let stars = [];
let horizonGlow = null;

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.max(8, Math.round(W / CELL_W));
  cellW = W / cols;
  rows = Math.max(8, Math.round(H / CELL_H));
  cellH = H / rows;
  horizonRow = Math.max(3, Math.round(rows * HORIZON_AT));
  kDepth = D_NEAR * (rows - horizonRow - 1);
  focal = kDepth / CAM_H;
  ybuffer = new Int16Array(cols);
  curH = new Float32Array(cols);
  prevH = new Float32Array(cols);
  stars = [];
  for (let i = 0; i < 64; i++) {
    stars.push({ x: Math.random(), y: Math.random() * 0.9, tw: Math.random() * 6.28, ch: Math.random() < 0.4 ? '+' : (Math.random() < 0.5 ? '.' : '·') });
  }
  horizonGlow = document.createElement('canvas');
  horizonGlow.width = Math.max(2, Math.round(W / 2));
  horizonGlow.height = 26;
  const g = horizonGlow.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 26);
  grad.addColorStop(0, 'rgba(143, 208, 255, 0)');
  grad.addColorStop(1, 'rgba(143, 208, 255, 0.14)');
  g.fillStyle = grad;
  g.fillRect(0, 0, horizonGlow.width, 26);
}

function draw(t) {
  const camZ = t * SPEED;
  const camY = CAM_H + 0.22 * Math.sin(t * 0.45);
  ctx.fillStyle = '#0a1420';
  ctx.fillRect(0, 0, W, H);
  ctx.font = `500 11px ${MONO}`;
  ctx.textAlign = 'center';
  const skyBottom = horizonRow * cellH;
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.globalAlpha = 0.1 + 0.14 * (0.5 + 0.5 * Math.sin(t * 1.2 + s.tw));
    ctx.fillStyle = '#bcd9ee';
    ctx.fillText(s.ch, s.x * W, s.y * Math.max(20, skyBottom - 10));
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(horizonGlow, 0, skyBottom - 24, W, 26);

  ybuffer.fill(rows);
  for (let rr = rows - 1; rr > horizonRow; rr--) {
    const d = kDepth / (rr - horizonRow);
    const inv = focal / d;
    const scale = (X_SPREAD * 2 * d) / cols;
    for (let c = 0; c < cols; c++) {
      const wx = (c - cols * 0.5) * scale;
      const h = heightAt(wx, camZ + d);
      curH[c] = h;
      const yTop = (horizonRow + (camY - h) * inv) | 0;
      if (yTop >= ybuffer[c]) continue;
      const slopeX = heightAt(wx + 0.26, camZ + d) - h;
      let shade = 0.62 - slopeX * 2.4 + (prevH[c] - h) * 2.6 + h * 0.03;
      let fog = 1 - d / FOG_DIST;
      if (fog < 0) fog = 0;
      shade *= 0.25 + 0.75 * fog;
      let idx = (shade * (RAMP.length - 1)) | 0;
      if (idx < 1) idx = 1;
      else if (idx > RAMP.length - 1) idx = RAMP.length - 1;
      const y0 = yTop < 0 ? 0 : yTop;
      for (let y = y0; y < ybuffer[c]; y++) {
        ctx.drawImage(atlas, (idx - 1) * GLYPH, 0, GLYPH, GLYPH, c * cellW - 0.4, y * cellH - 0.4, cellW + 0.8, cellH + 0.8);
      }
      ybuffer[c] = y0;
    }
    prevH.set(curH);
  }

  ctx.font = `500 11px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(189, 217, 238, 0.5)';
  ctx.fillText(`alt ${camY.toFixed(1)} u · pos ${camZ.toFixed(0)} u · fog ${FOG_DIST} u`, W - 22, H - 18);
  ctx.textAlign = 'left';
}

new ResizeObserver(layout).observe(hero);
layout();

let last = null;
function frame(now) {
  const t = now / 1000;
  if (last === null) last = now;
  last = now;
  draw(t);
  requestAnimationFrame(frame);
}
draw(0.4);
requestAnimationFrame(frame);
