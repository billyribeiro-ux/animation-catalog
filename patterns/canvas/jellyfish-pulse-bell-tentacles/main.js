/**
 * Midnight zone jelly.
 *
 * The bell pulses on an asymmetric beat — a fast contraction that kicks the jelly upward,
 * then a long relaxed fall — while tentacle chains and oral-arm ribbons anchored to the rim
 * follow with per-segment lag (ease toward the parent, then constrain to rest length), so
 * the trailing motion is physical rather than painted. Two dim background jellies and a
 * field of drifting marine snow sit in the same abyss. Glows are pre-rendered sprites
 * blitted with drawImage; no gradients are created inside the frame loop except the one
 * translucent bell fill.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_T = 2.8;        // seconds per pulse beat
const CONTRACT = 0.5;       // seconds of contraction inside the beat
const THRUST = 46;          // px/s upward kick at full contraction
const SINK = 12;            // px/s downward drift while relaxing
const TENT = 9;             // tentacles on the main jelly
const SEGS = 12;            // segments per tentacle
const SEG_LEN = 15;         // px per tentacle segment
const ARMS = 4;             // oral-arm ribbons
const ARM_LEN = 17;         // px per arm segment
const SNOW = 210;           // marine snow particles
const BELL_W = 190;         // relaxed bell width, px at unit scale
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let unit = 1;
let bg = null;
let glowCyan = null;
let glowViolet = null;
let simT = 0;
let last = performance.now();
const snow = new Float32Array(SNOW * 4); // x, y, speed, phase

function makeJelly(scale, alpha, tentCount, segLen, ax, ay) {
  const chains = new Float32Array(tentCount * (SEGS + 1) * 2);
  for (let i = 0; i < tentCount; i++) {
    for (let s = 0; s <= SEGS; s++) {
      chains[(i * (SEGS + 1) + s) * 2] = ax;
      chains[(i * (SEGS + 1) + s) * 2 + 1] = ay + s * segLen * scale;
    }
  }
  return {
    x: ax,
    y: ay,
    vx: 0,
    vy: 0,
    scale,
    alpha,
    phase: Math.random() * PULSE_T,
    ax,
    ay,
    tentCount,
    segLen: segLen * scale,
    chains,
    drift: Math.random() * Math.PI * 2,
  };
}

let main = null;
const bgs = [];

function pulseAmount(t, phase) {
  const ph = ((t + phase) % PULSE_T) / PULSE_T;
  const ka = CONTRACT / PULSE_T;
  if (ph < ka) {
    const u = ph / ka;
    return u * u * (3 - 2 * u);
  }
  const u = (ph - ka) / (1 - ka);
  return 1 - u * u * (3 - 2 * u);
}

function makeGlow(color) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

function renderBackdrop(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * DPR);
  c.height = Math.round(h * DPR);
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sea = g.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#071019');
  sea.addColorStop(0.5, '#0a1830');
  sea.addColorStop(1, '#060b16');
  g.fillStyle = sea;
  g.fillRect(0, 0, w, h);
  const halo = g.createRadialGradient(w * 0.6, h * 0.2, 0, w * 0.6, h * 0.2, h * 0.7);
  halo.addColorStop(0, 'rgba(40, 70, 110, 0.3)');
  halo.addColorStop(1, 'rgba(40, 70, 110, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);
  // faint light shafts from above
  for (const [x, tilt, w0] of [[0.3, 0.16, 60], [0.5, 0.1, 90], [0.68, 0.2, 50]]) {
    g.fillStyle = 'rgba(150, 190, 230, 0.045)';
    g.beginPath();
    g.moveTo(w * x, -40);
    g.lineTo(w * x + w0, -40);
    g.lineTo(w * x + w0 + tilt * h, h);
    g.lineTo(w * x + tilt * h - w0 * 0.3, h);
    g.closePath();
    g.fill();
  }
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  bg = renderBackdrop(W, H);
  glowCyan = makeGlow('rgba(159, 220, 255, 0.85)');
  glowViolet = makeGlow('rgba(203, 170, 255, 0.8)');
  const ax = W * 0.6;
  const ay = H * 0.38;
  main = makeJelly(1, 1, TENT, SEG_LEN, ax, ay);
  bgs.length = 0;
  bgs.push(makeJelly(0.42, 0.4, 6, 10, W * 0.18, H * 0.3));
  bgs.push(makeJelly(0.3, 0.3, 5, 9, W * 0.84, H * 0.24));
  const rand = Math.random;
  for (let i = 0; i < SNOW; i++) {
    snow[i * 4] = rand() * W;
    snow[i * 4 + 1] = rand() * H;
    snow[i * 4 + 2] = 6 + rand() * 10;
    snow[i * 4 + 3] = rand() * Math.PI * 2;
  }
}

function updateJelly(j, h, t) {
  const a = pulseAmount(t, j.phase);
  const bw = BELL_W * j.scale * unit;
  const bh = bw * 0.72 * (1 + 0.14 * a);
  const contracting = ((t + j.phase) % PULSE_T) < CONTRACT + 0.1;
  if (contracting) j.vy -= THRUST * j.scale * a * h;
  else j.vy += SINK * j.scale * h;
  j.vy = Math.max(-30, Math.min(30, j.vy));
  const driftX = Math.sin(t * 0.16 + j.drift) * 14;
  j.vx += ((j.ax + driftX * unit - j.x) * 0.4 - j.vx) * Math.min(1, 1.2 * h);
  j.x += j.vx * h;
  j.y += j.vy * h;
  const top = H * 0.16;
  const bottom = H * 0.78;
  if (j.y < top) j.y += (top - j.y) * 2 * h;
  if (j.y > bottom) j.y -= (j.y - bottom) * 2 * h;
  // tentacle chains: ease toward the parent, then constrain to rest length
  for (let i = 0; i < j.tentCount; i++) {
    const base = i * (SEGS + 1);
    const ang = (i / (j.tentCount - 1) - 0.5) * 1.9;
    const rimX = j.x + Math.sin(ang) * bw * 0.92;
    const rimY = j.y - bh * 0.1;
    j.chains[base * 2] = rimX;
    j.chains[base * 2 + 1] = rimY;
    for (let s = 1; s <= SEGS; s++) {
      const idx = (base + s) * 2;
      const px2 = j.chains[(base + s - 1) * 2];
      const py2 = j.chains[(base + s - 1) * 2 + 1];
      const sway = Math.sin(t * 0.9 + s * 0.35 + i * 0.7) * 2.4 * (s / SEGS) * unit;
      const k = Math.max(2.5, 9 - s * 0.45) * h;
      j.chains[idx] += (px2 + sway - j.chains[idx]) * Math.min(1, k);
      j.chains[idx + 1] += (py2 + j.segLen - j.chains[idx + 1]) * Math.min(1, k);
      let dx = j.chains[idx] - px2;
      let dy = j.chains[idx + 1] - py2;
      const d = Math.hypot(dx, dy) || 1;
      j.chains[idx] = px2 + (dx / d) * j.segLen;
      j.chains[idx + 1] = py2 + (dy / d) * j.segLen;
    }
  }
}

function drawTentacles(j, color, lw) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = lw * j.scale;
  for (let i = 0; i < j.tentCount; i++) {
    const base = i * (SEGS + 1);
    ctx.beginPath();
    ctx.moveTo(j.chains[base * 2], j.chains[base * 2 + 1]);
    for (let s = 2; s <= SEGS; s++) {
      const x0 = j.chains[(base + s - 1) * 2];
      const y0 = j.chains[(base + s - 1) * 2 + 1];
      const x1 = j.chains[(base + s) * 2];
      const y1 = j.chains[(base + s) * 2 + 1];
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    ctx.stroke();
  }
}

function drawJelly(j, t, now) {
  const a = pulseAmount(t, j.phase);
  const bw = BELL_W * j.scale * unit * (1 - 0.16 * a);
  const bh = BELL_W * j.scale * unit * 0.72 * (1 + 0.14 * a);
  ctx.globalAlpha = j.alpha;
  ctx.drawImage(glowCyan, j.x - bw * 1.3, j.y - bh * 1.5, bw * 2.6, bw * 2.6);
  const fill = ctx.createLinearGradient(0, j.y - bh * 1.2, 0, j.y + 10);
  fill.addColorStop(0, 'rgba(150, 218, 255, 0.22)');
  fill.addColorStop(1, 'rgba(150, 190, 255, 0.03)');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(j.x - bw, j.y);
  ctx.bezierCurveTo(j.x - bw, j.y - bh * 1.25, j.x + bw, j.y - bh * 1.25, j.x + bw, j.y);
  const lobes = 6;
  for (let k = lobes; k >= 0; k--) {
    const u = k / lobes;
    const x = j.x - bw + u * bw * 2;
    const y = j.y + Math.sin(u * Math.PI * lobes) * 4 * (1 - a);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 240, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(j.x - bw, j.y);
  ctx.bezierCurveTo(j.x - bw, j.y - bh * 1.25, j.x + bw, j.y - bh * 1.25, j.x + bw, j.y);
  ctx.stroke();
  // gonad ring
  ctx.strokeStyle = 'rgba(214, 178, 255, 0.5)';
  ctx.lineWidth = 1.2;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.ellipse(j.x + sx * bw * 0.3, j.y - bh * 0.4 + sy * bh * 0.12, bw * 0.15, bh * 0.11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function render(t, now) {
  ctx.drawImage(bg, 0, 0, W, H);
  // marine snow
  for (let i = 0; i < SNOW; i++) {
    const x = snow[i * 4];
    const y = snow[i * 4 + 1];
    if (i < 40) {
      ctx.globalAlpha = 0.4 + 0.2 * Math.sin(now * 2 + i);
      ctx.drawImage(glowCyan, x - 4, y - 4, 8, 8);
    } else {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = 'rgba(196, 220, 235, 0.8)';
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  }
  ctx.globalAlpha = 1;
  for (const j of bgs) {
    drawTentacles(j, 'rgba(150, 205, 235, 0.3)', 1);
    drawJelly(j, t, now);
  }
  drawTentacles(main, 'rgba(160, 225, 250, 0.42)', 1.1);
  // oral arms, wider and softer
  ctx.strokeStyle = 'rgba(190, 230, 255, 0.16)';
  ctx.lineWidth = 5 * unit;
  drawArms(main, t);
  ctx.strokeStyle = 'rgba(214, 240, 255, 0.2)';
  ctx.lineWidth = 2 * unit;
  drawArms(main, t);
  drawJelly(main, t, now);
  // bioluminescent blips on tentacle tips
  for (let i = 0; i < main.tentCount; i++) {
    const base = i * (SEGS + 1);
    const idx = (base + SEGS) * 2;
    const blip = Math.sin(now * 1.4 + i * 2.3);
    if (blip > 0.86) {
      ctx.globalAlpha = (blip - 0.86) / 0.14 * main.alpha;
      ctx.drawImage(glowViolet, main.chains[idx] - 7, main.chains[idx + 1] - 7, 14, 14);
      ctx.globalAlpha = 1;
    }
  }
}

function drawArms(j, t) {
  const bw = BELL_W * j.scale * unit * (1 - 0.16 * pulseAmount(t, j.phase));
  for (let i = 0; i < ARMS; i++) {
    const ax = j.x + (i / (ARMS - 1) - 0.5) * bw * 0.5;
    ctx.beginPath();
    ctx.moveTo(ax, j.y);
    for (let s = 1; s <= SEGS; s++) {
      const sway = Math.sin(t * 0.8 + s * 0.5 + i * 1.3) * 3.5 * (s / SEGS) * unit;
      const y = j.y + s * j.segLen * 0.9;
      const x = ax + sway + Math.sin(t * 0.5 + i) * 6 * (s / SEGS) * unit;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function stepSnow(h, t) {
  for (let i = 0; i < SNOW; i++) {
    snow[i * 4 + 1] += snow[i * 4 + 2] * h;
    snow[i * 4] += Math.sin(t * 0.6 + snow[i * 4 + 3]) * 5 * h;
    if (snow[i * 4 + 1] > H + 8) {
      snow[i * 4 + 1] = -8;
      snow[i * 4] = Math.random() * W;
    }
  }
}

function frame(now) {
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  let acc = dt;
  while (acc > 1e-4) {
    const h = Math.min(1 / 30, acc);
    simT += h;
    stepSnow(h, simT);
    updateJelly(main, h, simT);
    for (const j of bgs) updateJelly(j, h * 0.8, simT * 0.85);
    acc -= h;
  }
  render(simT, now / 1000);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
