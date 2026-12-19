/**
 * Marbles: flick the taw, spoil the ring.
 *
 * A top-down packed-dirt board with a chalk ring and nine cat's-eye marbles. The glass taw
 * follows the pointer one to one while it is pressed, sweeping collisions along the drag
 * segment (so fast pointer jumps cannot tunnel through a marble). Struck marbles take an
 * impulse along the contact normal and roll out over the chalk with dirt friction, dust
 * puffs and skid marks; the spoils and the shooter's own position are counted live.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASIS_W = 1280; // design space width, scaled to fit the viewport
const BASIS_H = 720; // design space height
const RING = { x: 760, y: 445, r: 230 };
const TAW_R = 20; // shooter radius, design px
const MARBLE_R = 15; // marble radius, design px
const TAW_START = { x: 760, y: 595 }; // knuckle-down seat at the south chalk
const FRICTION = 1.1; // per-second exponential dirt friction
const OUTSIDE_K = 2.6; // extra per-second friction once a marble is out over the chalk
const EXIT_V0 = 900; // base exit speed of a struck marble, px/s
const EXIT_JITTER = 90; // random extra exit speed
const TANGENT_MIX = 0.3; // share of tangential scatter on a hit
const REHIT_SCALE = 0.5; // impulses weaken for a marble struck twice
const DUST_LIFE = 2.4; // seconds a dirt puff hangs
const SKID_LIFE = 6; // seconds a skid mark survives
const BOARD = { x0: 26, y0: 26, x1: 1254, y1: 694 }; // marbles bounce inside this frame
const PANEL = { x1: 496, y1: 486 }; // the copy card's bumper (keep clear)
const AIM_FADE = 80; // px of travel over which the chalk aim line fades
// ---------------------------------------------------------------------------------------------

const MARBLE_OFFSETS = [
  [0, -131], [-27, -89], [29, -83], [-13, -37], [15, -29],
  [-25, 4], [23, 12], [-4, 54], [9, 94],
];
const MARBLE_TONES = [
  ['#3f8f88', '#1e4f4c'],
  ['#c08a45', '#7a4c1d'],
  ['#5d7d9e', '#31465e'],
  ['#a45862', '#61292f'],
  ['#3f8f88', '#1e4f4c'],
  ['#c08a45', '#7a4c1d'],
  ['#5d7d9e', '#31465e'],
  ['#a45862', '#61292f'],
  ['#3f8f88', '#1e4f4c'],
];

const boardEl = document.querySelector('.board');
const hitEl = document.querySelector('[data-hit]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const spoilsEl = document.querySelector('[data-spoils]');
const shooterEl = document.querySelector('[data-shooter]');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let width = 1;
let height = 1;
let scaleU = 1;
let offX = 0;
let offY = 0;
let dpr = 1;
let ground = null; // offscreen packed-dirt texture

function layout() {
  width = Math.max(1, boardEl.clientWidth);
  height = Math.max(1, boardEl.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scaleU = Math.min(width / BASIS_W, height / BASIS_H);
  offX = (width - BASIS_W * scaleU) / 2;
  offY = (height - BASIS_H * scaleU) / 2;
  buildGround();
}
window.addEventListener('resize', layout);

function buildGround() {
  ground = document.createElement('canvas');
  ground.width = Math.max(1, Math.round(width * dpr));
  ground.height = Math.max(1, Math.round(height * dpr));
  const g = ground.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#a5825a';
  g.fillRect(0, 0, width, height);
  // large soft patches
  for (let i = 0; i < 9; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 90 + Math.random() * 240;
    const tint = Math.random() > 0.5 ? 'rgba(140,106,66,0.16)' : 'rgba(178,146,104,0.16)';
    const grad = g.createRadialGradient(x, y, 4, x, y, r);
    grad.addColorStop(0, tint);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // speckles
  const n = Math.round((width * height) / 900);
  for (let i = 0; i < n; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const dark = Math.random() > 0.45;
    g.fillStyle = dark ? 'rgba(84,58,32,0.24)' : 'rgba(224,196,150,0.22)';
    g.beginPath();
    g.arc(x, y, 0.7 + Math.random() * 1.7, 0, Math.PI * 2);
    g.fill();
  }
  // pebbles and scuffs
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    g.fillStyle = 'rgba(96,68,40,0.4)';
    g.beginPath();
    g.ellipse(x, y, 2.4 + Math.random() * 3.6, 1.6 + Math.random() * 2.4, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(226,202,160,0.35)';
    g.beginPath();
    g.ellipse(x - 1, y - 1.4, 1.2, 0.8, 0, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    g.strokeStyle = 'rgba(96,68,40,0.14)';
    g.lineWidth = 2 + Math.random() * 3;
    g.beginPath();
    g.arc(x, y, 24 + Math.random() * 60, Math.random() * 6, Math.random() * 6 + 1.4);
    g.stroke();
  }
  // chalk tally marks, well clear of the ring
  g.strokeStyle = 'rgba(250,246,234,0.34)';
  g.lineWidth = 2.5;
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(1082 + i * 9, 654);
    g.lineTo(1076 + i * 9, 684);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(1068, 684);
  g.lineTo(1118, 652);
  g.stroke();
  // vignette
  const v = g.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.42, width / 2, height / 2, Math.max(width, height) * 0.75);
  v.addColorStop(0, 'rgba(60,38,16,0)');
  v.addColorStop(1, 'rgba(60,38,16,0.3)');
  g.fillStyle = v;
  g.fillRect(0, 0, width, height);
}
layout();

// --- World ------------------------------------------------------------------------------------
const marbles = MARBLE_OFFSETS.map(([dx, dy], i) => ({
  x: RING.x + dx,
  y: RING.y + dy,
  vx: 0,
  vy: 0,
  hits: 0,
  tone: MARBLE_TONES[i],
}));
const taw = { x: TAW_START.x, y: TAW_START.y };
const tawPrev = { x: taw.x, y: taw.y };
let dragging = false;
let press = { x: 0, y: 0 };
let dragDist = 0; // total pointer travel while pressed
let travelSinceDust = 0;

const puffs = []; // { x, y, r, life }
const skids = []; // { x1, y1, x2, y2, w, life, max, dark }

function toDesign(e) {
  return { x: (e.clientX - offX) / scaleU, y: (e.clientY - offY) / scaleU };
}

function onDown(e) {
  const p = toDesign(e);
  if (Math.hypot(p.x - taw.x, p.y - taw.y) > 120) return;
  dragging = true;
  press = { x: p.x, y: p.y };
}
function onMove(e) {
  if (!dragging) return;
  const p = toDesign(e);
  const nx = clamp(TAW_START.x + (p.x - press.x), BOARD.x0 + TAW_R, BOARD.x1 - TAW_R);
  const ny = clamp(TAW_START.y + (p.y - press.y), BOARD.y0 + TAW_R, BOARD.y1 - TAW_R);
  tawPrev.x = taw.x;
  tawPrev.y = taw.y;
  dragDist += Math.hypot(nx - taw.x, ny - taw.y);
  const step = Math.hypot(nx - taw.x, ny - taw.y);
  travelSinceDust += step;
  taw.x = nx;
  taw.y = ny;
  if (step > 0.5) {
    skids.push({ x1: tawPrev.x, y1: tawPrev.y, x2: taw.x, y2: taw.y, w: TAW_R * 1.15, life: 0, max: SKID_LIFE, dark: 0.1 });
    if (skids.length > 420) skids.splice(0, skids.length - 420);
  }
  while (travelSinceDust > 30) {
    travelSinceDust -= 30;
    spawnPuff((tawPrev.x + taw.x) / 2, (tawPrev.y + taw.y) / 2 + TAW_R * 0.5, 2);
  }
}
function onUp() {
  dragging = false;
}
boardEl.addEventListener('pointerdown', onDown);
hitEl.addEventListener('pointerdown', onDown);
window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);

function spawnPuff(x, y, n) {
  for (let i = 0; i < n; i++) {
    if (puffs.length > 150) puffs.shift();
    puffs.push({
      x: x + (Math.random() - 0.5) * 22,
      y: y + (Math.random() - 0.5) * 14,
      r: 7 + Math.random() * 7,
      life: 0,
    });
  }
}

function hitMarble(m, cx, cy) {
  let nx = m.x - cx;
  let ny = m.y - cy;
  const d = Math.max(1, Math.hypot(nx, ny));
  nx /= d;
  ny /= d;
  // small tangential scatter
  const jx = -ny * (Math.random() - 0.5) * 2 * TANGENT_MIX;
  const jy = nx * (Math.random() - 0.5) * 2 * TANGENT_MIX;
  const v0 = EXIT_V0 + Math.random() * EXIT_JITTER;
  const scale = m.hits > 0 ? REHIT_SCALE : 1;
  m.hits += 1;
  m.vx = (nx + jx) * v0 * scale;
  m.vy = (ny + jy) * v0 * scale - 26 * scale;
  spawnPuff(m.x, m.y, 4);
  skids.push({ x1: m.x, y1: m.y, x2: m.x + m.vx * 0.06, y2: m.y + m.vy * 0.06, w: 6, life: 0, max: SKID_LIFE, dark: 0.16 });
}

// swept collision: closest distance from a marble to the segment the taw just travelled
function collide() {
  const sx = tawPrev.x, sy = tawPrev.y;
  const ex = taw.x, ey = taw.y;
  const dx = ex - sx, dy = ey - sy;
  const len2 = dx * dx + dy * dy;
  for (const m of marbles) {
    let t = 0;
    if (len2 > 0.0001) {
      t = clamp(((m.x - sx) * dx + (m.y - sy) * dy) / len2, 0, 1);
    }
    const cx = sx + dx * t;
    const cy = sy + dy * t;
    const d = Math.hypot(m.x - cx, m.y - cy);
    if (d < TAW_R + MARBLE_R) {
      // separate the marble out along the contact normal
      let nx = m.x - cx;
      let ny = m.y - cy;
      const nd = Math.max(1, Math.hypot(nx, ny));
      nx /= nd;
      ny /= nd;
      const rr = TAW_R + MARBLE_R + 0.5;
      m.x = cx + nx * rr;
      m.y = cy + ny * rr;
      hitMarble(m, cx, cy);
    }
  }
}

function stepPhysics(dt) {
  for (const m of marbles) {
    const out = Math.hypot(m.x - RING.x, m.y - RING.y) > RING.r + MARBLE_R;
    const decay = Math.exp(-(out ? FRICTION + OUTSIDE_K : FRICTION) * dt);
    m.vx *= decay;
    m.vy *= decay;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (m.vx * m.vx + m.vy * m.vy < 36) { m.vx = 0; m.vy = 0; }
    // frame edges
    if (m.x < BOARD.x0 + MARBLE_R) { m.x = BOARD.x0 + MARBLE_R; m.vx = Math.abs(m.vx) * 0.45; }
    if (m.x > BOARD.x1 - MARBLE_R) { m.x = BOARD.x1 - MARBLE_R; m.vx = -Math.abs(m.vx) * 0.45; }
    if (m.y < BOARD.y0 + MARBLE_R) { m.y = BOARD.y0 + MARBLE_R; m.vy = Math.abs(m.vy) * 0.45; }
    if (m.y > BOARD.y1 - MARBLE_R) { m.y = BOARD.y1 - MARBLE_R; m.vy = -Math.abs(m.vy) * 0.45; }
    // copy card bumper
    if (m.x < PANEL.x1 + MARBLE_R && m.y < PANEL.y1 + MARBLE_R) {
      m.x = PANEL.x1 + MARBLE_R;
      m.vx = Math.abs(m.vx) * 0.45;
    }
  }
  // gentle marble-marble separation so spoils pool without interpenetrating
  for (let i = 0; i < marbles.length; i++) {
    for (let j = i + 1; j < marbles.length; j++) {
      const a = marbles[i];
      const b = marbles[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = MARBLE_R * 2;
      if (d > 0.001 && d < min) {
        const push = (min - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }
}

// --- Drawing ----------------------------------------------------------------------------------
let ringWobble = null;
function ringPath(r) {
  if (!ringWobble) {
    ringWobble = [];
    for (let i = 0; i <= 90; i++) ringWobble.push((Math.random() - 0.5) * 3.2);
  }
  ctx.beginPath();
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const rr = r + ringWobble[i];
    const x = RING.x + Math.cos(a) * rr;
    const y = RING.y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

function drawGlass(x, y, r, tone, big) {
  ctx.save();
  ctx.translate(x, y);
  // shadow
  ctx.fillStyle = 'rgba(52,32,12,0.3)';
  ctx.beginPath();
  ctx.ellipse(4, 6, r * 1.02, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  grad.addColorStop(0, tone[0]);
  grad.addColorStop(0.75, tone[1]);
  grad.addColorStop(1, 'rgba(20,26,28,0.9)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // cat's-eye band
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = big ? 3.4 : 2.4;
  ctx.beginPath();
  ctx.arc(-r * 0.12, r * 0.1, r * 0.62, Math.PI * 0.25, Math.PI * 1.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = big ? 2 : 1.4;
  ctx.beginPath();
  ctx.arc(r * 0.08, -r * 0.05, r * 0.5, Math.PI * 1.2, Math.PI * 1.9);
  ctx.stroke();
  // highlight
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(-r * 0.38, -r * 0.42, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.arc(r * 0.34, r * 0.34, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw(nowMs, dt) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(ground, 0, 0, width, height);
  ctx.restore();

  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);

  // skid marks under everything
  for (let i = skids.length - 1; i >= 0; i--) {
    const s = skids[i];
    s.life += dt;
    if (s.life > s.max) { skids.splice(i, 1); continue; }
    const k = 1 - s.life / s.max;
    ctx.strokeStyle = `rgba(70,44,20,${s.dark * k})`;
    ctx.lineWidth = s.w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }

  // chalk ring
  ctx.strokeStyle = 'rgba(250,246,234,0.85)';
  ctx.lineWidth = 3.2;
  ringPath(RING.r);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(250,246,234,0.4)';
  ctx.lineWidth = 1.6;
  ringPath(RING.r - 9);
  ctx.stroke();
  // scuffed inner streaks
  ctx.strokeStyle = 'rgba(250,246,234,0.22)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(RING.x, RING.y, RING.r - 4, a, a + 0.28);
    ctx.stroke();
  }

  // chalk aim line from the seat through the heart of the ring
  const aimK = clamp(1 - dragDist / AIM_FADE, 0, 1);
  if (aimK > 0.01) {
    ctx.save();
    ctx.globalAlpha = aimK;
    ctx.strokeStyle = 'rgba(250,246,234,0.85)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(TAW_START.x, TAW_START.y - TAW_R - 6);
    ctx.lineTo(RING.x, RING.y - RING.r + 26);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrowhead
    ctx.beginPath();
    ctx.moveTo(RING.x, RING.y - RING.r + 26);
    ctx.lineTo(RING.x - 8, RING.y - RING.r + 44);
    ctx.lineTo(RING.x + 8, RING.y - RING.r + 44);
    ctx.closePath();
    ctx.fillStyle = 'rgba(250,246,234,0.85)';
    ctx.fill();
    // knuckle-down bracket
    ctx.strokeStyle = 'rgba(250,246,234,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(TAW_START.x, TAW_START.y, TAW_R + 13, Math.PI * 0.32, Math.PI * 0.68);
    ctx.stroke();
    ctx.restore();
  }

  // dust puffs
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.life += dt;
    if (p.life > DUST_LIFE) { puffs.splice(i, 1); continue; }
    const k = p.life / DUST_LIFE;
    p.r += 14 * dt;
    ctx.fillStyle = `rgba(112,80,46,${0.34 * (1 - k) * (1 - k) + 0.1 * (1 - k)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // marbles
  for (const m of marbles) drawGlass(m.x, m.y, MARBLE_R, m.tone, false);
  // shooter
  drawGlass(taw.x, taw.y, TAW_R, ['#57b3a6', '#175a54'], true);

  ctx.restore();

  // readouts (derived from what is drawn)
  const out = marbles.filter((m) => Math.hypot(m.x - RING.x, m.y - RING.y) > RING.r + MARBLE_R + 4).length;
  const spoils = `${out} / ${marbles.length}`;
  if (spoilsEl.textContent !== spoils) spoilsEl.textContent = spoils;
  const inside = Math.hypot(taw.x - RING.x, taw.y - RING.y) + TAW_R <= RING.r + 2;
  const shooter = inside ? 'in' : 'out';
  if (shooterEl.textContent !== shooter) shooterEl.textContent = shooter;
  shooterEl.classList.toggle('win', !inside);
}

// --- Frame loop (wall-clock substeps for the dirt friction) -----------------------------------
const hitAnchor = { x: TAW_START.x - 48, y: TAW_START.y - 48 };
function placeHit() {
  const x = TAW_START.x * scaleU + offX;
  const y = TAW_START.y * scaleU + offY;
  hitEl.style.left = `${x - 48}px`;
  hitEl.style.top = `${y - 48}px`;
}
placeHit();
window.addEventListener('resize', placeHit);

let lastT = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastT) / 1000);
  lastT = nowMs;
  const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    if (dragging) collide();
    stepPhysics(h);
  }
  draw(nowMs, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
