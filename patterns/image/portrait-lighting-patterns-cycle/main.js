/**
 * Portrait lighting patterns, cycled on one drawn sitter. Butterfly, Rembrandt, split and
 * loop each hold for a beat: the key light swings to its new angle, the shading field and
 * the named shadow shape sweep across the face, the catchlights move with the light, and
 * the studio chip names the setup. Shading is an albedo canvas multiplied by a per-frame
 * light field, so every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEQUENCE = ['butterfly', 'rembrandt', 'split', 'loop'];
const HOLD = 1.9; // s each setup holds, settled
const SWING = 0.5; // s the key takes to swing to the next setup
const LOOP = SEQUENCE.length * (HOLD + SWING);
// ----------------------------------------------------------------------------------------------

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, p) => a + (b - a) * p;
const easeIO = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const nameEl = document.querySelector('[data-name]');
const indexEl = document.querySelector('[data-index]');
const metaEl = document.querySelector('[data-meta]');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const acanvas = document.createElement('canvas');
const actx = acanvas.getContext('2d');
const scanvas = document.createElement('canvas');
const sctx = scanvas.getContext('2d');

let W = 8;
let H = 8;
let bx = 0;
let by = 0;
let bw = 1;
let bh = 1;
const px = (u, v) => [bx + u * bw, by + v * bh];

function shadeBlob(c, x, y, rx, ry, rot, rgb, a) {
  if (a <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(Math.max(1, rx), Math.max(1, ry));
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.6, `rgba(${rgb},${a * 0.5})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(-1.2, -1.2, 2.4, 2.4);
  c.restore();
}

function litPoly(c, pts, a) {
  if (a <= 0.01) return;
  const g = c.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]);
  g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
  g.addColorStop(1, `rgba(255, 255, 255, ${a * 0.25})`);
  c.fillStyle = g;
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
  c.fill();
}

const SETUPS = {
  butterfly: {
    name: 'Butterfly',
    index: 'Setup 01 / 04',
    axis: 'y',
    meta: 'Key on axis, high · fill 1:2|Symmetric shadow under the nose · both eyes catch',
    stops: [[0, 255], [0.35, 244], [0.7, 214], [1, 168]],
    lamp: [0.42, 0.19],
    catch: [[0.419, 0.318], [0.581, 0.318]],
    shapes(a) {
      shadeBlob(sctx, ...px(0.469, 0.47), bw * 0.033, bh * 0.013, 0, '10,8,5', 0.4 * a);
      shadeBlob(sctx, ...px(0.531, 0.47), bw * 0.033, bh * 0.013, 0, '10,8,5', 0.4 * a);
      shadeBlob(sctx, ...px(0.5, 0.462), bw * 0.02, bh * 0.008, 0, '10,8,5', 0.26 * a);
      shadeBlob(sctx, ...px(0.5, 0.548), bw * 0.045, bh * 0.012, 0, '10,8,5', 0.26 * a);
      shadeBlob(sctx, ...px(0.5, 0.62), bw * 0.05, bh * 0.026, 0, '10,8,5', 0.45 * a);
      shadeBlob(sctx, ...px(0.423, 0.3), bw * 0.05, bh * 0.018, 0, '10,8,5', 0.1 * a);
      shadeBlob(sctx, ...px(0.577, 0.3), bw * 0.05, bh * 0.018, 0, '10,8,5', 0.1 * a);
    },
  },
  rembrandt: {
    name: 'Rembrandt',
    index: 'Setup 02 / 04',
    axis: 'x',
    meta: 'Key 45° camera left · fill 1:4|Triangle of light on the shadow cheek · one catchlight',
    stops: [[0, 255], [0.36, 238], [0.58, 122], [1, 44]],
    lamp: [0.14, 0.6],
    catch: [[0.414, 0.322]],
    shapes(a) {
      shadeBlob(sctx, ...px(0.577, 0.315), bw * 0.048, bh * 0.026, 0, '10,8,5', 0.22 * a);
      shadeBlob(sctx, ...px(0.537, 0.472), bw * 0.03, bh * 0.017, 0.35, '10,8,5', 0.3 * a);
      litPoly(sctx, [px(0.55, 0.375), px(0.652, 0.395), px(0.632, 0.5), px(0.553, 0.478)], 0.42 * a);
    },
  },
  split: {
    name: 'Split',
    index: 'Setup 03 / 04',
    axis: 'x',
    meta: 'Key 90° camera left · fill 1:8|Face divided down the nose · one catchlight',
    stops: [[0, 255], [0.44, 238], [0.53, 64], [1, 24]],
    lamp: [0.11, 0.64],
    catch: [[0.414, 0.326]],
    shapes(a) {
      shadeBlob(sctx, ...px(0.577, 0.33), bw * 0.055, bh * 0.042, 0, '10,8,5', 0.28 * a);
      shadeBlob(sctx, ...px(0.52, 0.42), bw * 0.02, bh * 0.095, 0, '10,8,5', 0.22 * a);
    },
  },
  loop: {
    name: 'Loop',
    index: 'Setup 04 / 04',
    axis: 'x',
    meta: 'Key 35° camera left · fill 1:3|Nose shadow loops toward the mouth corner',
    stops: [[0, 255], [0.4, 246], [0.66, 158], [1, 76]],
    lamp: [0.2, 0.56],
    catch: [[0.414, 0.322]],
    shapes(a) {
      shadeBlob(sctx, ...px(0.546, 0.49), bw * 0.04, bh * 0.014, 0.5, '10,8,5', 0.4 * a);
      shadeBlob(sctx, ...px(0.622, 0.43), bw * 0.038, bh * 0.05, 0, '10,8,5', 0.15 * a);
    },
  },
};

function headPath(c) {
  c.beginPath();
  c.moveTo(...px(0.5, 0.065));
  c.bezierCurveTo(...px(0.61, 0.065), ...px(0.678, 0.145), ...px(0.682, 0.255));
  c.bezierCurveTo(...px(0.686, 0.335), ...px(0.664, 0.4), ...px(0.634, 0.442));
  c.bezierCurveTo(...px(0.608, 0.478), ...px(0.578, 0.518), ...px(0.556, 0.545));
  c.bezierCurveTo(...px(0.538, 0.565), ...px(0.518, 0.582), ...px(0.508, 0.592));
  c.bezierCurveTo(...px(0.504, 0.602), ...px(0.496, 0.602), ...px(0.492, 0.592));
  c.bezierCurveTo(...px(0.482, 0.582), ...px(0.462, 0.565), ...px(0.444, 0.545));
  c.bezierCurveTo(...px(0.422, 0.518), ...px(0.392, 0.478), ...px(0.366, 0.442));
  c.bezierCurveTo(...px(0.342, 0.405), ...px(0.316, 0.335), ...px(0.318, 0.255));
  c.bezierCurveTo(...px(0.322, 0.145), ...px(0.39, 0.065), ...px(0.5, 0.065));
  c.closePath();
}

function hairPath(c) {
  c.beginPath();
  c.moveTo(...px(0.302, 0.31));
  c.bezierCurveTo(...px(0.282, 0.115), ...px(0.372, 0.042), ...px(0.5, 0.042));
  c.bezierCurveTo(...px(0.628, 0.042), ...px(0.718, 0.115), ...px(0.698, 0.31));
  c.bezierCurveTo(...px(0.694, 0.252), ...px(0.676, 0.185), ...px(0.638, 0.158));
  c.bezierCurveTo(...px(0.596, 0.13), ...px(0.545, 0.148), ...px(0.5, 0.15));
  c.bezierCurveTo(...px(0.455, 0.148), ...px(0.404, 0.13), ...px(0.362, 0.158));
  c.bezierCurveTo(...px(0.324, 0.185), ...px(0.306, 0.252), ...px(0.302, 0.31));
  c.closePath();
}

function eye(c, cu) {
  const cv = 0.33;
  const hw = 0.036;
  // socket shade
  shadeBlob(c, ...px(cu, cv - 0.022), bw * 0.045, bh * 0.022, 0, '96, 62, 40', 0.1);
  // white of the eye
  c.fillStyle = '#e4ded2';
  c.beginPath();
  c.moveTo(...px(cu - hw, cv));
  c.quadraticCurveTo(...px(cu, cv - 0.03), ...px(cu + hw, cv));
  c.quadraticCurveTo(...px(cu, cv + 0.024), ...px(cu - hw, cv));
  c.closePath();
  c.fill();
  // iris and pupil, clipped to the eye
  c.save();
  c.clip();
  c.fillStyle = '#3f2d1d';
  c.beginPath();
  c.arc(...px(cu, cv - 0.001), bw * 0.0145, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#191008';
  c.beginPath();
  c.arc(...px(cu, cv - 0.001), bw * 0.0062, 0, Math.PI * 2);
  c.fill();
  c.restore();
  // lids
  c.strokeStyle = '#2e1e12';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(...px(cu - hw, cv));
  c.quadraticCurveTo(...px(cu, cv - 0.03), ...px(cu + hw, cv));
  c.stroke();
  c.strokeStyle = 'rgba(110, 70, 45, 0.5)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(...px(cu - hw * 0.9, cv + 0.008));
  c.quadraticCurveTo(...px(cu, cv + 0.024), ...px(cu + hw * 0.9, cv + 0.008));
  c.stroke();
  // lid crease
  c.strokeStyle = 'rgba(120, 80, 52, 0.45)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(...px(cu - hw * 0.85, cv - 0.034));
  c.quadraticCurveTo(...px(cu, cv - 0.046), ...px(cu + hw * 0.85, cv - 0.034));
  c.stroke();
}

function drawBust(c) {
  // ears, behind the head: top at the brow, bottom at the nose base
  c.fillStyle = '#b5927a';
  for (const [eu, dir] of [[0.307, 1], [0.693, -1]]) {
    c.beginPath();
    c.ellipse(...px(eu, 0.366), bw * 0.016, bh * 0.066, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(96, 62, 40, 0.35)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(...px(eu - dir * 0.006, 0.338));
    c.quadraticCurveTo(...px(eu - dir * 0.012, 0.368), ...px(eu - dir * 0.004, 0.394));
    c.stroke();
  }
  // neck
  c.fillStyle = '#c2a184';
  c.beginPath();
  c.moveTo(...px(0.45, 0.565));
  c.lineTo(...px(0.44, 0.745));
  c.lineTo(...px(0.56, 0.745));
  c.lineTo(...px(0.55, 0.565));
  c.closePath();
  c.fill();
  c.save();
  c.beginPath();
  c.moveTo(...px(0.45, 0.565));
  c.lineTo(...px(0.44, 0.745));
  c.lineTo(...px(0.56, 0.745));
  c.lineTo(...px(0.55, 0.565));
  c.closePath();
  c.clip();
  shadeBlob(c, ...px(0.5, 0.6), bw * 0.07, bh * 0.026, 0, '74, 46, 28', 0.4);
  c.restore();
  // garment
  c.fillStyle = '#26242b';
  c.beginPath();
  c.moveTo(...px(0.02, 1.03));
  c.bezierCurveTo(...px(0.06, 0.89), ...px(0.12, 0.82), ...px(0.22, 0.79));
  c.bezierCurveTo(...px(0.3, 0.765), ...px(0.38, 0.752), ...px(0.438, 0.746));
  c.lineTo(...px(0.562, 0.746));
  c.bezierCurveTo(...px(0.62, 0.752), ...px(0.7, 0.765), ...px(0.78, 0.79));
  c.bezierCurveTo(...px(0.88, 0.82), ...px(0.94, 0.89), ...px(0.98, 1.03));
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  c.lineWidth = 3;
  for (const [u0, u1] of [[0.16, 0.3], [0.7, 0.84], [0.44, 0.56]]) {
    c.beginPath();
    c.moveTo(...px(u0, 0.86));
    c.quadraticCurveTo(...px((u0 + u1) / 2, 0.93), ...px(u1, 0.99));
    c.stroke();
  }
  c.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(...px(0.438, 0.746));
  c.quadraticCurveTo(...px(0.5, 0.78), ...px(0.562, 0.746));
  c.stroke();
  // head
  c.fillStyle = '#c2a184';
  headPath(c);
  c.fill();
  // soft modelling, clipped to the head
  c.save();
  headPath(c);
  c.clip();
  shadeBlob(c, ...px(0.5, 0.235), bw * 0.1, bh * 0.045, 0, '255, 244, 228', 0.08);
  shadeBlob(c, ...px(0.345, 0.3), bw * 0.045, bh * 0.05, 0, '96, 62, 40', 0.08);
  shadeBlob(c, ...px(0.655, 0.3), bw * 0.045, bh * 0.05, 0, '96, 62, 40', 0.08);
  shadeBlob(c, ...px(0.41, 0.395), bw * 0.055, bh * 0.04, 0, '255, 244, 228', 0.09);
  shadeBlob(c, ...px(0.59, 0.395), bw * 0.055, bh * 0.04, 0, '255, 244, 228', 0.09);
  shadeBlob(c, ...px(0.42, 0.46), bw * 0.05, bh * 0.035, 0, '96, 62, 40', 0.07);
  shadeBlob(c, ...px(0.58, 0.46), bw * 0.05, bh * 0.035, 0, '96, 62, 40', 0.07);
  shadeBlob(c, ...px(0.5, 0.545), bw * 0.09, bh * 0.025, 0, '96, 62, 40', 0.08);
  c.restore();
  // brows, filled tapering shapes
  c.fillStyle = '#241a12';
  for (const dir of [1, -1]) {
    const u = (x) => (dir === 1 ? x : 1 - x);
    c.beginPath();
    c.moveTo(...px(u(0.352), 0.3));
    c.quadraticCurveTo(...px(u(0.4), 0.281), ...px(u(0.455), 0.3));
    c.lineTo(...px(u(0.455), 0.313));
    c.quadraticCurveTo(...px(u(0.4), 0.296), ...px(u(0.352), 0.313));
    c.closePath();
    c.fill();
  }
  // eyes
  eye(c, 0.423);
  eye(c, 0.577);
  // nose
  c.strokeStyle = 'rgba(96, 62, 40, 0.2)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(...px(0.483, 0.33));
  c.lineTo(...px(0.487, 0.425));
  c.moveTo(...px(0.517, 0.33));
  c.lineTo(...px(0.513, 0.425));
  c.stroke();
  c.fillStyle = 'rgba(255, 244, 228, 0.1)';
  c.beginPath();
  c.ellipse(...px(0.5, 0.36), bw * 0.011, bh * 0.05, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(196, 146, 108, 0.75)';
  c.beginPath();
  c.ellipse(...px(0.5, 0.445), bw * 0.023, bh * 0.0145, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(70, 42, 26, 0.9)';
  for (const [nu, rot] of [[0.469, 0.35], [0.531, -0.35]]) {
    c.beginPath();
    c.ellipse(...px(nu, 0.462), bw * 0.0095, bh * 0.0065, rot, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = 'rgba(96, 62, 40, 0.45)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(...px(0.453, 0.45));
  c.quadraticCurveTo(...px(0.458, 0.468), ...px(0.473, 0.47));
  c.moveTo(...px(0.547, 0.45));
  c.quadraticCurveTo(...px(0.542, 0.468), ...px(0.527, 0.47));
  c.stroke();
  // philtrum
  c.strokeStyle = 'rgba(96, 62, 40, 0.2)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(...px(0.494, 0.472));
  c.lineTo(...px(0.492, 0.498));
  c.moveTo(...px(0.506, 0.472));
  c.lineTo(...px(0.508, 0.498));
  c.stroke();
  // lips
  c.fillStyle = '#8d5648';
  c.beginPath();
  c.moveTo(...px(0.434, 0.521));
  c.quadraticCurveTo(...px(0.462, 0.504), ...px(0.488, 0.512));
  c.quadraticCurveTo(...px(0.493, 0.499), ...px(0.5, 0.501));
  c.quadraticCurveTo(...px(0.507, 0.499), ...px(0.512, 0.512));
  c.quadraticCurveTo(...px(0.538, 0.504), ...px(0.566, 0.521));
  c.quadraticCurveTo(...px(0.5, 0.525), ...px(0.434, 0.521));
  c.closePath();
  c.fill();
  c.fillStyle = '#b07a68';
  c.beginPath();
  c.moveTo(...px(0.444, 0.524));
  c.quadraticCurveTo(...px(0.5, 0.562), ...px(0.556, 0.524));
  c.quadraticCurveTo(...px(0.5, 0.536), ...px(0.444, 0.524));
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255, 244, 228, 0.16)';
  c.beginPath();
  c.ellipse(...px(0.5, 0.543), bw * 0.028, bh * 0.009, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(88, 44, 30, 0.65)';
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(...px(0.434, 0.521));
  c.quadraticCurveTo(...px(0.5, 0.531), ...px(0.566, 0.521));
  c.stroke();
  c.fillStyle = 'rgba(88, 44, 30, 0.55)';
  for (const mu of [0.436, 0.564]) {
    c.beginPath();
    c.arc(...px(mu, 0.522), 1.8, 0, Math.PI * 2);
    c.fill();
  }
  // chin crease
  c.strokeStyle = 'rgba(96, 62, 40, 0.3)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(...px(0.47, 0.562));
  c.quadraticCurveTo(...px(0.5, 0.572), ...px(0.53, 0.562));
  c.stroke();
  // hair, over the forehead and down past the temples
  c.fillStyle = '#231b16';
  hairPath(c);
  c.fill();
  // sideburns
  for (const dir of [1, -1]) {
    const u = (x) => (dir === 1 ? x : 1 - x);
    c.beginPath();
    c.moveTo(...px(u(0.318), 0.29));
    c.quadraticCurveTo(...px(u(0.322), 0.335), ...px(u(0.338), 0.305));
    c.closePath();
    c.fill();
  }
}

function renderAlbedo() {
  acanvas.width = Math.round(W * DPR);
  acanvas.height = Math.round(H * DPR);
  actx.setTransform(DPR, 0, 0, DPR, 0, 0);
  actx.fillStyle = '#2b2c30';
  actx.fillRect(0, 0, W, H);
  const glow = actx.createRadialGradient(...px(0.5, 0.28), 0, ...px(0.5, 0.28), bw * 0.85);
  glow.addColorStop(0, 'rgba(74, 76, 84, 0.6)');
  glow.addColorStop(1, 'rgba(74, 76, 84, 0)');
  actx.fillStyle = glow;
  actx.fillRect(0, 0, W, H);
  const vg = actx.createLinearGradient(0, H * 0.68, 0, H);
  vg.addColorStop(0, 'rgba(10, 10, 12, 0)');
  vg.addColorStop(1, 'rgba(10, 10, 12, 0.5)');
  actx.fillStyle = vg;
  actx.fillRect(0, 0, W, H);
  drawBust(actx);
}

function linearGrad(s) {
  const hl = px(0.26, 0)[0];
  const hr = px(0.74, 0)[0];
  const hy0 = px(0, 0.04)[1];
  const hy1 = px(0, 0.85)[1];
  const g = s.axis === 'y'
    ? sctx.createLinearGradient(0, hy0, 0, hy1)
    : sctx.createLinearGradient(hl, 0, hr, 0);
  for (const [pos, v] of s.stops) {
    const q = Math.round(v);
    g.addColorStop(pos, `rgb(${q},${q},${q})`);
  }
  return g;
}

function fillShading(cur, nxt, k) {
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sctx.globalAlpha = 1;
  sctx.fillStyle = linearGrad(cur);
  sctx.fillRect(0, 0, W, H);
  if (k > 0.01) {
    sctx.globalAlpha = k;
    sctx.fillStyle = linearGrad(nxt);
    sctx.fillRect(0, 0, W, H);
    sctx.globalAlpha = 1;
  }
  // soft pool of light around the key
  const lx = lerp(cur.lamp[0], nxt.lamp[0], k) * W;
  const ly = px(0.5, 0.28)[1];
  const pool = sctx.createRadialGradient(lx, ly, 0, lx, ly, W * 0.5);
  pool.addColorStop(0, 'rgba(255, 255, 255, 0.1)');
  pool.addColorStop(1, 'rgba(255, 255, 255, 0)');
  sctx.fillStyle = pool;
  sctx.fillRect(0, 0, W, H);
}

function drawLamp(x, y) {
  const face = px(0.5, 0.33);
  const ang = Math.atan2(face[1] - y, face[0] - x);
  const spread = 68;
  const g = ctx.createLinearGradient(x, y, face[0], face[1]);
  g.addColorStop(0, 'rgba(255, 233, 201, 0.15)');
  g.addColorStop(1, 'rgba(255, 233, 201, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(ang + 1.5708) * 7, y + Math.sin(ang + 1.5708) * 7);
  ctx.lineTo(x + Math.cos(ang - 1.5708) * 7, y + Math.sin(ang - 1.5708) * 7);
  ctx.lineTo(face[0] + Math.cos(ang - 1.5708) * spread, face[1] + Math.sin(ang - 1.5708) * spread);
  ctx.lineTo(face[0] + Math.cos(ang + 1.5708) * spread, face[1] + Math.sin(ang + 1.5708) * spread);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a3d42';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + 120);
  ctx.stroke();
  ctx.fillStyle = '#2c2f34';
  ctx.beginPath();
  ctx.ellipse(x, y + 122, 26, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = '#2f3237';
  ctx.beginPath();
  ctx.roundRect(-16, -11, 34, 22, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 218, 0.95)';
  ctx.beginPath();
  ctx.arc(14, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCatch(cur, nxt, k) {
  const draw = (s, f) => {
    if (f <= 0.02) return;
    for (const [u, v] of s.catch) {
      const [x, y] = px(u, v);
      ctx.globalAlpha = 0.35 * f;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.95 * f;
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  ctx.globalAlpha = 1;
  draw(cur, 1 - k);
  draw(nxt, k);
  ctx.globalAlpha = 1;
}

let lastName = '';
function updateDom(key) {
  if (key === lastName) return;
  lastName = key;
  const s = SETUPS[key];
  nameEl.textContent = s.name;
  indexEl.textContent = s.index;
  const parts = s.meta.split('|');
  metaEl.innerHTML = `${parts[0]}<br>${parts[1]}`;
  countEl.textContent = s.index;
}

function render(ms) {
  const t = (ms / 1000) % LOOP;
  const seg = HOLD + SWING;
  const idx = Math.floor(t / seg) % SEQUENCE.length;
  const local = t - idx * seg;
  const inHold = local < HOLD;
  const k = inHold ? 0 : easeIO((local - HOLD) / SWING);
  const cur = SETUPS[SEQUENCE[idx]];
  const nxt = SETUPS[SEQUENCE[(idx + 1) % SEQUENCE.length]];

  fillShading(cur, nxt, k);
  cur.shapes(1 - k);
  nxt.shapes(k);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(acanvas, 0, 0, W, H);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(scanvas, 0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  drawLamp(lerp(cur.lamp[0], nxt.lamp[0], k) * W, lerp(cur.lamp[1], nxt.lamp[1], k) * H);
  drawCatch(cur, nxt, k);
  updateDom(inHold ? SEQUENCE[idx] : SEQUENCE[(idx + 1) % SEQUENCE.length]);
}

function layout() {
  W = Math.max(8, window.innerWidth);
  H = Math.max(8, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scanvas.width = Math.round(W * DPR);
  scanvas.height = Math.round(H * DPR);
  bw = Math.max(60, W * 0.52);
  bh = Math.max(60, H * 0.79);
  bx = W * 0.42;
  by = H * 0.2;
  renderAlbedo();
}

layout();
let t0 = -1;
function frame(now) {
  render(now - t0);
  requestAnimationFrame(frame);
}
render(0);
document.fonts.ready.then(() => {
  t0 = performance.now();
  render(0);
  requestAnimationFrame(frame);
});
window.addEventListener('resize', () => {
  layout();
  render(t0 >= 0 ? performance.now() - t0 : 0);
});
