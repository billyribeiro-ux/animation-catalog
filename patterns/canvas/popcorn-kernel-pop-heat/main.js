/**
 * Kernels on a hot plate, popping one by one.
 *
 * Every kernel is a pure function of the loop clock: heat ramps its jitter, at its pop time
 * it bursts into a pre-rendered flake sprite with an overshoot and a flash ring, tumbles
 * away from the pan centre with decaying hops, and settles into the pile. After a hold the
 * flakes clear and fresh kernels drop in, then the pan starts again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const KERNELS = 14;
const LOOP = 12; // seconds per batch
const POP_WINDOW = [0.6, 7.2]; // pop times inside the loop, seconds
const HEAT_RAMP = 2.5; // seconds of heat build before a pop
const POP_DUR = 0.45; // seconds of burst and overshoot
const RESET_AT = 10.4; // when flakes start clearing
const REFILL_AT = 11.3; // when fresh kernels drop in
const PAN_SQUASH = 0.58;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const poppedOut = document.querySelector('[data-popped]');
const oilOut = document.querySelector('[data-oil]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let u = 1;
let backdrop = null;
let pan = null;
let sheen = null;
let panX = 0;
let panY = 0;
let panRx = 0;
let panRy = 0;
const kernels = [];
let flakes = [];
let kernelSprites = [];

function mulberry(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRadial(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeFlake(rng) {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  const lobes = [{ x: 0, y: 0, r: 27 }];
  const n = 8 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.7;
    const d = 13 + rng() * 19;
    lobes.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.82, r: 15 + rng() * 12 });
  }
  for (const l of lobes) {
    const grad = g.createRadialGradient(l.x - l.r * 0.3, l.y - l.r * 0.35, l.r * 0.15, l.x, l.y, l.r);
    grad.addColorStop(0, '#fcf4e3');
    grad.addColorStop(0.75, '#f1e2c6');
    grad.addColorStop(1, '#dcc39c');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(176, 138, 88, 0.4)';
  g.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2;
    const d = 8 + rng() * 20;
    g.beginPath();
    g.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
    g.quadraticCurveTo(Math.cos(a) * d * 0.6 + 5, Math.sin(a) * d * 0.6, Math.cos(a) * (d + 7), Math.sin(a) * (d + 6) - 3);
    g.stroke();
  }
  g.fillStyle = 'rgba(150, 100, 48, 0.55)';
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc((rng() - 0.5) * 52, (rng() - 0.5) * 46, 1.6 + rng() * 1.6, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function makeKernel(rng) {
  const S = 48;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  g.rotate(rng() * Math.PI);
  const grad = g.createRadialGradient(-4, -4, 2, 0, 0, 16);
  grad.addColorStop(0, '#d99a48');
  grad.addColorStop(1, '#8a5522');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(-14, 2);
  g.quadraticCurveTo(-13, -9, -3, -9);
  g.quadraticCurveTo(8, -9, 14, -2);
  g.quadraticCurveTo(15, 4, 8, 8);
  g.quadraticCurveTo(-4, 11, -14, 2);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255, 230, 180, 0.55)';
  g.beginPath();
  g.ellipse(-5, -3, 4.5, 2.6, -0.5, 0, Math.PI * 2);
  g.fill();
  return c;
}

function makePan() {
  pan = document.createElement('canvas');
  pan.width = Math.ceil(panRx * 4.2);
  pan.height = Math.ceil(panRx * 3.0);
  const g = pan.getContext('2d');
  const cx = pan.width / 2;
  const cy = pan.height / 2;
  const rx = panRx * 1.36;
  const ry = rx * PAN_SQUASH;
  g.translate(cx, cy);
  // handle, attached at the rim so the ellipse overlaps its root
  g.save();
  g.translate(rx * 0.97, ry * -0.24);
  g.rotate(-0.26);
  g.fillStyle = '#232326';
  g.beginPath();
  g.roundRect(-8, -15, rx * 0.68, 30, 14);
  g.fill();
  g.fillStyle = '#3a3a3f';
  for (const hx of [rx * 0.14, rx * 0.42]) {
    g.beginPath();
    g.arc(hx, 0, 4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.fillStyle = '#26262b';
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#3d3d44';
  g.lineWidth = 5;
  g.stroke();
  const inner = g.createRadialGradient(-rx * 0.2, -ry * 0.3, ry * 0.1, 0, 0, rx * 0.92);
  inner.addColorStop(0, '#343439');
  inner.addColorStop(0.75, '#26262b');
  inner.addColorStop(1, '#1b1b1f');
  g.fillStyle = inner;
  g.beginPath();
  g.ellipse(0, 0, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(0, 0, rx * 0.9, ry * 0.9, 0, Math.PI, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(240, 220, 170, 0.07)';
  g.beginPath();
  g.ellipse(0, 0, rx * 0.66, ry * 0.66, 0, 0, Math.PI * 2);
  g.fill();
  sheen = makeRadial(240, [
    [0.42, 'rgba(255, 236, 190, 0)'],
    [0.6, 'rgba(255, 236, 190, 0.16)'],
    [0.75, 'rgba(255, 236, 190, 0)'],
  ]);
}

function makeBackdrop() {
  backdrop = document.createElement('canvas');
  backdrop.width = Math.round(W * DPR);
  backdrop.height = Math.round(H * DPR);
  const g = backdrop.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1b1214');
  grad.addColorStop(0.55, '#211513');
  grad.addColorStop(1, '#120c0c');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const warm = g.createRadialGradient(W * 0.5, H * 0.62, 0, W * 0.5, H * 0.62, Math.max(W, H) * 0.5);
  warm.addColorStop(0, 'rgba(255, 176, 90, 0.1)');
  warm.addColorStop(1, 'rgba(255, 176, 90, 0)');
  g.fillStyle = warm;
  g.fillRect(0, 0, W, H);
  const vig = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, Math.max(W, H) * 0.8);
  vig.addColorStop(0, 'rgba(10, 6, 6, 0)');
  vig.addColorStop(1, 'rgba(10, 6, 6, 0.5)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  u = Math.max(0.6, Math.min(1.15, Math.min(W, H) / 720));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  panX = W * 0.54;
  panY = H * 0.66;
  panRx = Math.min(W, H) * 0.42;
  panRy = panRx * PAN_SQUASH;
  makeBackdrop();
  makePan();
  seedKernels();
}

function seedKernels() {
  const rng = mulberry(7);
  kernelSprites = [];
  for (let k = 0; k < 3; k++) kernelSprites.push(makeKernel(rng));
  flakes = [];
  kernels.length = 0;
  const pops = [];
  for (let k = 0; k < KERNELS; k++) {
    pops.push(POP_WINDOW[0] + ((k + rng() * 0.8) / KERNELS) * (POP_WINDOW[1] - POP_WINDOW[0]));
  }
  pops.sort((a, b) => a - b);
  for (let k = 0; k < KERNELS; k++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 0.8;
    const kx = panX + Math.cos(a) * r * panRx * 1.02;
    const ky = panY + Math.sin(a) * r * panRy * 1.02;
    kernels.push({
      x: kx,
      y: ky,
      pop: pops[k],
      seed: rng() * 100,
      rot: (rng() - 0.5) * 2.4,
      flake: makeFlake(rng),
      dir: Math.atan2(ky - panY, kx - panX) + (rng() - 0.5) * 1.1,
      dist: 55 + rng() * 110,
    });
  }
}

const noise1 = (t, seed) => Math.sin(t * 13.7 + seed) * 0.6 + Math.sin(t * 23.1 + seed * 2.3) * 0.4;
const backOut = (x) => {
  const c = 1.7;
  const p = x - 1;
  return 1 + (c + 1) * p * p * p + c * p * p;
};
const bounceOut = (x) => {
  const n = 7.5625;
  const d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x - 1.5 / d) * (x - 1.5 / d) + 0.75;
  if (x < 2.5 / d) return n * (x - 2.25 / d) * (x - 2.25 / d) + 0.9375;
  return n * (x - 2.625 / d) * (x - 2.625 / d) + 0.984375;
};

function drawKernel(k, loopT) {
  const heat = Math.max(0, Math.min(1, (loopT - (k.pop - HEAT_RAMP)) / HEAT_RAMP));
  const amp = heat * heat * 3.4 * u;
  const jx = noise1(loopT * 3, k.seed) * amp;
  const jy = noise1(loopT * 3 + 40, k.seed) * amp * 0.7;
  const hop = Math.abs(Math.sin(loopT * 10 + k.seed)) * heat * heat * 5 * u;
  const sprite = kernelSprites[Math.floor(k.seed) % kernelSprites.length];
  const sc = 1 + heat * 0.06;
  ctx.save();
  ctx.translate(k.x + jx, k.y - hop + jy);
  ctx.rotate(k.rot + Math.sin(loopT * 9 + k.seed) * 0.1 * heat);
  ctx.scale(sc, sc);
  ctx.drawImage(sprite, -24, -24, 48, 48);
  ctx.restore();
  ctx.fillStyle = 'rgba(10, 6, 6, 0.3)';
  ctx.beginPath();
  ctx.ellipse(k.x + jx, k.y + 6 * u, 13 * u * (1 - hop / (40 * u)), 5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlake(k, loopT) {
  const since = loopT - k.pop;
  let scale = 1;
  let alpha = 1;
  let rot = k.rot * 0.4 + Math.sin(k.seed) * 0.8;
  let hopY = 0;
  if (since < POP_DUR) {
    scale = backOut(since / POP_DUR) * 1.05;
  } else {
    const tumble = since - POP_DUR;
    const travel = Math.min(1, tumble / 1.1);
    const ease = 1 - Math.pow(1 - travel, 2.4);
    const tx = k.x + Math.cos(k.dir) * k.dist * u * ease;
    const ty = k.y + Math.sin(k.dir) * k.dist * u * ease * PAN_SQUASH;
    hopY = Math.abs(Math.sin(tumble * 6.5)) * 26 * u * Math.exp(-tumble * 2.1);
    rot += Math.sin(tumble * 5 + k.seed) * 0.5 * (1 - travel);
    drawFlakeAt(k, tx, ty, scale, rot, hopY, alpha, 1);
    return;
  }
  drawFlakeAt(k, k.x, k.y, scale, rot, hopY, alpha, since < POP_DUR ? 0.9 : 1);
}

function drawFlakeAt(k, x, y, scale, rot, hopY, alpha, fade) {
  const size = 118 * u * scale;
  ctx.save();
  ctx.globalAlpha = alpha * fade;
  ctx.fillStyle = 'rgba(10, 6, 6, 0.32)';
  ctx.beginPath();
  ctx.ellipse(x + 5 * u, y + 7 * u, size * 0.34 * (1 - hopY / (120 * u)), size * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y - hopY);
  ctx.rotate(rot);
  ctx.drawImage(k.flake, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function drawFlash(k, loopT) {
  const since = loopT - k.pop;
  if (since < 0 || since > 0.35) return;
  const p = since / 0.35;
  ctx.strokeStyle = `rgba(255, 217, 160, ${(1 - p) * 0.6})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(k.x, k.y, (8 + p * 46) * u, (5 + p * 27) * u, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSteam(t) {
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const prog = ((t * 0.16 + k * 0.41) % 1 + 1) % 1;
    const a = Math.sin(Math.PI * prog) * 0.12;
    const bx = panX + (k - 1) * panRx * 0.28;
    const by = panY - panRy * 0.5;
    const rise = prog * H * 0.26;
    const sway = Math.sin(prog * 5 + k * 2.2) * 26 * u * prog;
    ctx.strokeStyle = `rgba(255, 244, 226, ${a})`;
    ctx.lineWidth = 9 * u;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + sway * 0.35, by - rise * 0.55, bx + sway, by - rise);
    ctx.stroke();
    ctx.lineWidth = 3 * u;
    ctx.strokeStyle = `rgba(255, 244, 226, ${a * 0.9})`;
    ctx.stroke();
  }
}

function render(t) {
  const loopT = t % LOOP;
  ctx.drawImage(backdrop, 0, 0, W, H);
  ctx.drawImage(pan, panX - pan.width / 2, panY - pan.height / 2, pan.width, pan.height);
  ctx.save();
  ctx.translate(panX, panY + panRy * 0.45);
  ctx.rotate(Math.sin(t * 0.14) * 0.6);
  ctx.globalAlpha = 0.5;
  ctx.drawImage(sheen, -panRx * 0.75, -panRx * 0.75, panRx * 1.5, panRx * 1.5);
  ctx.restore();

  let popped = 0;
  const drawList = kernels.slice().sort((a, b) => a.y - b.y);
  for (const k of drawList) {
    if (loopT >= REFILL_AT) {
      const rp = Math.max(0, Math.min(1, (loopT - REFILL_AT) / (LOOP - REFILL_AT)));
      drawDropIn(k, bounceOut(rp));
      continue;
    }
    if (loopT < k.pop) {
      drawKernel(k, loopT);
    } else {
      popped++;
      if (loopT < RESET_AT) {
        drawFlash(k, loopT);
        drawFlake(k, loopT);
      } else {
        const fade = Math.max(0, 1 - (loopT - RESET_AT) / (REFILL_AT - RESET_AT));
        if (fade > 0) {
          const since = loopT - k.pop;
          const travel = Math.min(1, (since - POP_DUR) / 1.1);
          const ease = 1 - Math.pow(1 - travel, 2.4);
          const tx = k.x + Math.cos(k.dir) * k.dist * u * ease;
          const ty = k.y + Math.sin(k.dir) * k.dist * u * ease * PAN_SQUASH;
          drawFlakeAt(k, tx, ty, 1, k.rot * 0.4 + Math.sin(k.seed) * 0.8, 0, 1, fade);
        }
      }
    }
  }
  drawSteam(t);

  poppedOut.textContent = String(Math.min(KERNELS, popped)).padStart(2, '0') + ' / ' + KERNELS;
  oilOut.textContent = (168 + Math.round(Math.sin(t * 1.3) * 4 + 6)) + '°C';
}

function drawDropIn(k, e) {
  const startY = k.y - 240 * u;
  const y = startY + (k.y - startY) * e;
  ctx.save();
  ctx.translate(k.x, y);
  ctx.rotate(k.rot);
  ctx.drawImage(kernelSprites[Math.floor(k.seed) % kernelSprites.length], -24, -24, 48, 48);
  ctx.restore();
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
render(0.001);
requestAnimationFrame(frame);
