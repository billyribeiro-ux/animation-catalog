/**
 * Lightning strike. A click builds a jagged bolt by midpoint displacement from the cloud
 * base to the click point, hangs a few forks off it, and renders it in layered strokes
 * through a flicker envelope with a sky flash, an impact glow and sparks. A fainter echo
 * bolt lands a second later to keep the storm alive. Rain falls throughout.
 */

// --- Tunables ---------------------------------------------------------------------------------
const JAG = 0.085;       // initial midpoint displacement as a share of the stage
const BOLT_LIFE = 1.15;  // seconds the main bolt flickers
const FLASH_PEAK = 0.5;  // alpha of the first flash
const ECHO_DELAY = 1.3;  // seconds before the echo bolt lands
const ECHO_POWER = 0.62; // brightness share of the echo bolt
const SPARKS = 130;      // sparks per strike
const RAIN_DROPS = 240;  // rain streaks in the ambient loop
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let scale = 1;
let horizon = 1;
let strikesToday = 0;

const sky = document.createElement('canvas');
const hills = document.createElement('canvas');
const strikes = [];
const sparks = [];
const rain = [];
let impactGlow;

function makeGlow(size, stops) {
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

function prerender() {
  sky.width = W;
  sky.height = H;
  const g = sky.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#090c16');
  grad.addColorStop(0.5, '#111828');
  grad.addColorStop(1, '#1e2538');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i++) {
    const cx = (i / 7) * W + (Math.random() * 120 - 60);
    const cy = 30 + Math.random() * 110;
    const r = 130 + Math.random() * 180;
    const cloud = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    cloud.addColorStop(0, 'rgba(16, 20, 32, 0.6)');
    cloud.addColorStop(0.7, 'rgba(16, 20, 32, 0.3)');
    cloud.addColorStop(1, 'rgba(16, 20, 32, 0)');
    g.fillStyle = cloud;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  hills.width = W;
  hills.height = H;
  const h2 = hills.getContext('2d');
  const ridge = (base, amp, fill) => {
    h2.fillStyle = fill;
    h2.beginPath();
    h2.moveTo(0, H);
    h2.lineTo(0, base);
    for (let x = 0; x <= W; x += 60) {
      h2.lineTo(x, base - Math.abs(Math.sin(x * 0.008 + base)) * amp - Math.sin(x * 0.021) * amp * 0.3);
    }
    h2.lineTo(W, H);
    h2.closePath();
    h2.fill();
  };
  ridge(horizon - 30, 90, '#0a0d15');
  ridge(horizon + 10, 46, '#060810');
}

function buildStage() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  horizon = Math.round(H * 0.86);
  scale = Math.min(W, H) / 760;
  prerender();
  rain.length = 0;
  for (let i = 0; i < RAIN_DROPS; i++) {
    rain.push({ x: Math.random() * W, y: Math.random() * H, l: 9 + Math.random() * 14, v: 640 + Math.random() * 420 });
  }
}

// Midpoint displacement: subdivide until the polyline is suitably jagged.
function makeBolt(x0, y0, x1, y1, disp) {
  let pts = [[x0, y0], [x1, y1]];
  for (let d = 0; d < 6; d++) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      next.push([
        (a[0] + b[0]) / 2 + (Math.random() * 2 - 1) * disp,
        (a[1] + b[1]) / 2 + (Math.random() * 2 - 1) * disp * 0.5,
      ]);
      next.push(b);
    }
    pts = next;
    disp *= 0.55;
  }
  return pts;
}

function addForks(pts, power) {
  const forks = [];
  const n = 2 + ((Math.random() * 2) | 0);
  for (let i = 0; i < n; i++) {
    const idx = Math.min(pts.length - 2, 10 + ((Math.random() * pts.length * 0.5) | 0));
    const [fx, fy] = pts[idx];
    const dir = Math.random() < 0.5 ? -1 : 1;
    const len = (90 + Math.random() * 180) * power;
    forks.push(makeBolt(fx, fy, fx + dir * len * 0.7, fy + len * (0.5 + Math.random() * 0.5), len * 0.35));
  }
  return forks;
}

function scheduleStrike(x, y, power, delay) {
  const startX = x + (Math.random() * 160 - 80) * (power < 1 ? 1.5 : 1);
  const pts = makeBolt(startX, -20, x, y, Math.min(W, H) * JAG * Math.max(0.7, power));
  strikes.push({
    start: performance.now() / 1000 + delay,
    dur: BOLT_LIFE * (power < 1 ? 0.85 : 1),
    pts,
    forks: addForks(pts, power),
    x,
    y,
    power,
    sparked: false,
  });
}

hero.addEventListener('click', (event) => {
  const box = hero.getBoundingClientRect();
  const x = event.clientX - box.left;
  let y = event.clientY - box.top;
  y = Math.min(Math.max(y, 90), horizon - 40);
  scheduleStrike(x, y, 1, 0);
  scheduleStrike(x + (Math.random() * 180 - 90), Math.min(horizon - 40, y + 60), ECHO_POWER, ECHO_DELAY);
  strikesToday += 1;
  readout.textContent = String(strikesToday).padStart(3, '0');
});

function emitSparks(x, y, power) {
  const n = Math.round(SPARKS * power);
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = (90 + Math.random() * 260) * (0.5 + power * 0.5);
    sparks.push({
      px: x, py: y,
      x, y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - 120 - Math.random() * 220,
      age: 0,
      life: 0.7 + Math.random() * 0.6,
    });
  }
}

function update(dt, t) {
  for (let i = strikes.length - 1; i >= 0; i--) {
    const st = strikes[i];
    if (!st.sparked && t >= st.start) {
      emitSparks(st.x, st.y, st.power);
      st.sparked = true;
    }
    if (t > st.start + st.dur + 0.1) strikes.splice(i, 1);
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.age += dt;
    if (p.age >= p.life) {
      sparks.splice(i, 1);
      continue;
    }
    p.px = p.x;
    p.py = p.y;
    p.vy += 620 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > horizon + 6) {
      p.y = horizon + 6;
      p.vy *= -0.28;
      p.vx *= 0.6;
    }
  }
  for (const d of rain) {
    d.y += d.v * dt;
    if (d.y > H + 20) {
      d.y = -20;
      d.x = Math.random() * W;
    }
  }
}

function strokePoly(pts, width, style, alpha) {
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

function render(t) {
  ctx.globalAlpha = 1;
  ctx.drawImage(sky, 0, 0);

  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(170, 190, 226, 0.26)';
  ctx.beginPath();
  for (const d of rain) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.l * 0.12, d.y + d.l);
  }
  ctx.stroke();

  ctx.drawImage(hills, 0, 0);

  // Sky flash: a fast spike, a rebound pulse, then decay.
  let flash = 0;
  for (const st of strikes) {
    const age = t - st.start;
    if (age < 0 || age > 0.9) continue;
    const d = age - 0.4;
    const a = FLASH_PEAK * st.power * (0.8 * Math.exp(-age * 6) + 0.3 * Math.exp(-(d * d) / 0.006));
    flash = Math.min(0.85, flash + a);
  }
  if (flash > 0.004) {
    ctx.globalAlpha = flash;
    ctx.fillStyle = 'rgb(186, 202, 255)';
    ctx.fillRect(0, 0, W, H);
  }

  const PASSES = [
    [18, 'rgba(110, 140, 255, 0.10)'],
    [8, 'rgba(150, 180, 255, 0.30)'],
    [3.4, 'rgba(205, 225, 255, 0.62)'],
    [1.5, 'rgba(255, 255, 255, 0.95)'],
  ];
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const st of strikes) {
    const age = t - st.start;
    if (age < 0 || age >= st.dur) continue;
    const u = age / st.dur;
    const pulse = age < 0.15 ? 1 : Math.max(0.22, Math.abs(Math.sin(age * 23)));
    const e = Math.max(0, 1 - u) * pulse * st.power;
    if (e < 0.02) continue;
    const s = 170 * scale * (0.7 + 0.5 * e);
    ctx.globalAlpha = e * 0.9;
    ctx.drawImage(impactGlow, st.x - s / 2, st.y - s / 2, s, s);
    for (const [w, col] of PASSES) {
      strokePoly(st.pts, w * scale, col, e);
      for (const fork of st.forks) strokePoly(fork, w * 0.45 * scale, col, e * 0.75);
    }
  }

  ctx.lineWidth = 1.3;
  for (const p of sparks) {
    const a = 1 - p.age / p.life;
    ctx.strokeStyle = p.age / p.life < 0.4 ? '#fff4da' : '#ffb066';
    ctx.globalAlpha = a * 0.9;
    ctx.beginPath();
    ctx.moveTo(p.px, p.py);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

impactGlow = makeGlow(192, [[0, 'rgba(255,255,255,0.95)'], [0.3, 'rgba(190,210,255,0.45)'], [1, 'rgba(150,180,255,0)']]);
buildStage();
render(0);

let last = performance.now();
let acc = 0;
const STEP = 1 / 120;
function frame(now) {
  const t = now / 1000;
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    update(STEP, t - acc + STEP);
    acc -= STEP;
  }
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', buildStage);
