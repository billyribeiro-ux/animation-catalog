/**
 * Skyline day-night cycle. The sky is a gradient keyed through a palette table
 * (noon, dusk, night, dawn); a "night" factor drives stars and, window by
 * window, a threshold that snaps each light on at its own moment of dusk.
 * Buildings, ground and antennas are baked to an offscreen backdrop; the sky,
 * sun, moon, stars and windows redraw every frame from the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 9; // seconds for a full day
const STARS = 150;
const SKY_KEYS = [
  { t: 0.0, top: '#8ec4e6', bot: '#e6f2f7', night: 0.02 },
  { t: 1.3, top: '#6f9fce', bot: '#f4ddba', night: 0.08 },
  { t: 2.3, top: '#3a4a7e', bot: '#ff9d62', night: 0.4 },
  { t: 3.3, top: '#0c1226', bot: '#2a3454', night: 0.92 },
  { t: 5.4, top: '#070b16', bot: '#131b30', night: 1 },
  { t: 7.2, top: '#2c3c66', bot: '#efb07c', night: 0.5 },
  { t: 8.2, top: '#7fb3dc', bot: '#f6ead2', night: 0.08 },
  { t: 9.0, top: '#8ec4e6', bot: '#e6f2f7', night: 0.02 },
];
const BUCKETS = ['#ffd9a0', '#df9c50', '#9fb6d8'];
const LAMPS = 6;
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-clock]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const KEYS = SKY_KEYS.map((k) => ({
  t: k.t,
  top: [parseInt(k.top.slice(1, 3), 16), parseInt(k.top.slice(3, 5), 16), parseInt(k.top.slice(5, 7), 16)],
  bot: [parseInt(k.bot.slice(1, 3), 16), parseInt(k.bot.slice(3, 5), 16), parseInt(k.bot.slice(5, 7), 16)],
  night: k.night,
}));

let W = 1;
let H = 1;
let groundY = 0;
let horizonY = 0;
let backdrop = null;
const buildings = [];
const windows = [];
const stars = [];
const blinkers = [];
const lampXs = [];

function glowSprite(color) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return c;
}
const sunGlow = glowSprite('rgba(255, 214, 140, 0.9)');
const moonGlow = glowSprite('rgba(190, 210, 255, 0.7)');
const lampGlow = glowSprite('rgba(255, 190, 110, 0.8)');
const redGlow = glowSprite('rgba(255, 90, 77, 0.9)');

const lerp = (a, b, f) => a + (b - a) * f;

function skyAt(tc) {
  let i = 0;
  while (KEYS[i + 1].t < tc) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const f = (tc - a.t) / (b.t - a.t);
  return {
    top: [lerp(a.top[0], b.top[0], f), lerp(a.top[1], b.top[1], f), lerp(a.top[2], b.top[2], f)],
    bot: [lerp(a.bot[0], b.bot[0], f), lerp(a.bot[1], b.bot[1], f), lerp(a.bot[2], b.bot[2], f)],
    night: lerp(a.night, b.night, f),
  };
}

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  groundY = H * 0.92;
  horizonY = H * 0.74;

  let seed = 51;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  stars.length = 0;
  for (let i = 0; i < STARS; i++) {
    stars.push({ x: rand() * W, y: rand() * H * 0.55, r: 0.5 + rand() * 0.9, tw: rand() * 7 });
  }
  lampXs.length = 0;
  for (let i = 0; i < LAMPS; i++) lampXs.push(((i + 0.5) / LAMPS) * W);

  buildings.length = 0;
  windows.length = 0;
  blinkers.length = 0;

  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const b = backdrop.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  // distant towers
  b.fillStyle = '#1d2a40';
  let bx2 = -30;
  while (bx2 < W + 40) {
    const w2 = 40 + rand() * 70;
    const h2 = H * (0.28 + rand() * 0.22);
    b.fillRect(bx2, groundY - h2, w2, h2);
    bx2 += w2 + 6 + rand() * 26;
  }

  // ground
  b.fillStyle = '#0c1220';
  b.fillRect(0, groundY, W, H - groundY);
  b.fillStyle = '#1d2636';
  b.fillRect(0, groundY, W, 2);

  // front row with windows
  let x = -20 + rand() * 30;
  while (x < W + 10) {
    const bw = 66 + rand() * 92;
    const bh = H * (0.24 + rand() * 0.36);
    b.fillStyle = '#111a2b';
    b.fillRect(x, groundY - bh, bw, bh);
    b.fillStyle = '#0d1523';
    b.fillRect(x + bw * 0.2, groundY - bh - 10, bw * 0.28, 10);
    const cols = Math.max(2, Math.floor((bw - 14) / 16));
    const rows = Math.max(3, Math.floor((bh - 16) / 24));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const roll = rand();
        let bucket = 0;
        const br2 = rand();
        bucket = br2 < 0.68 ? 0 : br2 < 0.86 ? 1 : 2;
        windows.push({
          x: x + 10 + c * 16,
          y: groundY - bh + 10 + r * 24,
          w: 9,
          h: 12,
          bucket,
          thr: roll < 0.16 ? 9 : 0.05 + rand() * 0.9,
          flick: rand() < 0.12 ? 1 : 0,
          seed: rand() * 9,
        });
      }
    }
    if (bh > H * 0.52 && blinkers.length < 2) {
      blinkers.push({ x: x + bw / 2, top: groundY - bh - 26, base: groundY - bh });
      b.strokeStyle = '#2a3648';
      b.lineWidth = 2;
      b.beginPath();
      b.moveTo(x + bw / 2, groundY - bh);
      b.lineTo(x + bw / 2, groundY - bh - 26);
      b.stroke();
    }
    x += bw + (rand() < 0.35 ? 12 : 4);
  }
}

let lastClock = '';

function render(now) {
  const t = now / 1000;
  const tc = t % CYCLE;
  const sky = skyAt(tc);
  const night = sky.night;
  const topColor = `rgb(${sky.top[0] | 0}, ${sky.top[1] | 0}, ${sky.top[2] | 0})`;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
  skyGrad.addColorStop(0, topColor);
  skyGrad.addColorStop(1, `rgb(${sky.bot[0] | 0}, ${sky.bot[1] | 0}, ${sky.bot[2] | 0})`);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  if (night > 0.04) {
    ctx.globalAlpha = Math.min(1, night);
    ctx.fillStyle = '#e6edff';
    ctx.beginPath();
    for (const s of stars) {
      const rr = s.r * (0.7 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.5 + s.tw)));
      ctx.moveTo(s.x + rr, s.y);
      ctx.arc(s.x, s.y, rr, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // sun: rises around key 7.4, sets into the skyline by 3.4
  let sunP = -1;
  if (tc >= 7.4) sunP = (tc - 7.4) / 5;
  else if (tc <= 3.4) sunP = (tc + 1.6) / 5;
  if (sunP >= 0 && sunP <= 1) {
    const sx = W * 0.14 + sunP * W * 0.72;
    const sy = horizonY - Math.sin(sunP * Math.PI) * (horizonY - H * 0.14);
    ctx.globalAlpha = 0.8;
    ctx.drawImage(sunGlow, sx - 60, sy - 60, 120, 120);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3d0';
    ctx.fill();
  }

  if (tc >= 3.3 && tc <= 7.7) {
    const mp = (tc - 3.3) / 4.4;
    const mx = W * 0.2 + mp * W * 0.6;
    const my = horizonY - Math.sin(mp * Math.PI) * (horizonY - H * 0.12);
    ctx.globalAlpha = 0.3;
    ctx.drawImage(moonGlow, mx - 52, my - 52, 104, 104);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(mx, my, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#e9eef8';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx + 5, my - 4, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = topColor;
    ctx.fill();
  }

  ctx.drawImage(backdrop, 0, 0, W, H);

  // window glass, then the lights that are on
  ctx.beginPath();
  for (const w of windows) ctx.rect(w.x, w.y, w.w, w.h);
  ctx.fillStyle = 'rgba(43, 62, 86, 0.85)';
  ctx.fill();

  for (let bucket = 0; bucket < 3; bucket++) {
    ctx.beginPath();
    for (const w of windows) {
      if (w.bucket !== bucket || night <= w.thr) continue;
      if (w.flick && Math.sin(t * 0.9 + w.seed * 7) < -0.35) continue;
      ctx.rect(w.x, w.y, w.w, w.h);
    }
    ctx.fillStyle = BUCKETS[bucket];
    ctx.globalAlpha = 0.95;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // street lamps come up with the night
  const lampA = Math.max(0, night - 0.2) * 0.6;
  if (lampA > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    for (const lx of lampXs) {
      ctx.globalAlpha = lampA;
      ctx.drawImage(lampGlow, lx - 50, groundY - 14, 100, 44);
      ctx.globalAlpha = Math.min(1, lampA * 1.4);
      ctx.beginPath();
      ctx.arc(lx, groundY + 4, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd9a0';
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  if ((t % 2.2) < 1.1) {
    for (const a of blinkers) {
      ctx.globalAlpha = 0.7;
      ctx.drawImage(redGlow, a.x - 14, a.top - 14, 28, 28);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(a.x, a.top, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = '#ff5a4d';
      ctx.fill();
    }
  }

  const hours = (12 + (tc / CYCLE) * 24) % 24;
  const hh = hours | 0;
  const mm = (((hours % 1) * 12) | 0) * 5;
  const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  if (clock !== lastClock) {
    lastClock = clock;
    readout.textContent = clock;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

build();
render(performance.now());
new ResizeObserver(build).observe(hero);
requestAnimationFrame(frame);
