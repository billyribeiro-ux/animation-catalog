/**
 * Ant pheromone forage. A click scatters sugar grains; ants that smell a grain within
 * sensing range claim it, haul it home to the nest, and stamp pheromone onto a coarse grid
 * on the way back. The grid decays every frame, and wandering ants steer uphill along its
 * gradient, so a route to fresh food becomes a visible, fading highway the colony follows.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ANT_COUNT = 90;
const ANT_SPEED = 75; // px/s while wandering
const CARRY_SPEED = 96; // px/s while hauling or seeking
const TURN_RATE = 6.5; // max steering, rad/s
const SENSE_RADIUS = 190; // how far an ant smells a loose grain
const GRAINS_PER_CLICK = 12;
const PHER_GAIN = 1.6; // pheromone stamped per second by a carrying ant
const PHER_DECAY = 0.45; // share of the trail that fades each second
const CELL = 14; // pheromone grid cell size, px
const NEST = { xF: 0.14, yF: 0.56 }; // nest position as a fraction of the plot
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const storedEl = document.querySelector('[data-stored]');
const haulingEl = document.querySelector('[data-hauling]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let gw = 1;
let gh = 1;
let grid = new Float32Array(1);
const phOff = document.createElement('canvas');
const phCtx = phOff.getContext('2d');
let phImg = null;
const bg = document.createElement('canvas');
const bgCtx = bg.getContext('2d');
const nest = { x: 0, y: 0 };

const ants = [];
const grains = [];
let stored = 0;
let lastStoredShown = -1;
let lastHaulingShown = -1;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  nest.x = W * NEST.xF;
  nest.y = H * NEST.yF;
  gw = Math.ceil(W / CELL);
  gh = Math.ceil(H / CELL);
  grid = new Float32Array(gw * gh);
  phOff.width = gw;
  phOff.height = gh;
  phImg = phCtx.createImageData(gw, gh);
  paintBackground();
}

function paintBackground() {
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bgCtx;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#ece3cf';
  g.fillRect(0, 0, W, H);
  let seed = 9;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.fillStyle = 'rgba(122, 96, 60, 0.15)';
  for (let i = 0; i < 280; i++) {
    g.beginPath();
    g.arc(rnd() * W, rnd() * H, 0.6 + rnd() * 1.9, 0, Math.PI * 2);
    g.fill();
  }
  // survey rows, like a cultivated plot
  g.strokeStyle = 'rgba(122, 96, 60, 0.1)';
  g.lineWidth = 1;
  for (let y = 90; y < H - 60; y += 64) {
    g.beginPath();
    g.moveTo(30, y + ((y / 64) % 3) * 5);
    g.lineTo(W - 30, y - ((y / 64) % 2) * 5);
    g.stroke();
  }
  // the nest mound
  g.fillStyle = 'rgba(90, 66, 38, 0.28)';
  g.beginPath();
  g.ellipse(nest.x, nest.y + 10, 56, 27, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(70, 50, 28, 0.5)';
  g.beginPath();
  g.ellipse(nest.x, nest.y, 34, 16, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2c2013';
  g.beginPath();
  g.ellipse(nest.x, nest.y + 2, 10, 5, 0, 0, Math.PI * 2);
  g.fill();
}

function spawnAnt() {
  return {
    x: W * (0.18 + Math.random() * 0.72),
    y: H * (0.2 + Math.random() * 0.6),
    ang: Math.random() * Math.PI * 2,
    phase: Math.random() * Math.PI * 2,
    carrying: false,
    target: null,
    trailBoost: 0,
  };
}

function pherAt(x, y) {
  const cx = Math.min(gw - 1, Math.max(0, (x / CELL) | 0));
  const cy = Math.min(gh - 1, Math.max(0, (y / CELL) | 0));
  return grid[cy * gw + cx];
}

function stamp(x, y, amt) {
  const cx = Math.min(gw - 1, Math.max(0, (x / CELL) | 0));
  const cy = Math.min(gh - 1, Math.max(0, (y / CELL) | 0));
  const i = cy * gw + cx;
  grid[i] = Math.min(1.5, grid[i] + amt);
}

function turnToward(a, tx, ty, rate, dt) {
  const desired = Math.atan2(ty - a.y, tx - a.x);
  let d = desired - a.ang;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  a.ang += Math.max(-rate * dt, Math.min(rate * dt, d));
}

function dropCrumbs(cx, cy) {
  for (let i = 0; i < GRAINS_PER_CLICK; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 42;
    grains.push({
      x: Math.min(W - 16, Math.max(16, cx + Math.cos(a) * r)),
      y: Math.min(H - 16, Math.max(16, cy + Math.sin(a) * r)),
      vx: Math.cos(a) * 60 * Math.random(),
      vy: Math.sin(a) * 60 * Math.random(),
      taken: false,
      claimed: false,
      phase: Math.random() * Math.PI * 2,
    });
  }
  while (grains.length > 140) {
    grains[0].taken = true;
    grains.shift();
  }
}

function stepAnt(a, dt) {
  let speed = ANT_SPEED;
  if (a.carrying) {
    speed = CARRY_SPEED;
    turnToward(a, nest.x, nest.y, TURN_RATE * 0.85, dt);
    stamp(a.x, a.y, PHER_GAIN * dt);
    const dx = nest.x - a.x;
    const dy = nest.y - a.y;
    if (dx * dx + dy * dy < 20 * 20) {
      a.carrying = false;
      a.trailBoost = 3.2;
      stored++;
    }
  } else {
    if (a.target && a.target.taken) a.target = null;
    if (!a.target) {
      let best = null;
      let bd = SENSE_RADIUS * SENSE_RADIUS;
      for (const g of grains) {
        if (g.taken || g.claimed) continue;
        const dx = g.x - a.x;
        const dy = g.y - a.y;
        const dd = dx * dx + dy * dy;
        if (dd < bd) {
          bd = dd;
          best = g;
        }
      }
      if (best) {
        best.claimed = true;
        a.target = best;
      }
    }
    if (a.target) {
      speed = CARRY_SPEED * 0.9;
      turnToward(a, a.target.x, a.target.y, TURN_RATE, dt);
      const dx = a.target.x - a.x;
      const dy = a.target.y - a.y;
      if (dx * dx + dy * dy < 8 * 8) {
        a.target.taken = true;
        a.target = null;
        a.carrying = true;
      }
    } else {
      const boost = a.trailBoost > 0 ? 1 : 0.4;
      a.trailBoost -= dt;
      const pr = 26;
      const lx = pherAt(a.x + Math.cos(a.ang - 0.7) * pr, a.y + Math.sin(a.ang - 0.7) * pr);
      const rx = pherAt(a.x + Math.cos(a.ang + 0.7) * pr, a.y + Math.sin(a.ang + 0.7) * pr);
      a.ang += (rx - lx) * 5 * boost * dt;
      a.ang += (Math.random() - 0.5) * 3.6 * dt;
    }
  }
  const m = 28;
  if (a.x < m || a.x > W - m || a.y < m || a.y > H - m) {
    turnToward(a, W / 2, H / 2, TURN_RATE * 1.4, dt);
    a.x = Math.min(W - m, Math.max(m, a.x));
    a.y = Math.min(H - m, Math.max(m, a.y));
  }
  a.x += Math.cos(a.ang) * speed * dt;
  a.y += Math.sin(a.ang) * speed * dt;
}

function drawAnt(a, t) {
  const wig = Math.sin(t * 24 + a.phase);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.ang);
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 0.9;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const sw = i === 0 ? wig : -wig;
    ctx.moveTo(i * 1.7, 0);
    ctx.lineTo(i * 1.7 + sw * 1.4, -3.4);
    ctx.moveTo(i * 1.7, 0);
    ctx.lineTo(i * 1.7 - sw * 1.4, 3.4);
  }
  ctx.moveTo(3.4, -0.6);
  ctx.lineTo(5.7, -2.2 + wig * 0.6);
  ctx.moveTo(3.4, 0.6);
  ctx.lineTo(5.7, 2.2 - wig * 0.6);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#2e2113';
  ctx.beginPath();
  ctx.arc(-3.4, 0, 2.0, 0, Math.PI * 2);
  ctx.arc(0, 0, 1.35, 0, Math.PI * 2);
  ctx.arc(2.8, 0, 1.15, 0, Math.PI * 2);
  ctx.fill();
  if (a.carrying) {
    ctx.fillStyle = '#fff0cd';
    ctx.beginPath();
    ctx.arc(7.4, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  const data = phImg.data;
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    const j = i * 4;
    data[j] = 34;
    data[j + 1] = 164;
    data[j + 2] = 148;
    data[j + 3] = v > 0.02 ? Math.min(190, v * 165) : 0;
  }
  phCtx.putImageData(phImg, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(phOff, 0, 0, W, H);
  for (const g of grains) {
    if (g.taken) continue;
    const tw = 0.7 + 0.3 * Math.sin(t * 3 + g.phase);
    ctx.globalAlpha = 0.4 * tw;
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff6df';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of ants) drawAnt(a, t);
}

stage.addEventListener('pointerdown', (e) => {
  const r = stage.getBoundingClientRect();
  dropCrumbs(e.clientX - r.left, e.clientY - r.top);
});

window.addEventListener('resize', layout);
layout();
for (let i = 0; i < ANT_COUNT; i++) ants.push(spawnAnt());
dropCrumbs(W * 0.6, H * 0.55); // a starter pile so trails are already forming on arrival

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const decay = Math.exp(-PHER_DECAY * dt);
  for (let i = 0; i < grid.length; i++) grid[i] *= decay;
  for (const g of grains) {
    if (g.taken) continue;
    g.x = Math.min(W - 10, Math.max(10, g.x + g.vx * dt));
    g.y = Math.min(H - 10, Math.max(10, g.y + g.vy * dt));
    g.vx *= Math.exp(-6 * dt);
    g.vy *= Math.exp(-6 * dt);
  }
  let hauling = 0;
  for (const a of ants) {
    stepAnt(a, dt);
    if (a.carrying) hauling++;
  }
  render(now / 1000);
  if (stored !== lastStoredShown) {
    storedEl.textContent = String(stored).padStart(3, '0');
    lastStoredShown = stored;
  }
  if (hauling !== lastHaulingShown) {
    haulingEl.textContent = String(hauling).padStart(2, '0');
    lastHaulingShown = hauling;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
