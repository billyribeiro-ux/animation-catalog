/**
 * Confetti rain. Five hundred pieces fall without end: flakes flip edge over edge, ribbons
 * twist along their length and dots roll, each on its own clock, while a slow gust leans the
 * whole shower one way and then the other. Pieces that leave the bottom re-enter from the top.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 520; // pieces in the air
const COLORS = ['#ffd23f', '#ff4d8d', '#4fe3c1', '#ffffff', '#ff8a3d', '#7cf0ff'];
const SHADES = 4; // steps a piece darkens as it turns edge-on
const FALL = [110, 250]; // px/s a small piece and a large one fall
const SWAY = [16, 44]; // px of each piece's sideways swing, smallest to largest
const GUST = 70; // px/s strength of the slow wind that leans the shower
const SPIN = [-7, 7]; // rad/s range of each piece's spin
const FLIP = [3, 9]; // rad/s range of each piece's flip
const HUSH = 0.18; // alpha pieces fade to while they pass behind the copy
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const copy = document.querySelector('.copy');
const readout = document.querySelector('[data-wind]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let seed = 17;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Four shades per colour, from edge-on to face-on, mixed once.
const darken = (hex, amount) => {
  const value = parseInt(hex.slice(1), 16);
  return `rgb(${(((value >> 16) & 255) * amount) | 0}, ${(((value >> 8) & 255) * amount) | 0}, ${((value & 255) * amount) | 0})`;
};
const PALETTE = COLORS.map((hex) => Array.from({ length: SHADES }, (_, step) => darken(hex, 0.55 + (0.45 * step) / (SHADES - 1))));

// Every piece lives in flat arrays: position, fall speed, swing, spin and flip, then size and
// look. kind is 0 for a flake, 1 for a ribbon and 2 for a dot.
const x = new Float32Array(COUNT);
const y = new Float32Array(COUNT);
const vy = new Float32Array(COUNT);
const amp = new Float32Array(COUNT);
const ph = new Float32Array(COUNT);
const rot = new Float32Array(COUNT);
const spin = new Float32Array(COUNT);
const flip = new Float32Array(COUNT);
const pace = new Float32Array(COUNT);
const lift = new Float32Array(COUNT);
const a = new Float32Array(COUNT);
const b = new Float32Array(COUNT);
const tone = new Uint8Array(COUNT);
const kind = new Uint8Array(COUNT);

let width = 0;
let height = 0;
let unit = 1;
const copyBox = { left: 0, top: 0, right: 0, bottom: 0 };

function spawn(i, anywhere) {
  const scale = 0.6 + random() * 0.8;
  vy[i] = (FALL[0] + (FALL[1] - FALL[0]) * ((scale - 0.6) / 0.8)) * unit;
  lift[i] = 0.6 + random() * 0.8;
  amp[i] = (SWAY[0] + random() * (SWAY[1] - SWAY[0])) * unit;
  ph[i] = random() * TAU;
  rot[i] = random() * TAU;
  spin[i] = SPIN[0] + random() * (SPIN[1] - SPIN[0]);
  flip[i] = random() * TAU;
  pace[i] = FLIP[0] + random() * (FLIP[1] - FLIP[0]);
  const roll = random();
  if (roll < 0.52) {
    kind[i] = 0;
    a[i] = (9 + random() * 7) * scale * unit;
    b[i] = a[i] * (0.55 + random() * 0.3);
  } else if (roll < 0.8) {
    kind[i] = 1;
    a[i] = (16 + random() * 14) * scale * unit;
    b[i] = (2.2 + random() * 1.2) * unit;
  } else {
    kind[i] = 2;
    a[i] = (3 + random() * 2.4) * scale * unit;
  }
  tone[i] = (random() * COLORS.length) | 0;
  x[i] = -80 + random() * (width + 160);
  y[i] = anywhere ? -80 + random() * (height + 120) : -60 - random() * 160;
}

let placed = false;
let shown = '';

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(height / 720, width / 1280));
  const box = copy.getBoundingClientRect();
  const bounds = hero.getBoundingClientRect();
  copyBox.left = box.left - bounds.left - 18;
  copyBox.top = box.top - bounds.top - 18;
  copyBox.right = box.right - bounds.left + 18;
  copyBox.bottom = box.bottom - bounds.top + 18;
  if (!placed) {
    for (let i = 0; i < COUNT; i++) spawn(i, true); // the shower is already in full swing on frame one
    placed = true;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  ctx.clearRect(0, 0, width, height);

  const gust = GUST * unit * (Math.sin(time * 0.35) * 0.7 + Math.sin(time * 0.9 + 2) * 0.3);
  const reach = width + 160;
  for (let i = 0; i < COUNT; i++) {
    y[i] += vy[i] * dt;
    x[i] += (gust * lift[i] + Math.cos(time * 1.6 + ph[i]) * amp[i]) * dt;
    rot[i] += spin[i] * dt;
    flip[i] += pace[i] * dt;
    if (y[i] > height + 70) {
      y[i] -= height + 230;
      x[i] = -80 + random() * reach;
    }
    if (x[i] < -80) x[i] += reach;
    else if (x[i] > width + 80) x[i] -= reach;

    // Pieces behind the copy step back so the type stays readable.
    const dx = Math.max(copyBox.left - x[i], 0, x[i] - copyBox.right);
    const dy = Math.max(copyBox.top - y[i], 0, y[i] - copyBox.bottom);
    ctx.globalAlpha = HUSH + (1 - HUSH) * Math.min(1, Math.hypot(dx, dy) / (70 * unit));

    const f = Math.cos(flip[i]);
    const c = Math.cos(rot[i]);
    const s = Math.sin(rot[i]);
    if (kind[i] === 0) {
      // A flake: a rectangle squashed along its flip axis, so it reads as turning in 3D.
      const hw = a[i] * 0.5 * f;
      const hh = b[i] * 0.5;
      ctx.fillStyle = PALETTE[tone[i]][Math.min(SHADES - 1, (Math.abs(f) * SHADES) | 0)];
      ctx.beginPath();
      ctx.moveTo(x[i] - hw * c + hh * s, y[i] - hw * s - hh * c);
      ctx.lineTo(x[i] + hw * c + hh * s, y[i] + hw * s - hh * c);
      ctx.lineTo(x[i] + hw * c - hh * s, y[i] + hw * s + hh * c);
      ctx.lineTo(x[i] - hw * c - hh * s, y[i] - hw * s + hh * c);
      ctx.fill();
    } else if (kind[i] === 1) {
      // A ribbon: four short quads along its length, each twisted and shaded on its own.
      const half = a[i] * 0.5;
      const sx = x[i] - c * half;
      const sy = y[i] - s * half;
      for (let k = 0; k < 4; k++) {
        const t0 = flip[i] + k * 1.6;
        const t1 = t0 + 1.6;
        const o0 = Math.sin(t0) * 2.2 * unit;
        const o1 = Math.sin(t1) * 2.2 * unit;
        const w0 = b[i] * (0.3 + 0.7 * Math.abs(Math.cos(t0)));
        const w1 = b[i] * (0.3 + 0.7 * Math.abs(Math.cos(t1)));
        const u0 = a[i] * (k / 4);
        const u1 = a[i] * ((k + 1) / 4);
        const ax = sx + c * u0 - s * o0;
        const ay = sy + s * u0 + c * o0;
        const bx = sx + c * u1 - s * o1;
        const by = sy + s * u1 + c * o1;
        ctx.fillStyle = PALETTE[tone[i]][Math.min(SHADES - 1, (Math.abs(Math.cos(t0)) * SHADES) | 0)];
        ctx.beginPath();
        ctx.moveTo(ax - s * w0, ay + c * w0);
        ctx.lineTo(bx - s * w1, by + c * w1);
        ctx.lineTo(bx + s * w1, by - c * w1);
        ctx.lineTo(ax + s * w0, ay - c * w0);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = PALETTE[tone[i]][Math.min(SHADES - 1, (Math.abs(f) * SHADES) | 0)];
      ctx.beginPath();
      ctx.ellipse(x[i], y[i], a[i], a[i] * (0.35 + 0.65 * Math.abs(f)), rot[i], 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  const text = `${gust >= 0 ? '+' : '−'}${String(Math.abs(Math.round(gust))).padStart(2, '0')} px/s`;
  if (text !== shown) {
    shown = text;
    readout.textContent = text;
  }
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
