/**
 * Snowfall accumulate word. Flakes drift down onto a dark ledge; a flake only settles where
 * a letterform lies beneath it, and each landing grain raises a small mound, so white
 * typography accretes grain by grain on top of the dark word. Twice a loop a gust sweeps
 * across the sill: a windfront erases the snow column by column and blows it away as spray,
 * then the word accretes again. The accumulated height field is a pure function of the loop
 * clock, so the pace never depends on the frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'FROST'; // the word the snow spells
const FLAKE_RATE = 230; // flakes spawned per second
const FALL_SPEED = 320; // px/s of a falling flake
const CAP_SHARE = 0.5; // cap height as a share of the letter's own height
const GROW_A_S = 2.4; // seconds the first snowfall takes to cap the word
const GROW_B_S = 2.2; // seconds the second snowfall takes after the first gust
const GUST_A = [4.6, 0.85]; // start and duration of the first gust
const GUST_B = [8.35, 0.65]; // second gust, ending right as the loop wraps
const LOOP = 9.0; // seconds of the full cycle
const COLW = 2; // width of one accumulation column in px
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 * t - 2) * (2 * t - 2) / 2);
const hash = (i) => {
  const s = Math.sin(i * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const dial = document.querySelector('[data-dial]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let u = 1;
let ledgeY = 460;
let wordFont = '';
let fs = 210;
const M = { x0: 0, mw: 0 };
const cols = { top: null, bot: null, capT: null, n: 0 };
const flakes = [];
const spray = [];
const streaks = [];
let spawnAcc = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  ledgeY = H * 0.64;
  fs = 210 * u;
  wordFont = `800 ${Math.round(fs)}px "Mona Sans Var", "Inter Var", sans-serif`;
  ctx.font = wordFont;
  const mw0 = ctx.measureText(WORD).width;
  if (mw0 > W * 0.84) {
    fs = fs * ((W * 0.84) / mw0);
    wordFont = `800 ${Math.round(fs)}px "Mona Sans Var", "Inter Var", sans-serif`;
    ctx.font = wordFont;
  }
  M.mw = ctx.measureText(WORD).width;
  M.x0 = (W - M.mw) / 2;

  // letterform mask: per column, the top and bottom of the glyph beneath the snow
  const mw = Math.ceil(M.mw) + 8;
  const mh = Math.ceil(fs * 1.3);
  const off = document.createElement('canvas');
  off.width = mw;
  off.height = mh;
  const octx = off.getContext('2d');
  octx.font = wordFont;
  octx.textBaseline = 'alphabetic';
  octx.fillStyle = '#fff';
  octx.fillText(WORD, 4, fs * 1.02);
  const data = octx.getImageData(0, 0, mw, mh).data;
  const n = Math.ceil(W / COLW);
  cols.n = n;
  cols.top = new Int16Array(n).fill(-1);
  cols.bot = new Int16Array(n).fill(-1);
  cols.capT = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const xpx = i * COLW + COLW / 2;
    const mx = Math.round(xpx - M.x0 - 4);
    if (mx < 0 || mx >= mw) continue;
    let top = -1;
    let bot = -1;
    for (let y = 0; y < mh; y++) {
      if (data[(y * mw + mx) * 4 + 3] > 60) {
        if (top < 0) top = y;
        bot = y;
      }
    }
    if (top >= 0) {
      cols.top[i] = top + (ledgeY - fs * 1.02);
      cols.bot[i] = bot + (ledgeY - fs * 1.02);
      const nz = 0.5 + hash(i) * 0.9;
      cols.capT[i] = Math.max(8, (bot - top) * CAP_SHARE * (0.8 + 0.4 * nz));
    }
  }
}

const gusts = [GUST_A, GUST_B];
const regrowAt = GUST_A[0] + GUST_A[1];
function growAt(t) {
  let g = t < GUST_A[0] ? easeInOut(Math.min(1, t / GROW_A_S)) : 0;
  const tb = (t - regrowAt) / GROW_B_S;
  if (tb > 0) g = Math.max(g, easeInOut(Math.min(1, tb)));
  return g;
}
function sweptAt(t, x) {
  for (const [gs, gd] of gusts) {
    if (t >= gs && t < gs + gd) {
      const front = -80 + (W + 160) * ((t - gs) / gd);
      if (x < front) return 0;
    }
  }
  return 1;
}
function windAt(t) {
  let w = 12 * Math.sin(t * 0.6);
  for (const [gs, gd] of gusts) {
    if (t >= gs && t < gs + gd) w = 430 * Math.sin(((t - gs) / gd) * Math.PI);
  }
  return w;
}
function activeGust(t) {
  for (const [gs, gd] of gusts) {
    if (t >= gs && t < gs + gd) return { gs, gd };
  }
  return null;
}

function spawnFlake() {
  flakes.push({
    x: Math.random() * W,
    y: -12,
    vy: FALL_SPEED * (0.75 + Math.random() * 0.5),
    ph: Math.random() * TAU,
    s: 1.6 + Math.random() * 1.3,
    slide: 0,
    life: 1,
  });
}
function update(dt, t) {
  const wind = windAt(t);
  spawnAcc += FLAKE_RATE * dt;
  while (spawnAcc > 1) {
    spawnAcc -= 1;
    spawnFlake();
  }
  const g = growAt(t);
  for (let i = flakes.length - 1; i >= 0; i--) {
    const f = flakes[i];
    if (f.slide > 0) {
      f.slide -= dt;
      f.x += (70 + wind * 1.1) * dt;
      f.life -= dt * 1.4;
      if (f.life <= 0 || f.x > W + 10) flakes.splice(i, 1);
      continue;
    }
    f.y += f.vy * dt;
    f.x += (wind * 0.4 + Math.sin(t * 2.1 + f.ph) * 14) * dt;
    const col = Math.max(0, Math.min(cols.n - 1, Math.floor(f.x / COLW)));
    const hv = cols.top[col] >= 0 ? cols.capT[col] * g * sweptAt(t, f.x) : 0;
    if (cols.top[col] >= 0 && f.y >= cols.top[col] - hv) {
      flakes.splice(i, 1); // settled grain
    } else if (f.y >= ledgeY + 1) {
      if (cols.top[col] >= 0) flakes.splice(i, 1);
      else {
        f.slide = 1;
        f.y = ledgeY;
      }
    } else if (f.y > H + 20 || f.x < -20 || f.x > W + 20) {
      flakes.splice(i, 1);
    }
  }
  // spray blown off the melting front
  const gust = activeGust(t);
  if (gust) {
    const front = -80 + (W + 160) * ((t - gust.gs) / gust.gd);
    for (let j = 0; j < 4; j++) {
      const ci = Math.max(0, Math.min(cols.n - 1, Math.floor((front - Math.random() * 140) / COLW)));
      if (cols.top[ci] >= 0 && cols.capT[ci] * g > 2 && Math.random() < 0.5) {
        spray.push({
          x: ci * COLW,
          y: cols.top[ci] - cols.capT[ci] * 0.5 + Math.random() * 20,
          vx: wind * (0.8 + Math.random() * 0.6),
          vy: -50 - Math.random() * 90,
          life: 0.4 + Math.random() * 0.3,
        });
      }
    }
    if (Math.random() < 0.7) {
      streaks.push({
        x: Math.random() * W * 0.4,
        y: H * 0.2 + Math.random() * H * 0.5,
        v: Math.abs(wind) * 1.6 + 260,
      });
    }
  }
  for (let i = spray.length - 1; i >= 0; i--) {
    const s = spray[i];
    s.life -= dt;
    s.vy += 620 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0) spray.splice(i, 1);
  }
  for (let i = streaks.length - 1; i >= 0; i--) {
    const s = streaks[i];
    s.x += s.v * dt;
    if (s.x > W + 60) streaks.splice(i, 1);
  }
  return wind;
}

const SUB = [59, 72, 92];
const SNOWC = [232, 240, 248];
const BUCKETS = [];
for (let b = 0; b <= 10; b++) {
  const k = b / 10;
  BUCKETS.push(`rgb(${Math.round(lerp(SUB[0], SNOWC[0], k))}, ${Math.round(lerp(SUB[1], SNOWC[1], k))}, ${Math.round(lerp(SUB[2], SNOWC[2], k))})`);
}

function render(now, t, wind) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0b1120');
  sky.addColorStop(0.6, '#16233a');
  sky.addColorStop(1, '#0c1422');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const haze = ctx.createRadialGradient(W * 0.76, H * 0.16, 0, W * 0.76, H * 0.16, 280 * u);
  haze.addColorStop(0, 'rgba(190, 210, 240, 0.14)');
  haze.addColorStop(1, 'rgba(190, 210, 240, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(W * 0.76 - 280 * u, H * 0.16 - 280 * u, 560 * u, 560 * u);

  // ledge board
  ctx.fillStyle = '#131b29';
  ctx.fillRect(0, ledgeY, W, H * 0.14);
  ctx.fillStyle = 'rgba(175, 200, 232, 0.22)';
  ctx.fillRect(0, ledgeY, W, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(0, ledgeY + H * 0.14, W, H - ledgeY - H * 0.14);

  // the word: dark substrate whitening grain by grain, capped with fresh snow
  const g = growAt(t);
  const grainStep = Math.floor(t * 7);
  for (let i = 0; i < cols.n; i++) {
    if (cols.top[i] < 0) continue;
    const xpx = i * COLW;
    const hv = cols.capT[i] * g * sweptAt(t, xpx) * (0.78 + 0.22 * (0.5 + 0.5 * Math.sin(i * 1.7 + grainStep * 2.3)));
    const cov = Math.min(1, hv / cols.capT[i]);
    const b = Math.min(10, Math.round(cov * 10));
    ctx.fillStyle = b > 0 ? BUCKETS[b] : BUCKETS[0];
    ctx.fillRect(xpx, cols.top[i], COLW + 0.5, cols.bot[i] - cols.top[i] + 1);
    if (hv > 0.8) {
      ctx.fillStyle = '#eef4fb';
      ctx.fillRect(xpx, cols.top[i] - hv, COLW + 0.5, hv + 1);
      if (hv > 5) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(xpx, cols.top[i] - hv, COLW + 0.5, 1.5);
      }
    }
  }

  // flakes
  ctx.fillStyle = 'rgba(226, 236, 246, 0.9)';
  for (const f of flakes) {
    ctx.globalAlpha = f.slide > 0 ? Math.max(0, f.life) : 1;
    ctx.fillRect(f.x, f.y, f.s, f.s);
  }
  ctx.globalAlpha = 1;
  // spray and gust streaks
  for (const s of spray) {
    ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 2.2));
    ctx.fillRect(s.x, s.y, 2.2, 2.2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(214, 230, 248, 0.16)';
  for (const s of streaks) ctx.fillRect(s.x, s.y, 30, 1.6);

  dial.textContent = `SNOWFALL 4 CM/H · WIND ${Math.round(Math.abs(wind))} M/S`;
}

let lastNow = 0;
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, now - lastNow));
  lastNow = now;
  const t = now % LOOP;
  update(dt, t);
  const wind = windAt(t);
  render(now, t, wind);
  requestAnimationFrame(frame);
}

await Promise.all([document.fonts.load('800 200px "Mona Sans Var"'), document.fonts.ready]);
layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
