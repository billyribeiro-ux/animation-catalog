/**
 * The classic ASCII torus, drawn on a plain 2D canvas. Every sample of the donut surface is
 * rotated by two time-driven angles, projected into a grid of glyph cells with a per-cell
 * z-buffer, and lit through its surface normal so each surviving cell prints one character
 * from a twelve-glyph density ramp. The whole frame is a pure function of the clock, so the
 * spin reads identically at any frame rate and needs no stored state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_W = 11;           // glyph cell width, CSS px
const CELL_H = 13;           // glyph cell height, CSS px
const R1 = 1;                // tube radius
const R2 = 2;                // torus radius
const K2 = 5.2;              // camera distance
const SPEED_A = 0.85;        // rad/s rotation about x
const SPEED_B = 0.58;        // rad/s rotation about z
const THETA_STEPS = 92;      // samples around the tube
const PHI_STEPS = 150;       // samples around the torus
const RAMP = '.,-~:;=!*#$@'; // dark to bright glyph ramp
const RAMP_COLORS = ['#3a4250', '#4c5666', '#5f6b7e', '#73819a', '#8896b1', '#9ea9c4', '#b3bcd3', '#c8cde0', '#d9d8e8', '#e7e2ee', '#f2ebf2', '#fbf5ec'];
const LIGHT = [-0.32, -0.42, 0.85]; // direction to the light, normalised below
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const GLYPH = 26;
const TWO_PI = Math.PI * 2;

const lLen = Math.hypot(LIGHT[0], LIGHT[1], LIGHT[2]);
const LX = LIGHT[0] / lLen, LY = LIGHT[1] / lLen, LZ = LIGHT[2] / lLen;

const atlas = document.createElement('canvas');
atlas.width = GLYPH * RAMP.length;
atlas.height = GLYPH;
{
  const a = atlas.getContext('2d');
  a.font = `700 ${GLYPH - 6}px ${MONO}`;
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  for (let i = 0; i < RAMP.length; i++) {
    a.fillStyle = RAMP_COLORS[i];
    a.fillText(RAMP[i], i * GLYPH + GLYPH / 2, GLYPH / 2 + 1);
  }
}
const glow = document.createElement('canvas');
glow.width = 320;
glow.height = 320;
{
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(160, 160, 10, 160, 160, 160);
  grad.addColorStop(0, 'rgba(255, 224, 190, 0.09)');
  grad.addColorStop(1, 'rgba(255, 224, 190, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 320, 320);
}

let W = 1, H = 1, cols = 8, rows = 6, cellW = CELL_W, cellH = CELL_H;
let cxOff = 5, cyOff = 3, K1 = 10, aspect = CELL_W / CELL_H;
let zbuf = new Float32Array(cols * rows);
let sbuf = new Int16Array(cols * rows);
let stars = [];

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.max(8, Math.round(W / CELL_W));
  cellW = W / cols;
  rows = Math.max(6, Math.round(H / CELL_H));
  cellH = H / rows;
  cxOff = cols * 0.66;
  cyOff = rows * 0.52;
  K1 = Math.min(cols * 0.3, rows * 0.42);
  zbuf = new Float32Array(cols * rows);
  sbuf = new Int16Array(cols * rows);
  stars = [];
  for (let i = 0; i < 52; i++) {
    stars.push({ x: Math.random(), y: Math.random() * 0.9, tw: Math.random() * 6.28, ch: Math.random() < 0.5 ? '.' : '·' });
  }
}

function draw(t) {
  const A = t * SPEED_A, B = t * SPEED_B;
  const cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B);
  sbuf.fill(-1);
  zbuf.fill(0);
  for (let ti = 0; ti < THETA_STEPS; ti++) {
    const th = (ti * TWO_PI) / THETA_STEPS;
    const ct = Math.cos(th), st = Math.sin(th);
    const ringR = R2 + R1 * ct;
    const tubeY = R1 * st;
    for (let pi = 0; pi < PHI_STEPS; pi++) {
      const ph = (pi * TWO_PI) / PHI_STEPS;
      const cf = Math.cos(ph), sf = Math.sin(ph);
      const sc = sf * cA, ss = sf * sA;
      const x1 = ringR * cf;
      const y1 = ringR * sc - tubeY * sA;
      const z1 = ringR * ss + tubeY * cA;
      const nx1 = ct * cf;
      const ny1 = ct * sc - st * sA;
      const nz1 = ct * ss + st * cA;
      const x2 = x1 * cB - y1 * sB;
      const y2 = x1 * sB + y1 * cB;
      const nx2 = nx1 * cB - ny1 * sB;
      const ny2 = nx1 * sB + ny1 * cB;
      const L = nx2 * LX + ny2 * LY + nz1 * LZ;
      if (L <= 0.03) continue;
      const z = K2 + z1;
      const ooz = 1 / z;
      const col = (cxOff + K1 * ooz * x2) | 0;
      const row = (cyOff - K1 * ooz * y2 * aspect) | 0;
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
      const cell = row * cols + col;
      if (ooz <= zbuf[cell]) continue;
      let lb = Math.sqrt(L);
      let idx = (lb * 14) | 0;
      if (idx > 11) idx = 11;
      zbuf[cell] = ooz;
      sbuf[cell] = idx;
    }
  }

  ctx.clearRect(0, 0, W, H);
  ctx.font = `500 11px ${MONO}`;
  ctx.textAlign = 'center';
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.globalAlpha = 0.12 + 0.12 * (0.5 + 0.5 * Math.sin(t * 1.3 + s.tw));
    ctx.fillStyle = '#c8d2e6';
    ctx.fillText(s.ch, s.x * W, s.y * (cyOff * cellH));
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(glow, cxOff * cellW - 160, cyOff * cellH - 160);
  for (let cell = 0; cell < sbuf.length; cell++) {
    const idx = sbuf[cell];
    if (idx < 0) continue;
    const x = cell % cols;
    const y = (cell / cols) | 0;
    ctx.drawImage(atlas, idx * GLYPH, 0, GLYPH, GLYPH, x * cellW - 0.3, y * cellH - 0.3, cellW + 0.6, cellH + 0.6);
  }
  ctx.font = `500 11px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(200, 210, 230, 0.5)';
  ctx.fillText(`A ${(A % TWO_PI).toFixed(2)} rad · B ${(B % TWO_PI).toFixed(2)} rad · ${THETA_STEPS * PHI_STEPS} samples`, W - 22, 30);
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
draw(0.6);
requestAnimationFrame(frame);
