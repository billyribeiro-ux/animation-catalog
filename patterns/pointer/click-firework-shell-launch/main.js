/**
 * Firework shell launch. A click spawns a shell at the ground under the click point; it
 * climbs with a sparkling trail and bursts into a chrysanthemum of stream particles with
 * drag, gravity and glitter. Physics integrates in fixed wall-clock substeps so the pace
 * stays right even when the browser paints only a few frames per second.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 0.9;        // seconds for the shell to climb to the click point
const BURST_SPEED = 430; // px/s stream speed at the burst, scaled to the stage
const STREAMS = 460;     // particles per burst
const GRAVITY = 200;     // px/s^2 pulling the streams down
const DRAG = 1.35;       // exponential air drag per second
const TRAIL = 3;         // sparks emitted per substep while the shell climbs
const GLITTER_AT = 0.55; // fraction of life after which a stream starts to glitter
const TWINKLE = 9;       // glitter flicker frequency in rad/s
const PALETTES = [
  [[255, 214, 138], [255, 176, 80], [255, 244, 214]],
  [[255, 128, 152], [255, 196, 128], [255, 236, 222]],
  [[118, 220, 255], [168, 255, 196], [236, 252, 255]],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let scale = 1;
let groundY = 1;

const sky = document.createElement('canvas');
const skyline = document.createElement('canvas');
const shells = [];
const streams = [];
const sparks = [];
const flashes = [];
const stars = [];
let glowBig;
let glowDot;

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
  grad.addColorStop(0, '#04060f');
  grad.addColorStop(0.52, '#0a1124');
  grad.addColorStop(0.8, '#16213c');
  grad.addColorStop(0.95, '#33303f');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const halo = g.createRadialGradient(W * 0.5, groundY, 0, W * 0.5, groundY, H * 0.55);
  halo.addColorStop(0, 'rgba(255, 170, 90, 0.14)');
  halo.addColorStop(1, 'rgba(255, 170, 90, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, W, H);

  skyline.width = W;
  skyline.height = H;
  const s = skyline.getContext('2d');
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  s.fillStyle = '#03040a';
  let x = -20;
  while (x < W + 20) {
    const bw = 26 + rand() * 90;
    const bh = 26 + rand() * 120 * (0.45 + 0.55 * Math.sin((x / W) * Math.PI));
    s.fillRect(x, groundY - bh, bw, bh + 40);
    s.fillStyle = 'rgba(255, 190, 110, 0.55)';
    const cols = Math.max(1, Math.floor(bw / 22));
    for (let i = 0; i < cols * 3; i++) {
      if (rand() < 0.16) {
        s.fillRect(x + 4 + (i % cols) * (bw / cols), groundY - bh + 8 + Math.floor(rand() * ((bh - 14) / 12)) * 12, 3, 4);
      }
    }
    s.fillStyle = '#03040a';
    x += bw + 4 + rand() * 26;
  }
  s.fillStyle = '#020308';
  s.fillRect(0, groundY, W, H - groundY);
}

function buildStage() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  groundY = Math.round(H * 0.87);
  scale = Math.min(W, H) / 760;
  prerender();
  stars.length = 0;
  for (let i = 0; i < 150; i++) {
    stars.push({
      x: Math.random() * W,
      y: Math.random() * groundY * 0.9,
      r: 0.5 + Math.random() * 1.2,
      ph: Math.random() * 7,
      sp: 0.6 + Math.random() * 2.2,
    });
  }
}

hero.addEventListener('click', (event) => {
  const box = hero.getBoundingClientRect();
  const x = event.clientX - box.left;
  const y = event.clientY - box.top;
  if (y < 40) return;
  if (shells.length >= 3 || streams.length > 2600) return;
  shells.push({ x, y0: groundY - 6, y1: Math.min(y, groundY - 80), t: 0, px: x, py: groundY - 6 });
});

function burst(x, y) {
  const palette = PALETTES[(Math.random() * PALETTES.length) | 0];
  const speed = BURST_SPEED * scale;
  for (let i = 0; i < STREAMS; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = speed * (0.22 + 0.78 * Math.sqrt(Math.random()));
    const col = Math.random() < 0.16 ? [255, 250, 240] : palette[(Math.random() * palette.length) | 0];
    streams.push({
      x, y, px: x, py: y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      age: 0,
      life: 1.35 + Math.random() * 0.85,
      col,
      ph: Math.random() * 7,
    });
  }
  flashes.push({ x, y, age: 0 });
}

function update(dt) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const sh = shells[i];
    sh.t += dt;
    const u = Math.min(1, sh.t / RISE);
    const e = 1 - Math.pow(1 - u, 2.2);
    sh.px = sh.x;
    sh.py = sh.y0 + (sh.y1 - sh.y0) * e;
    for (let k = 0; k < TRAIL; k++) {
      sparks.push({
        x: sh.px + Math.random() * 4 - 2,
        y: sh.py + Math.random() * 4 - 2,
        px: sh.px, py: sh.py,
        vx: Math.random() * 36 - 18,
        vy: -14 + Math.random() * 28,
        age: 0,
        life: 0.35 + Math.random() * 0.3,
      });
    }
    if (u >= 1) {
      burst(sh.x, sh.y1);
      shells.splice(i, 1);
    }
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
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 90 * dt;
  }
  for (let i = streams.length - 1; i >= 0; i--) {
    const p = streams[i];
    p.age += dt;
    if (p.age >= p.life) {
      streams.splice(i, 1);
      continue;
    }
    const d = Math.exp(-DRAG * dt);
    p.px = p.x;
    p.py = p.y;
    p.vx *= d;
    p.vy = p.vy * d + GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    flashes[i].age += dt;
    if (flashes[i].age > 0.5) flashes.splice(i, 1);
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(sky, 0, 0);
  for (const st of stars) {
    ctx.globalAlpha = 0.3 + 0.45 * Math.abs(Math.sin(st.ph + t * st.sp));
    ctx.fillStyle = '#dfe6f5';
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(skyline, 0, 0);

  // Burst flash: a glow sprite plus a warm wash over the whole sky.
  let wash = 0;
  for (const f of flashes) {
    const u = f.age / 0.5;
    const a = Math.max(0, 1 - u);
    wash = Math.max(wash, a);
    ctx.globalAlpha = a * 0.95;
    const s = 260 * (0.5 + u * 2.6) * scale;
    ctx.drawImage(glowBig, f.x - s / 2, f.y - s / 2, s, s);
  }
  if (wash > 0.01) {
    ctx.globalAlpha = wash * 0.2;
    ctx.fillStyle = '#ffdfb0';
    ctx.fillRect(0, 0, W, H);
  }

  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffe3ae';
  for (const p of sparks) {
    ctx.globalAlpha = (1 - p.age / p.life) * 0.9;
    ctx.beginPath();
    ctx.moveTo(p.px, p.py);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  for (const sh of shells) {
    const s = 36 * scale;
    ctx.globalAlpha = 0.95;
    ctx.drawImage(glowDot, sh.px - s / 2, sh.py - s / 2, s, s);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff7e8';
    ctx.beginPath();
    ctx.arc(sh.px, sh.py, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineWidth = 2.4 * Math.max(0.8, scale);
  for (const p of streams) {
    const u = p.age / p.life;
    let a = Math.max(1 - u * u, (1 - u) * 0.3);
    if (u > GLITTER_AT) a *= 0.45 + 0.55 * Math.abs(Math.sin(p.ph + p.age * TWINKLE));
    const [r, g, b] = p.col;
    ctx.strokeStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(p.px, p.py);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (u < 0.3) {
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4);
    }
  }
  ctx.globalAlpha = 1;
}

glowBig = makeGlow(256, [[0, 'rgba(255,244,214,0.95)'], [0.25, 'rgba(255,196,110,0.5)'], [1, 'rgba(255,180,90,0)']]);
glowDot = makeGlow(64, [[0, 'rgba(255,240,200,1)'], [0.4, 'rgba(255,190,110,0.5)'], [1, 'rgba(255,170,80,0)']]);
buildStage();
render(0);

let last = performance.now();
let acc = 0;
const STEP = 1 / 120;
function frame(now) {
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    update(STEP);
    acc -= STEP;
  }
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', buildStage);
