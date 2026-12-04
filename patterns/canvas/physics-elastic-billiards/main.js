/**
 * Elastic billiards. Sixteen discs move on a felt table, bounce off cushions and each
 * other with perfectly elastic impulse exchange (equal masses swap normal velocity
 * components), integrated in fixed wall-clock substeps. The table — rails, felt,
 * vignette, baulk line, diamond sights — is rendered once to an offscreen layer and
 * blitted; impacts spawn expanding spark rings from a fixed object pool.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 12.5;      // ball radius at unit scale, px
const BALL_COUNT = 16;    // cue + 7 colours x2 + black
const BREAK_SPEED = 530;  // cue ball speed for the opening break, px/s at unit scale
const SPEED_MIN = 90;     // gentle floor that keeps the table alive, px/s
const FLOOR_ASSIST = 1.2; // acceleration applied below SPEED_MIN, 1/s
const RESTITUTION = 1;    // 1 = perfectly elastic
const DT = 1 / 240;       // physics substep, seconds
const MAX_DT = 0.08;      // at most this much wall-clock time integrated per frame
const WARM_SECONDS = 1.25; // break simulated before the first paint
const RING_LIFE = 0.9;    // seconds a spark ring lives
const RING_POOL = 26;
const RING_MIN_SPEED = 90; // impacts slower than this leave no ring, px/s
// ---------------------------------------------------------------------------------------------

const SOLIDS = ['#e6b428', '#2f66c4', '#cf3a2c', '#6d3f9e', '#e07a26', '#2f8a4e', '#8d3222'];
const CUE = '#f4efe2';
const BLACK = '#191920';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hitsEl = document.querySelector('[data-hits]');
const wallsEl = document.querySelector('[data-walls]');
const speedEl = document.querySelector('[data-speed]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 77003;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const t = k > 0 ? 255 : 0;
  const p = Math.abs(k);
  const mix = (c) => Math.round(c + (t - c) * p);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

let w = 1;
let h = 1;
let unit = 1;
let R = 12;
let inset = 0;
let rail = 0;
let felt = { x: 0, y: 0, w: 0, h: 0 };
let staticLayer = null;
let noiseImg = new Image();
noiseImg.src = '/assets/noise.png';
noiseImg.onload = () => buildStatic();
let sprites = [];
let shadowSprite = null;

function ballSprite(hex, radius) {
  const d = Math.ceil(radius * 2 * DPR);
  const c = document.createElement('canvas');
  c.width = d;
  c.height = d;
  const g = c.getContext('2d');
  const r = d / 2;
  const grad = g.createRadialGradient(r - d * 0.16, r - d * 0.18, d * 0.06, r, r, r);
  grad.addColorStop(0, shade(hex, 0.55));
  grad.addColorStop(0.32, hex);
  grad.addColorStop(0.78, shade(hex, -0.35));
  grad.addColorStop(1, shade(hex, -0.5));
  g.fillStyle = grad;
  g.beginPath();
  g.arc(r, r, r - 0.5, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 0.75;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(r - d * 0.17, r - d * 0.2, d * 0.07, 0, Math.PI * 2);
  g.fill();
  return c;
}

function makeShadow(radius) {
  const d = Math.ceil(radius * 2.6 * DPR);
  const c = document.createElement('canvas');
  c.width = d;
  c.height = d;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.4)');
  grad.addColorStop(0.7, 'rgba(0, 0, 0, 0.16)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, d, d);
  return c;
}

function buildSprites() {
  sprites = [CUE, ...SOLIDS, ...SOLIDS, BLACK].map((hex) => ballSprite(hex, R));
  shadowSprite = makeShadow(R);
}

function roundRectPath(g, x, y, rw, rh, rr) {
  g.beginPath();
  g.roundRect(x, y, rw, rh, rr);
}

function buildStatic() {
  if (w < 4) return;
  staticLayer = document.createElement('canvas');
  staticLayer.width = Math.round(w * DPR);
  staticLayer.height = Math.round(h * DPR);
  const g = staticLayer.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#0a0e0b';
  g.fillRect(0, 0, w, h);

  // Rails
  roundRectPath(g, inset, inset, w - inset * 2, h - inset * 2, 20);
  g.fillStyle = '#2b1d12';
  g.fill();
  g.strokeStyle = 'rgba(255, 235, 200, 0.14)';
  g.lineWidth = 2;
  g.stroke();
  roundRectPath(g, inset + 3, inset + 3, w - inset * 2 - 6, h - inset * 2 - 6, 17);
  g.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  g.lineWidth = 3;
  g.stroke();

  // Felt
  roundRectPath(g, felt.x, felt.y, felt.w, felt.h, 10);
  g.fillStyle = '#145239';
  g.fill();
  g.save();
  roundRectPath(g, felt.x, felt.y, felt.w, felt.h, 10);
  g.clip();
  const sheen = g.createRadialGradient(felt.x + felt.w / 2, felt.y + felt.h / 2, 0, felt.x + felt.w / 2, felt.y + felt.h / 2, Math.max(felt.w, felt.h) * 0.72);
  sheen.addColorStop(0, 'rgba(255, 255, 240, 0.09)');
  sheen.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
  g.fillStyle = sheen;
  g.fillRect(felt.x, felt.y, felt.w, felt.h);
  if (noiseImg.complete && noiseImg.naturalWidth > 0) {
    g.globalAlpha = 0.07;
    g.fillStyle = g.createPattern(noiseImg, 'repeat');
    g.fillRect(felt.x, felt.y, felt.w, felt.h);
    g.globalAlpha = 1;
  }
  // Baulk line and spots
  const baulkX = felt.x + felt.w * 0.25;
  g.strokeStyle = 'rgba(240, 236, 220, 0.12)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(baulkX, felt.y);
  g.lineTo(baulkX, felt.y + felt.h);
  g.stroke();
  g.fillStyle = 'rgba(240, 236, 220, 0.2)';
  for (const spotX of [baulkX, felt.x + felt.w * 0.72]) {
    g.beginPath();
    g.arc(spotX, felt.y + felt.h / 2, 2.6, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // Diamond sights on the rails
  g.fillStyle = 'rgba(240, 232, 214, 0.55)';
  const midTop = inset + rail / 2;
  const diamond = (x, y) => {
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI / 4);
    g.fillRect(-2.6, -2.6, 5.2, 5.2);
    g.restore();
  };
  for (const fx of [0.125, 0.25, 0.375, 0.625, 0.75, 0.875]) {
    diamond(inset + (w - inset * 2) * fx, midTop);
    diamond(inset + (w - inset * 2) * fx, h - midTop);
  }
  const midSide = inset + rail / 2;
  for (const fy of [0.25, 0.5, 0.75]) {
    diamond(midSide, inset + (h - inset * 2) * fy);
    diamond(w - midSide, inset + (h - inset * 2) * fy);
  }
}

// --- State ------------------------------------------------------------------------------------
const balls = [];
const rings = [];
let ringCursor = 0;
let hits = 0;
let wallHits = 0;

function spawnRing(x, y, color, strength) {
  const ring = rings[ringCursor];
  ringCursor = (ringCursor + 1) % RING_POOL;
  ring.x = x;
  ring.y = y;
  ring.t = 0;
  ring.color = color;
  ring.strength = strength;
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(w / 1280, h / 720)));
  R = RADIUS * unit;
  inset = 22 * unit;
  rail = 26 * unit;
  felt.x = inset + rail;
  felt.y = inset + rail;
  felt.w = w - (inset + rail) * 2;
  felt.h = h - (inset + rail) * 2;
  buildSprites();
  buildStatic();
  if (balls.length === 0) rack();
  else for (const b of balls) b.sprite = sprites[SPRITE_ORDER.indexOf(b.color)];
}

const SPRITE_ORDER = [CUE, ...SOLIDS, ...SOLIDS, BLACK];

function rack() {
  balls.length = 0;
  const cx0 = felt.x + felt.w * 0.22;
  const cy0 = felt.y + felt.h / 2;
  const apexX = felt.x + felt.w * 0.72;
  const apexY = cy0;
  // Rack colours: both of each solid, the black in the middle of the third row.
  const order = [];
  for (let i = 0; i < 7; i++) order.push(SOLIDS[i], SOLIDS[i]);
  order.splice(4, 0, BLACK);
  let oi = 0;
  for (let row = 0; row < 5; row++) {
    for (let k = 0; k <= row; k++) {
      const color = order[oi++];
      balls.push({
        x: apexX + row * R * 1.78,
        y: apexY + (k - row / 2) * (R * 2.06),
        vx: 0,
        vy: 0,
        sprite: sprites[SPRITE_ORDER.indexOf(color)],
        color,
      });
    }
  }
  const angle = Math.atan2(apexY - cy0, apexX - cx0) + (rand() - 0.5) * 0.03;
  balls.unshift({
    x: cx0,
    y: cy0,
    vx: Math.cos(angle) * BREAK_SPEED * unit,
    vy: Math.sin(angle) * BREAK_SPEED * unit,
    sprite: sprites[0],
    color: CUE,
  });
  for (let i = 0; i < RING_POOL; i++) rings.push({ x: 0, y: 0, t: 2, color: '#fff', strength: 0 });
  for (let i = 0; i < Math.round(WARM_SECONDS / DT); i++) substep();
}

function substep() {
  const n = balls.length;
  for (let i = 0; i < n; i++) {
    const b = balls[i];
    b.x += b.vx * DT;
    b.y += b.vy * DT;
  }
  // Cushions
  for (let i = 0; i < n; i++) {
    const b = balls[i];
    if (b.x < felt.x + R) {
      b.x = felt.x + R;
      if (b.vx < 0) {
        if (-b.vx > 40) {
          wallHits++;
          spawnRing(felt.x, b.y, '#e8dfc8', Math.min(1, -b.vx / 420));
        }
        b.vx = -b.vx * RESTITUTION;
      }
    }
    if (b.x > felt.x + felt.w - R) {
      b.x = felt.x + felt.w - R;
      if (b.vx > 0) {
        if (b.vx > 40) {
          wallHits++;
          spawnRing(felt.x + felt.w, b.y, '#e8dfc8', Math.min(1, b.vx / 420));
        }
        b.vx = -b.vx * RESTITUTION;
      }
    }
    if (b.y < felt.y + R) {
      b.y = felt.y + R;
      if (b.vy < 0) {
        if (-b.vy > 40) {
          wallHits++;
          spawnRing(b.x, felt.y, '#e8dfc8', Math.min(1, -b.vy / 420));
        }
        b.vy = -b.vy * RESTITUTION;
      }
    }
    if (b.y > felt.y + felt.h - R) {
      b.y = felt.y + felt.h - R;
      if (b.vy > 0) {
        if (b.vy > 40) {
          wallHits++;
          spawnRing(b.x, felt.y + felt.h, '#e8dfc8', Math.min(1, b.vy / 420));
        }
        b.vy = -b.vy * RESTITUTION;
      }
    }
  }
  // Ball-ball: equal masses exchange normal velocity components.
  for (let i = 0; i < n; i++) {
    const a = balls[i];
    for (let j = i + 1; j < n; j++) {
      const b = balls[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R * 4 || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const overlap = R * 2 - d;
      a.x -= nx * overlap * 0.5;
      a.y -= ny * overlap * 0.5;
      b.x += nx * overlap * 0.5;
      b.y += ny * overlap * 0.5;
      const van = a.vx * nx + a.vy * ny;
      const vbn = b.vx * nx + b.vy * ny;
      const approach = van - vbn;
      if (approach <= 0) continue;
      // Equal masses: the impulse exchanges the normal components, scaled by restitution.
      const swap = approach * ((1 + RESTITUTION) / 2);
      a.vx -= nx * swap;
      a.vy -= ny * swap;
      b.vx += nx * swap;
      b.vy += ny * swap;
      const impact = approach;
      if (impact > RING_MIN_SPEED) {
        hits++;
        spawnRing(a.x + nx * R, a.y + ny * R, impact > 0 && Math.abs(a.vx) + Math.abs(a.vy) > Math.abs(b.vx) + Math.abs(b.vy) ? a.color : b.color, Math.min(1, impact / 460));
      }
    }
  }
}

function render(dtWall) {
  ctx.drawImage(staticLayer, 0, 0, w, h);

  // Speed floor keeps the table alive forever.
  let speedSum = 0;
  for (const b of balls) {
    const sp = Math.hypot(b.vx, b.vy);
    speedSum += sp;
    if (sp > 1 && sp < SPEED_MIN * unit) {
      const k = 1 + FLOOR_ASSIST * dtWall;
      b.vx *= k;
      b.vy *= k;
    }
  }

  // Spark rings
  ctx.globalCompositeOperation = 'lighter';
  for (const ring of rings) {
    if (ring.t >= RING_LIFE) continue;
    ring.t += dtWall;
    const k = Math.min(1, ring.t / RING_LIFE);
    const fade = 1 - k;
    ctx.globalAlpha = 0.85 * fade * (0.4 + 0.6 * ring.strength);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1 + 2.6 * fade;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, R * (1.1 + 2.8 * k), 0, Math.PI * 2);
    ctx.stroke();
    if (k < 0.4) {
      ctx.globalAlpha = 0.5 * (1 - k / 0.4);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, R * 0.8 * (1 - k / 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Shadows, then balls.
  const sw = R * 2.6;
  for (const b of balls) {
    ctx.drawImage(shadowSprite, b.x - sw / 2 + R * 0.16, b.y - sw / 2 + R * 0.34, sw, sw);
  }
  const d = R * 2;
  for (const b of balls) {
    ctx.drawImage(b.sprite, b.x - R, b.y - R, d, d);
  }

  hitsEl.textContent = String(hits).padStart(3, '0');
  wallsEl.textContent = String(wallHits).padStart(3, '0');
  speedEl.textContent = String(Math.round(speedSum / balls.length)).padStart(3, '0');
}

layout();
render(0);

let last = performance.now();
function frame(now) {
  const dtWall = Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
  last = now;
  let steps = Math.ceil(dtWall / DT);
  const maxSteps = Math.ceil(MAX_DT / DT);
  if (steps > maxSteps) steps = maxSteps;
  if (steps < 1) steps = 1;
  for (let s = 0; s < steps; s++) substep();
  render(dtWall);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
