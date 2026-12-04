/**
 * Constellation network. Stars drift on slow linear courses and every pair inside a fixed
 * radius is joined by a line whose opacity falls off with distance, so the mesh appears,
 * breathes and dissolves as the field drifts. Each frame is a pure function of the wall
 * clock — positions are wrapped offsets from t — so the page can be captured at any moment.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STARS = 150; // stars in the field
const LINK_DIST = 155; // px — maximum distance for two stars to link
const LINK_ALPHA = 0.4; // opacity of the shortest possible link
const DRIFT = 13; // px/s — maximum star speed
const FLARE_STARS = 9; // brightest stars, which get diffraction spikes
const READOUT_EVERY = 0.25; // seconds between readout refreshes
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const LINK2 = LINK_DIST * LINK_DIST;

function hash(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 374761393);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

// Star sprite: one soft radial glow, blitted at whatever size a star needs.
const sprite = document.createElement('canvas');
sprite.width = sprite.height = 64;
{
  const g = sprite.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(235, 242, 255, 0.9)');
  grad.addColorStop(0.28, 'rgba(196, 214, 255, 0.32)');
  grad.addColorStop(1, 'rgba(180, 200, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
}

const stars = [];
const twinkle = new Float32Array(STARS);
for (let i = 0; i < STARS; i++) {
  const warm = hash(i * 7 + 3) < 0.26;
  stars.push({
    x: hash(i * 4 + 1),
    y: hash(i * 4 + 2),
    vx: (hash(i * 6 + 11) - 0.5) * 2 * DRIFT,
    vy: (hash(i * 6 + 17) - 0.5) * 2 * DRIFT,
    r: i < FLARE_STARS ? 2.3 + hash(i * 5 + 5) * 0.9 : 0.7 + hash(i * 5 + 5) * 1.4,
    f: 0.5 + hash(i * 8 + 7) * 1.4,
    p: hash(i * 8 + 9) * TAU,
    core: warm ? '#ffe3bd' : '#e9f0ff',
    flare: i < FLARE_STARS,
  });
}

let width = 1;
let height = 1;
let backdrop = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Night backdrop: deep gradient, three faint nebulae and darkened corners.
  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const g = backdrop.getContext('2d');
  g.scale(DPR, DPR);
  const base = g.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, '#070b18');
  base.addColorStop(0.55, '#05070f');
  base.addColorStop(1, '#04060c');
  g.fillStyle = base;
  g.fillRect(0, 0, width, height);
  const nebs = [
    [0.72, 0.3, 0.5, 'rgba(38, 58, 110, 0.34)'],
    [0.2, 0.66, 0.42, 'rgba(52, 40, 92, 0.26)'],
    [0.48, 0.14, 0.3, 'rgba(30, 66, 84, 0.22)'],
  ];
  for (const [nx, ny, nr, col] of nebs) {
    const blob = g.createRadialGradient(nx * width, ny * height, 0, nx * width, ny * height, nr * Math.max(width, height));
    blob.addColorStop(0, col);
    blob.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = blob;
    g.fillRect(0, 0, width, height);
  }
  const vig = g.createRadialGradient(width / 2, height * 0.42, Math.min(width, height) * 0.35, width / 2, height * 0.5, Math.max(width, height) * 0.75);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(2, 3, 8, 0.55)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);
}

function frame(nowMs) {
  const t = nowMs / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backdrop, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Star positions: linear drift, wrapped. Twinkle kept in a scratch array for the link pass.
  for (let i = 0; i < STARS; i++) {
    const s = stars[i];
    twinkle[i] = 0.72 + 0.28 * Math.sin(t * s.f + s.p);
  }

  // Links: closest pairs first — the alpha falls with distance, and pairs near the radius
  // are barely there at all.
  let links = 0;
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#aec8ff';
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < STARS; i++) {
    const a = stars[i];
    const ax = (((a.x * width + a.vx * t) % width) + width) % width;
    const ay = (((a.y * height + a.vy * t) % height) + height) % height;
    for (let j = i + 1; j < STARS; j++) {
      const b = stars[j];
      const bx = (((b.x * width + b.vx * t) % width) + width) % width;
      const by = (((b.y * height + b.vy * t) % height) + height) % height;
      const dx = ax - bx;
      const dy = ay - by;
      const d2 = dx * dx + dy * dy;
      if (d2 >= LINK2) continue;
      links++;
      const fall = 1 - Math.sqrt(d2) / LINK_DIST;
      ctx.globalAlpha = fall * fall * LINK_ALPHA * (twinkle[i] + twinkle[j]) * 0.55;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }

  // Stars: a soft glow blit plus a bright core; the few brightest get diffraction spikes.
  for (let i = 0; i < STARS; i++) {
    const s = stars[i];
    const px = (((s.x * width + s.vx * t) % width) + width) % width;
    const py = (((s.y * height + s.vy * t) % height) + height) % height;
    const tw = twinkle[i];
    const size = s.r * 9 * (0.85 + 0.15 * tw);
    ctx.globalAlpha = tw;
    ctx.drawImage(sprite, px - size / 2, py - size / 2, size, size);
    ctx.fillStyle = s.core;
    ctx.beginPath();
    ctx.arc(px, py, s.r * (0.62 + 0.12 * tw), 0, TAU);
    ctx.fill();
    if (s.flare) {
      const arm = s.r * 7;
      ctx.globalAlpha = tw * 0.3;
      ctx.strokeStyle = s.core;
      ctx.beginPath();
      ctx.moveTo(px - arm, py);
      ctx.lineTo(px + arm, py);
      ctx.moveTo(px, py - arm);
      ctx.lineTo(px, py + arm);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  if (t - frame.lastReadout > READOUT_EVERY || frame.lastReadout === undefined) {
    frame.lastReadout = t;
    frame.linksEl.textContent = String(links);
  }
  requestAnimationFrame(frame);
}

frame.linksEl = document.querySelector('[data-links]');

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
