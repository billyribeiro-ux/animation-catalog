/**
 * Dandelion seed blow-off. Each clock is a sphere of plumose seeds on a swaying stem. The
 * pointer's sweep speed, faded by distance, is the wind: past a per-seed threshold the seed
 * tears loose, inherits the gesture direction, and drifts away with drag, sink and wobble.
 * A stripped clock regrows after a pause, so the meadow is always ready for the next gust.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEEDS_PER_HEAD = 44;
const HEADS = [
  { fx: 0.5, fy: 0.4, scale: 1.14, baseFx: 0.455 },
  { fx: 0.3, fy: 0.685, scale: 0.85, baseFx: 0.265 },
];
const WIND_RADIUS = 185; // px reach of a gesture around the pointer
const DETACH_SPEED = 300; // pointer speed, px/s, a seed at the pointer needs to tear loose
const DRAG = 0.6; // share of velocity a loose seed loses per second
const DRIFT_LIFE = 4.6; // seconds a seed stays aloft
const AMBIENT_WIND = 15; // px/s of background breeze on drifting seeds
const REGROW_DELAY = 3.4; // seconds before a stripped clock regrows
const GROUND_YF = 0.86; // ground line as a fraction of the viewport
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const aloftEl = document.querySelector('[data-aloft]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let groundY = 0;
const bg = document.createElement('canvas');
const bgCtx = bg.getContext('2d');
const aloft = [];
let lastAloftShown = -1;

let px = -9999;
let py = -9999;
let pvx = 0;
let pvy = 0;
let lastPX = 0;
let lastPY = 0;
let lastPT = -1;

function paintBackground() {
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bgCtx;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#e9ead6');
  sky.addColorStop(0.72, '#dde2c4');
  sky.addColorStop(1, '#ccd5ac');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255, 252, 236, 0.85)';
  g.beginPath();
  g.arc(W * 0.79, H * 0.16, 72, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255, 252, 236, 0.4)';
  g.beginPath();
  g.arc(W * 0.79, H * 0.16, 108, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(154, 168, 116, 0.5)';
  g.fillRect(0, groundY + 14, W, H - groundY - 14);
  g.strokeStyle = 'rgba(122, 136, 88, 0.75)';
  g.lineWidth = 1.4;
  let seed = 21;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.beginPath();
  for (let i = 0; i < 60; i++) {
    const bx = rnd() * W;
    const by = groundY + 16 + rnd() * (H - groundY - 24);
    const len = 14 + rnd() * 30;
    const lean = (rnd() - 0.5) * 26;
    g.moveTo(bx, by);
    g.quadraticCurveTo(bx + lean * 0.4, by - len * 0.6, bx + lean, by - len);
  }
  g.stroke();
}

function buildHead(h) {
  h.R = 62 * h.scale;
  h.bx = W * h.baseFx;
  h.sway = 0;
  h.swayV = 0;
  h.state = 'full';
  h.timer = 0;
  h.regrowT = 0;
  h.hx = 0;
  h.hy = 0;
  h.seeds = [];
  const N = SEEDS_PER_HEAD;
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const phi = i * 2.399963;
    const depth = (Math.sin(phi) + 1) / 2;
    h.seeds.push({
      ox: Math.cos(phi) * rad,
      oy: y * 0.74,
      sc: 0.82 + 0.3 * depth,
      al: 0.55 + 0.45 * depth,
      grown: 1,
      delay: 0,
      th: DETACH_SPEED * (0.7 + Math.random() * 0.8),
      phase: Math.random() * Math.PI * 2,
      loose: false,
    });
  }
}

function detach(h, seed, wx, wy) {
  seed.loose = true;
  const ws = Math.hypot(pvx, pvy) || 1;
  aloft.push({
    x: wx,
    y: wy,
    vx: (pvx / ws) * (140 + ws * 0.22) + (Math.random() - 0.5) * 40,
    vy: (pvy / ws) * (90 + ws * 0.1) - 30 - Math.random() * 40,
    rot: Math.random() * Math.PI * 2,
    rotV: (Math.random() - 0.5) * 2.6,
    age: 0,
    life: DRIFT_LIFE * (0.75 + Math.random() * 0.6),
    phase: Math.random() * Math.PI * 2,
  });
}

function drawSeedCrown(x, y, ang, scale, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#fdfbf2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.19;
    const len = (9.5 - Math.abs(i - 3) * 1.3) * scale;
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, Math.sin(a) * len * 0.55, len, Math.sin(a) * len);
  }
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  groundY = H * GROUND_YF;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  paintBackground();
  for (const h of HEADS) {
    h.bx = W * h.baseFx;
    h.R = 62 * h.scale;
  }
}

stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  const now = e.timeStamp;
  if (lastPT > 0) {
    const dt = Math.max(6, now - lastPT);
    pvx += ((x - lastPX) / dt * 1000 - pvx) * 0.45;
    pvy += ((y - lastPY) / dt * 1000 - pvy) * 0.45;
  }
  lastPX = x;
  lastPY = y;
  lastPT = now;
  px = x;
  py = y;
});
stage.addEventListener('pointerleave', () => {
  px = -9999;
  py = -9999;
});

window.addEventListener('resize', layout);
layout();
for (const h of HEADS) buildHead(h);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  const windSpeed = Math.hypot(pvx, pvy);
  const windFade = Math.exp(-6 * dt);
  pvx *= windFade;
  pvy *= windFade;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  for (const h of HEADS) {
    h.hx = W * h.fx + h.sway;
    h.hy = H * h.fy + h.sway * 0.14;
    // stem sway driven by the local wind, springing back when the air stills
    const dh = Math.hypot(h.hx - px, h.hy - py);
    const local = windSpeed * Math.max(0, 1 - dh / (WIND_RADIUS * 1.6));
    h.swayV += (-16 * h.sway - 3.2 * h.swayV + local * 0.05) * dt;
    h.swayV += Math.sin(t * 0.8 + h.fx * 9) * 3 * dt;
    h.sway += h.swayV * dt;

    if (windSpeed > 40) {
      for (const s of h.seeds) {
        if (s.loose || s.grown < 0.85) continue;
        const wx = h.hx + s.ox * h.R * s.sc;
        const wy = h.hy + s.oy * h.R * s.sc;
        const d = Math.hypot(wx - px, wy - py);
        if (d < WIND_RADIUS) {
          const f = 1 - d / WIND_RADIUS;
          if (windSpeed * f * f > s.th) detach(h, s, wx, wy);
        }
      }
    }

    const attached = h.seeds.reduce((n, s) => n + (s.loose || s.grown < 0.85 ? 0 : 1), 0);
    if (h.state === 'full' && attached < 5) {
      h.state = 'stripped';
      h.timer = 0;
    } else if (h.state === 'stripped') {
      h.timer += dt;
      if (h.timer > REGROW_DELAY) {
        h.state = 'regrow';
        h.regrowT = 0;
        for (const s of h.seeds) {
          s.loose = false;
          s.grown = 0;
          s.delay = Math.random() * 1.6;
        }
      }
    } else if (h.state === 'regrow') {
      h.regrowT += dt;
      let full = true;
      for (const s of h.seeds) {
        s.grown = Math.min(1, Math.max(0, (h.regrowT - s.delay) / 1.1));
        if (s.grown < 1) full = false;
      }
      if (full) h.state = 'full';
    }

    // stem and receptacle
    ctx.strokeStyle = '#61713f';
    ctx.lineWidth = 2.4 * h.scale;
    ctx.beginPath();
    ctx.moveTo(h.bx, groundY);
    ctx.quadraticCurveTo((h.bx + h.hx) / 2 - h.sway * 0.6, (groundY + h.hy) / 2, h.hx, h.hy + 6);
    ctx.stroke();
    ctx.fillStyle = '#8a7a3f';
    ctx.beginPath();
    ctx.arc(h.hx, h.hy + 6, 6 * h.scale, 0, Math.PI * 2);
    ctx.fill();

    for (const s of h.seeds) {
      if (s.loose || s.grown <= 0.03) continue;
      const g = s.grown;
      const rx = s.ox * h.R * s.sc * g;
      const ry = s.oy * h.R * s.sc * g;
      const tx = h.hx + rx;
      const ty = h.hy + ry;
      ctx.strokeStyle = 'rgba(122, 112, 84, 0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(h.hx, h.hy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      drawSeedCrown(tx, ty, Math.atan2(ry, rx), h.scale, 0.9 * s.al);
    }
  }

  for (let i = aloft.length - 1; i >= 0; i--) {
    const s = aloft[i];
    s.age += dt;
    const k = Math.exp(-DRAG * dt);
    s.vx = s.vx * k + AMBIENT_WIND * Math.sin(t * 0.6 + s.phase) * dt * 2;
    s.vy = s.vy * k + (14 - s.vy * DRAG) * dt + Math.sin(t * 2.4 + s.phase) * 30 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.rotV * dt;
    if (s.age > s.life || s.x < -60 || s.x > W + 60 || s.y > H + 40) {
      aloft.splice(i, 1);
      continue;
    }
    const fade = s.age > s.life * 0.7 ? Math.max(0, 1 - (s.age - s.life * 0.7) / (s.life * 0.3)) : 1;
    ctx.strokeStyle = `rgba(122, 112, 84, ${0.8 * fade})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s.x - Math.cos(s.rot) * 7, s.y - Math.sin(s.rot) * 7);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    drawSeedCrown(s.x, s.y, s.rot, 0.9, fade);
  }

  if (aloft.length !== lastAloftShown) {
    aloftEl.textContent = String(Math.min(99, aloft.length)).padStart(2, '0');
    lastAloftShown = aloft.length;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
