/**
 * Bokeh city lights. One soft hexagonal disc sprite is baked per palette colour — the six
 * aperture blades with a bright rim and a dimmer centre — and every light is that sprite
 * blitted additively at its own size, drift and twinkle. The twilight sky and the two
 * skyline layers are baked once per resize; only the flickering windows and the drifting
 * discs are redrawn.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DISCS = 46;          // bokeh discs in frame
const R_MIN = 10;          // px radius at 720p
const R_MAX = 62;
const RISE_MIN = 5;        // px/s upward drift
const RISE_MAX = 15;
const TWINKLE_MIN = 0.25;  // rad/s of the brightness wobble
const TWINKLE_MAX = 0.85;
const PALETTE = ['#ffd9a0', '#ffb45e', '#ff8a5c', '#ffe9c4', '#9ad7ff', '#ff6f91', '#c9b8ff'];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const rgb = PALETTE.map((hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]);

// Pointy-top hexagon: the six aperture blades.
function hexPath(g, r, rot) {
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = rot + (k * TAU) / 6;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (k === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

// One sprite per colour: soft disc, brighter rim, hexagonal blade edge.
const sprites = rgb.map(([r, g, b]) => {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const x = c.getContext('2d');
  x.save();
  x.translate(80, 80);
  hexPath(x, 74, 0.35);
  x.clip();
  const rg = x.createRadialGradient(0, 0, 0, 0, 0, 80);
  rg.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.62)`);
  rg.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.5)`);
  rg.addColorStop(0.72, `rgba(${r}, ${g}, ${b}, 0.95)`);
  rg.addColorStop(0.92, `rgba(${r}, ${g}, ${b}, 0.8)`);
  rg.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  x.fillStyle = rg;
  x.fillRect(-80, -80, 160, 160);
  x.restore();
  return c;
});

const discs = [];
for (let i = 0; i < DISCS; i++) {
  const r = (R_MIN + rand() * (R_MAX - R_MIN)) * 1.18;
  discs.push({
    r,
    x: rand(),
    y: rand() * 1.3 - 0.1, // fraction of height
    rise: RISE_MIN + rand() * (RISE_MAX - RISE_MIN),
    sway: 8 + rand() * 26,
    swayW: 0.12 + rand() * 0.3,
    p1: rand() * TAU,
    p2: rand() * TAU,
    tw: TWINKLE_MIN + rand() * (TWINKLE_MAX - TWINKLE_MIN),
    alpha: 0.3 + rand() * 0.5,
    tint: rand() < 0.68 ? Math.floor(rand() * 4) : 4 + Math.floor(rand() * 3),
  });
}
discs.sort((a, b) => a.r - b.r); // small, far discs first

let W = 1;
let H = 1;
let unit = 1;
const windows = [];
const bg = document.createElement('canvas');
const bctx = bg.getContext('2d');

function bakeCity() {
  const floorY = H * 0.86;
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = bctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#131b38');
  sky.addColorStop(0.42, '#39325a');
  sky.addColorStop(0.64, '#7e4a55');
  sky.addColorStop(0.74, '#c97a52');
  sky.addColorStop(0.8, '#3a2438');
  sky.addColorStop(1, '#191228');
  bctx.fillStyle = sky;
  bctx.fillRect(0, 0, W, H);

  // Far skyline, hazier and bluer.
  bctx.fillStyle = 'rgba(52, 55, 96, 0.85)';
  let x = -20;
  while (x < W + 40) {
    const w = (34 + rand() * 74) * unit;
    const h = (0.1 + rand() * 0.22) * H;
    bctx.fillRect(x, floorY - 0.08 * H - h, w, h + 0.1 * H);
    if (rand() < 0.3) bctx.fillRect(x + w * 0.45, floorY - 0.08 * H - h - 16 * unit, 2 * unit, 16 * unit);
    x += w + rand() * 16 * unit;
  }

  // Near skyline, darker, carrying the windows that flicker in the frame loop.
  windows.length = 0;
  bctx.fillStyle = '#131629';
  x = -30;
  while (x < W + 40) {
    const w = (46 + rand() * 88) * unit;
    const h = (0.06 + rand() * 0.16) * H;
    const top = floorY - h;
    bctx.fillRect(x, top, w, h + 0.16 * H);
    for (let wx = x + 7 * unit; wx < x + w - 8 * unit; wx += 13 * unit) {
      for (let wy = top + 8 * unit; wy < floorY - 9 * unit; wy += 17 * unit) {
        if (rand() < 0.5) {
          windows.push({
            x: wx,
            y: wy,
            w: 5.5 * unit,
            h: 7.5 * unit,
            ph: rand() * TAU,
            rate: 0.2 + rand() * 0.5,
          });
        }
      }
    }
    x += w + rand() * 22 * unit;
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.4, Math.min(W / 1280, H / 720)));
  seed = 7;
  bg.width = canvas.width;
  bg.height = canvas.height;
  bakeCity();
}

function paint(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(bg, 0, 0, W, H);
  ctx.fillStyle = '#ffbf6e';
  for (const win of windows) {
    ctx.globalAlpha = 0.42 + 0.36 * Math.sin(t * win.rate + win.ph);
    ctx.fillRect(win.x, win.y, win.w, win.h);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const d of discs) {
    const x = d.x * W + d.sway * Math.sin(t * d.swayW + d.p1);
    const y = d.y * H;
    const a = d.alpha * (0.74 + 0.26 * Math.sin(t * d.tw + d.p2));
    ctx.globalAlpha = a;
    ctx.drawImage(sprites[d.tint], x - d.r, y - d.r, d.r * 2, d.r * 2);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

let last = 0;
function frame(now) {
  const t = last ? last + Math.min(0.25, now / 1000 - last) : 0;
  const dt = last ? t - last : 0.016;
  last = t;
  for (const d of discs) {
    d.y -= (d.rise / H) * dt;
    if (d.y < -(d.r * 2.4) / H) {
      d.y = 1 + (d.r * 2.4) / H;
      d.x = rand();
    }
  }
  paint(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
paint(0);
requestAnimationFrame(frame);
