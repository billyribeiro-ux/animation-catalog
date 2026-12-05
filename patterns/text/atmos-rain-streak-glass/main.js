/**
 * Rain streaks on glass over a headline. Travelling drops slide down under their own
 * weight, wobble sideways, leave micro-droplets in their wake and absorb whatever they
 * touch, growing as they go. Each drop drags a bright streak where the light catches it.
 * All sprites are pre-rendered once and blitted, so the frame loop allocates nothing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP_RATE = 13;   // new travelling drops per second
const MAX_DROPS = 60;   // travelling drops on the pane at once
const MAX_MIST = 640;   // static micro-droplets left on the glass
const MIST_SEED = 340;  // droplets already stuck to the glass at load
const WARMUP_S = 3.0;   // seconds of rain simulated before the first frame
const WOBBLE = 24;      // px/s of sideways wander
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

const drops = []; // travelling: {x, y, r, vy, phase, wob}
const mist = [];  // static: {x, y, r, a}
let spawnAcc = 0;

function resize() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(hero);
resize();

// Pre-rendered sprites: a lens-shaped drop, a vertical light streak, a micro-droplet.
const dropSprite = (() => {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 96;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(17, 30, 3, 24, 48, 50);
  grad.addColorStop(0, 'rgba(214, 232, 250, 0.40)');
  grad.addColorStop(0.55, 'rgba(158, 188, 216, 0.20)');
  grad.addColorStop(1, 'rgba(126, 156, 190, 0.06)');
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(24, 48, 19, 43, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(228, 242, 255, 0.45)';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(24, 48, 18, 42, 0, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(255, 255, 255, 0.85)';
  g.beginPath();
  g.ellipse(17, 24, 4.5, 7.5, -0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.35)';
  g.beginPath();
  g.ellipse(31, 74, 3, 5, 0.4, 0, Math.PI * 2);
  g.fill();
  return c;
})();

const streakSprite = (() => {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 220;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 220);
  grad.addColorStop(0, 'rgba(205, 228, 250, 0)');
  grad.addColorStop(0.72, 'rgba(205, 228, 250, 0.16)');
  grad.addColorStop(1, 'rgba(222, 238, 255, 0.30)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 220);
  return c;
})();

const mistSprite = (() => {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(8, 8, 0.5, 8, 8, 8);
  grad.addColorStop(0, 'rgba(215, 235, 255, 0.55)');
  grad.addColorStop(0.6, 'rgba(190, 215, 240, 0.22)');
  grad.addColorStop(1, 'rgba(180, 205, 235, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(8, 8, 8, 0, Math.PI * 2);
  g.fill();
  return c;
})();

function spawnDrop(fromEdge) {
  const r = 3 + Math.random() * 4.2;
  drops.push({
    x: Math.random() * W,
    y: fromEdge ? -24 - Math.random() * 60 : Math.random() * H * 0.7,
    r,
    vy: 30 + r * 9 + Math.random() * 24,
    phase: Math.random() * Math.PI * 2,
    wob: 0.6 + Math.random(),
  });
}

for (let i = 0; i < MIST_SEED; i++) {
  mist.push({ x: Math.random() * W, y: Math.random() * H, r: 0.9 + Math.random() * 2.1, a: 0.5 + Math.random() * 0.4 });
}

function update(dt) {
  spawnAcc += dt * DROP_RATE;
  while (spawnAcc >= 1) {
    spawnAcc -= 1;
    if (drops.length < MAX_DROPS) spawnDrop(true);
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    const terminal = 46 + d.r * 26;
    d.vy += (terminal - d.vy) * Math.min(1, dt * 1.6);
    d.y += d.vy * dt;
    d.phase += dt * (1.1 + d.r * 0.2);
    d.x += Math.sin(d.phase * 2.1) * WOBBLE * d.wob * dt;
    if (d.y > 30 && Math.random() < dt * 3.4) {
      mist.push({ x: d.x + (Math.random() - 0.5) * 3, y: d.y - d.r * 2.4, r: 0.8 + Math.random() * 1.6, a: 0.75 });
      if (mist.length > MAX_MIST) mist.splice(0, mist.length - MAX_MIST);
    }
    if (d.y > H + 80) {
      drops.splice(i, 1);
      continue;
    }
    // absorb micro-droplets in the path
    const reach = d.r * 1.15;
    for (let j = mist.length - 1; j >= 0; j--) {
      const m = mist[j];
      const dx = m.x - d.x;
      const dy = m.y - d.y;
      if (dx * dx < reach * reach && dy > -34 && dy < d.r * 1.5) {
        d.r = Math.min(9, d.r + 0.22);
        d.vy += 6;
        mist.splice(j, 1);
      }
    }
  }
  // merge drops that run into each other
  for (let i = 0; i < drops.length; i++) {
    for (let j = drops.length - 1; j > i; j--) {
      const a = drops[i];
      const b = drops[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const rr = (a.r + b.r) * 0.7;
      if (dx * dx + dy * dy < rr * rr) {
        a.r = Math.min(9, Math.sqrt(a.r * a.r + b.r * b.r) * 0.95);
        a.vy = Math.max(a.vy, b.vy);
        drops.splice(j, 1);
      }
    }
  }
  for (let j = mist.length - 1; j >= 0; j--) {
    mist[j].a -= dt * 0.05;
    if (mist[j].a <= 0.02) mist.splice(j, 1);
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'screen';
  for (const m of mist) {
    const s = m.r * 5;
    ctx.globalAlpha = Math.min(0.85, m.a);
    ctx.drawImage(mistSprite, m.x - s / 2, m.y - s / 2, s, s);
  }
  for (const d of drops) {
    const w = d.r * 3.0;
    const trail = Math.min(H * 0.6, 90 + d.vy * 1.7);
    ctx.globalAlpha = 0.5;
    ctx.drawImage(streakSprite, d.x - w * 0.4, d.y - trail, w * 0.8, trail);
    ctx.globalAlpha = 0.9;
    ctx.drawImage(dropSprite, d.x - w / 2, d.y - w, w, w * 2);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

const pad = (n) => String(n).padStart(2, '0');
let lastSecond = -1;
function updateReadout() {
  const d = new Date();
  const s = d.getSeconds();
  if (s === lastSecond) return;
  lastSecond = s;
  readoutEl.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(s) + ' · 12.4°C · RH 96% · 1.8 mm/h';
}

for (let i = 0; i < Math.round(WARMUP_S * 60); i++) update(1 / 60);

let lastT = performance.now();
function frame(now) {
  let dt = Math.min(0.12, (now - lastT) / 1000);
  lastT = now;
  while (dt > 0.0005) {
    const step = Math.min(1 / 60, dt);
    update(step);
    dt -= step;
  }
  draw();
  updateReadout();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
