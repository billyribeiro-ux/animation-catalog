/**
 * Semaphore arm aspect drop — a lower-quadrant home signal worked by the scroll.
 *
 * The scene is a fixed canvas redrawn every frame as a pure function of scroll progress.
 * The arm starts horizontal at danger with the red lamp lit, drops to forty-five degrees
 * as the block clears and the lamp hands over to green, and on the last stretch the
 * evening express streams past the post with motion streaks and steam. Captions, the
 * aspect readout and the progress rail are driven from the same progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 700; // height of the scroll track, in viewports (set in CSS too)
const ARM_DROP = [0.26, 0.62]; // progress window for the drop from horizontal to 45 degrees
const LAMP_SWAP = [0.3, 0.52]; // red lamp hands over to the green lamp
const TRAIN_WINDOW = [0.64, 1.0]; // the express crosses the frame
const POST_X = 0.74; // home signal post, fraction of the width
const ARM_LEN = 0.235; // home signal arm length, fraction of the width
const DISTANT_X = 0.42; // distant signal post, fraction of the width
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const captions = [...document.querySelectorAll('[data-caption]')];
const aspectEl = document.querySelector('[data-aspect]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

let W = 2;
let H = 2;
let DPR = 1;

function resize() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize);
resize();

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function ridge(baseTop, amp, freq, phase, bottom, color) {
  ctx.beginPath();
  ctx.moveTo(0, H * bottom);
  for (let x = 0; x <= W + 16; x += 16) {
    const y = H * baseTop + H * amp * Math.sin((x / W) * Math.PI * 2 * freq + phase);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H * bottom);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function glowLens(x, y, r, rgb, alpha) {
  if (alpha <= 0.02) return;
  const rad = r * 6;
  const g = ctx.createRadialGradient(x, y, 1, x, y, rad);
  g.addColorStop(0, 'rgba(' + rgb + ',' + alpha.toFixed(3) + ')');
  g.addColorStop(1, 'rgba(' + rgb + ',0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
}

function drawPoles(u) {
  const tops = [];
  [0.1, 0.3].forEach((fx) => {
    const x = W * fx;
    const top = H * 0.46;
    ctx.fillStyle = '#12101a';
    ctx.fillRect(x, top, 7 * u, H * 0.705 - top);
    ctx.fillRect(x - 24 * u, top, 56 * u, 5 * u);
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(x - 16 * u + k * 16 * u, top + 8 * u, 2.6 * u, 0, Math.PI * 2);
      ctx.fillStyle = '#c8a04e';
      ctx.fill();
    }
    tops.push([x + 3 * u, top + 8 * u]);
  });
  ctx.strokeStyle = 'rgba(18,14,26,0.8)';
  ctx.lineWidth = 1.4;
  // stub in from the left edge, then pole to pole with a sag
  ctx.beginPath();
  ctx.moveTo(0, H * 0.495);
  ctx.quadraticCurveTo(W * 0.05, H * 0.505, tops[0][0], tops[0][1]);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tops[0][0], tops[0][1]);
  ctx.quadraticCurveTo(W * 0.2, H * 0.512, tops[1][0], tops[1][1]);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tops[1][0], tops[1][1]);
  ctx.quadraticCurveTo(W * 0.5, H * 0.505, W * 0.72, H * 0.472);
  ctx.stroke();
}

function drawDistant(p, u) {
  const px = W * DISTANT_X;
  const baseY = H * 0.672;
  const topY = H * 0.44;
  const pw = 12 * u;
  ctx.fillStyle = '#0e0c15';
  ctx.fillRect(px - pw / 2, topY, pw, baseY - topY);
  ctx.beginPath();
  ctx.arc(px, topY - 1 * u, 5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#b3904e';
  ctx.fill();

  const pivotY = H * 0.475;
  const drop = smooth(0.34, 0.68, p) * (Math.PI / 4);
  const ang = Math.PI - drop;
  const len = W * 0.115;
  const dirX = Math.cos(ang);
  const dirY = Math.sin(ang);
  const perpX = -dirY;
  const perpY = dirX;
  const w0 = 6 * u;
  const w1 = 4 * u;
  const tipX = px + dirX * len;
  const tipY = pivotY + dirY * len;
  const mid = 0.74;
  const mx = px + dirX * len * mid;
  const my = pivotY + dirY * len * mid;
  // fishtail arm: yellow with a notched end
  ctx.beginPath();
  ctx.moveTo(px + perpX * w0, pivotY + perpY * w0);
  ctx.lineTo(mx + perpX * w0, my + perpY * w0);
  ctx.lineTo(tipX + perpX * w1 * 0.7, tipY + perpY * w1 * 0.7);
  ctx.lineTo(tipX - dirX * len * 0.09, tipY - dirY * len * 0.09);
  ctx.lineTo(tipX - perpX * w1 * 0.7, tipY - perpY * w1 * 0.7);
  ctx.lineTo(mx - perpX * w0, my - perpY * w0);
  ctx.lineTo(px - perpX * w0, pivotY - perpY * w0);
  ctx.closePath();
  ctx.fillStyle = '#dcae3e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,16,10,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(px, pivotY, 7 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#c8a04e';
  ctx.fill();

  // amber lamp, lit once the distant is off
  const clear = smooth(0.42, 0.62, p);
  ctx.beginPath();
  ctx.arc(px, pivotY, 5.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = clear > 0.5 ? '#ffc45a' : '#7a5a24';
  ctx.fill();
  glowLens(px, pivotY, 5.5 * u, '255,196,90', 0.4 * clear);
}

function drawHome(p, u) {
  const px = W * POST_X;
  const baseY = H * 0.662;
  const topY = H * 0.058;
  const pw = 20 * u;
  ctx.fillStyle = '#0e0c15';
  ctx.fillRect(px - pw / 2, topY, pw, baseY - topY);
  ctx.fillStyle = 'rgba(234,178,119,0.5)';
  ctx.fillRect(px + pw / 2 - 2, topY + 8 * u, 2, baseY - topY - 16 * u);

  // brass finial: spike and ball
  ctx.fillStyle = '#d9ab5a';
  ctx.fillRect(px - 1.5 * u, topY - 16 * u, 3 * u, 10 * u);
  ctx.beginPath();
  ctx.arc(px, topY - 2 * u, 9 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#d9ab5a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px - 3 * u, topY - 5 * u, 3 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#f2d489';
  ctx.fill();

  // ladder
  ctx.fillStyle = '#1d1926';
  for (let y = H * 0.5; y < H * 0.645; y += 15 * u) {
    ctx.fillRect(px - pw / 2 - 7 * u, y, pw + 14 * u, 2.5 * u);
  }
  ctx.fillRect(px - pw / 2 - 7 * u, H * 0.5, 2.5 * u, H * 0.148);
  ctx.fillRect(px + pw / 2 + 4.5 * u, H * 0.5, 2.5 * u, H * 0.148);

  // brass number plate
  ctx.beginPath();
  ctx.roundRect(px - 11 * u, H * 0.33, 22 * u, 30 * u, 3 * u);
  ctx.fillStyle = '#c8a04e';
  ctx.fill();
  ctx.fillStyle = '#5a4416';
  ctx.font = '600 ' + Math.round(13 * u) + 'px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('24', px, H * 0.33 + 20 * u);

  // the arm, pivoting at the top of the post
  const pivotY = H * 0.145;
  const drop = smooth(ARM_DROP[0], ARM_DROP[1], p) * (Math.PI / 4);
  const ang = Math.PI - drop;
  const len = W * ARM_LEN;
  const dirX = Math.cos(ang);
  const dirY = Math.sin(ang);
  const perpX = -dirY;
  const perpY = dirX;
  const w0 = 8.5 * u;
  const w1 = 5 * u;
  const tipX = px + dirX * len;
  const tipY = pivotY + dirY * len;

  ctx.beginPath();
  ctx.moveTo(px + perpX * w0, pivotY + perpY * w0);
  ctx.lineTo(tipX + perpX * w1, tipY + perpY * w1);
  ctx.lineTo(tipX - perpX * w1, tipY - perpY * w1);
  ctx.lineTo(px - perpX * w0, pivotY - perpY * w0);
  ctx.closePath();
  ctx.fillStyle = '#9e2f28';
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,14,12,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // white tip on the outer third
  const sx = px + dirX * len * 0.6;
  const sy = pivotY + dirY * len * 0.6;
  const wm = lerp(w0, w1, 0.6);
  ctx.beginPath();
  ctx.moveTo(sx + perpX * wm, sy + perpY * wm);
  ctx.lineTo(tipX + perpX * w1, tipY + perpY * w1);
  ctx.lineTo(tipX - perpX * w1, tipY - perpY * w1);
  ctx.lineTo(sx - perpX * wm, sy - perpY * wm);
  ctx.closePath();
  ctx.fillStyle = '#efe6d2';
  ctx.fill();
  ctx.stroke();

  // pivot boss
  ctx.beginPath();
  ctx.arc(px, pivotY, 10 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#d9ab5a';
  ctx.fill();
  ctx.strokeStyle = '#8a6a2a';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, pivotY, 2.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#6a5122';
  ctx.fill();

  // spectacles with the two lenses; the lit one carries a glow
  ctx.beginPath();
  ctx.roundRect(px - 12 * u, pivotY - 30 * u, 24 * u, 60 * u, 8 * u);
  ctx.fillStyle = '#14121c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(234,178,119,0.35)';
  ctx.stroke();

  const mix = smooth(LAMP_SWAP[0], LAMP_SWAP[1], p);
  const ry = pivotY - 15 * u;
  const gy = pivotY + 15 * u;
  ctx.beginPath();
  ctx.arc(px, ry, 7 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#6e2420';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px, ry, 7 * u, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,84,66,' + (0.9 * (1 - mix)).toFixed(3) + ')';
  ctx.fill();
  glowLens(px, ry, 7 * u, '255,84,66', 0.5 * (1 - mix));
  ctx.beginPath();
  ctx.arc(px, gy, 7 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#1d3d28';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px, gy, 7 * u, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(80,220,130,' + (0.9 * mix).toFixed(3) + ')';
  ctx.fill();
  glowLens(px, gy, 7 * u, '80,220,130', 0.5 * mix);
}

function drawTrain(p, u) {
  const tt = smooth(TRAIN_WINDOW[0], TRAIN_WINDOW[1], p);
  if (tt <= 0.003) return;
  const railY = H * 0.648;
  const headX = lerp(-W * 0.38, W * 0.7, tt);
  const bodyTop = H * 0.475;
  const bodyBot = H * 0.618;
  const carW = W * 0.245;
  const gap = 12 * u;
  const locoW = W * 0.3;

  // carriages, rearmost first
  for (let i = 2; i >= 0; i--) {
    const front = headX - locoW - gap - i * (carW + gap);
    const x0 = front - carW;
    if (front < -40 || x0 > W + 40) continue;
    ctx.beginPath();
    ctx.roundRect(x0, bodyTop, carW, bodyBot - bodyTop, 6 * u);
    ctx.fillStyle = i % 2 === 0 ? '#1e3029' : '#1a2a23';
    ctx.fill();
    ctx.fillStyle = '#121d18';
    ctx.fillRect(x0 + 4 * u, bodyTop, carW - 8 * u, 7 * u);
    // lit windows
    const ww = 26 * u;
    const span = (carW - 36 * u - ww) / 3;
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.roundRect(x0 + 18 * u + j * span, bodyTop + 20 * u, ww, 24 * u, 3 * u);
      ctx.fillStyle = 'rgba(255,216,150,0.85)';
      ctx.fill();
    }
    // wheels on the rail
    ctx.fillStyle = '#0d0b12';
    [0.2, 0.26, 0.74, 0.8].forEach((fxr) => {
      ctx.beginPath();
      ctx.arc(x0 + carW * fxr, railY - 9 * u, 9 * u, 0, Math.PI * 2);
      ctx.fill();
    });
    // motion streaks trailing left
    for (let k = 0; k < 3; k++) {
      const sl = (50 + ((i * 29 + k * 41) % 90)) * u * (0.4 + 0.6 * tt);
      const sx = x0 - 10 * u - ((i * 13 + k * 7) % 40) * u;
      const sy = bodyTop + 14 * u + k * 30 * u;
      ctx.fillStyle = 'rgba(240,230,210,' + (0.05 + 0.07 * tt).toFixed(3) + ')';
      ctx.fillRect(sx - sl, sy, sl, 2 * u);
    }
    if (i > 0) {
      ctx.fillStyle = '#0d0b12';
      ctx.fillRect(front + 1, bodyBot - 14 * u, gap - 2, 6 * u);
    }
  }

  // locomotive
  const lx0 = headX - locoW;
  const lampY = bodyTop + 36 * u;
  // headlight beam ahead of the nose
  ctx.beginPath();
  ctx.moveTo(headX - 2, lampY);
  ctx.lineTo(headX + W * 0.15, lampY - 20 * u);
  ctx.lineTo(headX + W * 0.15, lampY + 22 * u);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,216,150,0.13)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(lx0, bodyBot);
  ctx.lineTo(lx0, bodyTop + 8 * u);
  ctx.lineTo(lx0 + 10 * u, bodyTop);
  ctx.lineTo(headX - 46 * u, bodyTop);
  ctx.lineTo(headX - 6 * u, bodyTop + 18 * u);
  ctx.lineTo(headX, bodyTop + 34 * u);
  ctx.lineTo(headX, bodyBot);
  ctx.closePath();
  ctx.fillStyle = '#1e3229';
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,14,10,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // brass boiler bands
  ctx.fillStyle = 'rgba(200,160,78,0.75)';
  ctx.fillRect(headX - 150 * u, bodyTop + 4 * u, 4 * u, 30 * u);
  ctx.fillRect(headX - 90 * u, bodyTop + 4 * u, 4 * u, 30 * u);
  // cab window
  ctx.beginPath();
  ctx.roundRect(lx0 + 12 * u, bodyTop + 12 * u, 26 * u, 22 * u, 3 * u);
  ctx.fillStyle = 'rgba(255,216,150,0.9)';
  ctx.fill();
  // chimney and dome
  ctx.fillStyle = '#141d18';
  ctx.fillRect(headX - 60 * u, bodyTop - 16 * u, 10 * u, 18 * u);
  ctx.fillRect(headX - 64 * u, bodyTop - 20 * u, 18 * u, 5 * u);
  ctx.beginPath();
  ctx.arc(headX - 112 * u, bodyTop, 9 * u, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#1e3229';
  ctx.fill();

  // driving wheels and connecting rod
  const wheelY = railY - 15 * u;
  const rodY = wheelY + 4 * u;
  ctx.strokeStyle = 'rgba(200,160,78,0.6)';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(lx0 + locoW * 0.24, rodY);
  ctx.lineTo(lx0 + locoW * 0.76, rodY);
  ctx.stroke();
  ctx.fillStyle = '#0d0b12';
  [0.24, 0.5, 0.76].forEach((fxr) => {
    ctx.beginPath();
    ctx.arc(lx0 + locoW * fxr, wheelY, 15 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lx0 + locoW * fxr, wheelY, 4 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#c8a04e';
    ctx.fill();
    ctx.fillStyle = '#0d0b12';
  });

  // headlamp
  ctx.beginPath();
  ctx.arc(headX - 4 * u, lampY, 5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9c0';
  ctx.fill();
  glowLens(headX, lampY, 5 * u, '255,224,160', 0.55);

  // steam, drifting back over the train
  for (let k = 0; k < 3; k++) {
    const pr = (10 + k * 6) * u;
    const puffX = headX - 58 * u - (k * 34 + tt * 60) * u;
    const puffY = bodyTop - 26 * u - k * 26 * u;
    ctx.beginPath();
    ctx.arc(puffX, puffY, pr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(235,228,218,' + (0.22 - k * 0.055).toFixed(3) + ')';
    ctx.fill();
  }
}

function draw(p) {
  const u = Math.min(W / 1280, H / 720);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);

  // dusk sky
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.66);
  sky.addColorStop(0, '#141f36');
  sky.addColorStop(0.45, '#554260');
  sky.addColorStop(0.62, '#c78a5e');
  sky.addColorStop(1, '#eab277');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H * 0.66);
  const sun = ctx.createRadialGradient(W * 0.24, H * 0.615, 8, W * 0.24, H * 0.615, W * 0.34);
  sun.addColorStop(0, 'rgba(255,199,124,0.5)');
  sun.addColorStop(1, 'rgba(255,199,124,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H * 0.66);

  ridge(0.505, 0.05, 3.4, 1.2, 0.67, 'rgba(64,49,74,0.85)');
  ridge(0.565, 0.032, 5.2, 4.1, 0.67, '#272033');

  // rail bed
  ctx.fillStyle = '#262031';
  ctx.fillRect(0, H * 0.645, W, H * 0.058);
  ctx.fillStyle = '#16111f';
  for (let x = 8; x < W; x += 26 * u) ctx.fillRect(x, H * 0.652, 11 * u, H * 0.044);
  ctx.fillStyle = 'rgba(246,209,152,0.95)';
  ctx.fillRect(0, H * 0.6525, W, 2.4 * u);
  ctx.fillStyle = 'rgba(206,164,124,0.7)';
  ctx.fillRect(0, H * 0.6785, W, 2 * u);

  // foreground embankment
  const fg = ctx.createLinearGradient(0, H * 0.7, 0, H);
  fg.addColorStop(0, '#1a1426');
  fg.addColorStop(1, '#0e0a17');
  ctx.fillStyle = fg;
  ctx.fillRect(0, H * 0.7, W, H * 0.3);
  ctx.strokeStyle = 'rgba(234,178,119,0.3)';
  ctx.lineWidth = 1.4;
  for (let x = 14; x < W; x += 44 * u) {
    ctx.beginPath();
    ctx.moveTo(x, H * 0.704);
    ctx.quadraticCurveTo(x + 5 * u, H * 0.692, x + 10 * u, H * 0.7);
    ctx.stroke();
  }

  drawPoles(u);
  drawDistant(p, u);
  drawHome(p, u);
  drawTrain(p, u);
}

function updateDom(p) {
  const alphas = [
    1 - smooth(0.3, 0.4, p),
    smooth(0.36, 0.46, p) * (1 - smooth(0.62, 0.72, p)),
    smooth(0.68, 0.78, p),
  ];
  captions.forEach((el, i) => {
    el.style.opacity = alphas[i].toFixed(3);
    el.style.visibility = alphas[i] > 0.02 ? 'visible' : 'hidden';
  });
  const name = p < 0.3 ? 'DANGER' : p < 0.74 ? 'CLEARING' : 'LINE CLEAR';
  if (aspectEl.textContent !== name) aspectEl.textContent = name;
  const pct = String(Math.round(p * 100)).padStart(3, '0');
  if (readout.textContent !== pct) readout.textContent = pct;
  fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
}

function frame() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const p = max > 0 ? clamp01(window.scrollY / max) : 0;
  draw(p);
  updateDom(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
