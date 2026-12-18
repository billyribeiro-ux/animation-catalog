/**
 * Twilight arcade bubble shooter. The cannon holds a frosted bead aimed up a hex field on a
 * preset line; firing floats it up to the cluster, it seats beside two of its own hue, the
 * trio bursts in a staggered chain, and the pendant beads left hanging on the popped pair
 * let go and rain off the field. A pointer over the field re-aims the cannon; the Loosed
 * button fires on the preset line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 45;            // nominal hex pitch; clamped to the field width
const FLIGHT_MS = 1150;     // muzzle-to-cluster travel of a fired bead
const SEALED_MS = 400;      // squash-ring hold between the seat and the first burst
const POP_MS = 300;         // one bead's burst
const POP_STAGGER = 120;    // gap between the trio's bursts
const GRAVITY = 900;        // px/s^2 on the raining orphans
const AIM_TARGET = [4, 4];  // the preset firing line seats beside this bead
const LOAD_ORDER = ['R', 'A', 'T', 'V'];
const ROWS = [
  'TTRRATVRATRRTVA',
  'ATVRATRATVRATR.',
  'ARRTAVRRTAVTRAV',
  'TVARTRATVRATVA.',
  'VT.RR..ATVRATVR',
  '..V...........',
  '.AT............',
];
const HUES = {
  R: { name: 'ROSE', core: '#f2739d', deep: '#a83b63', hi: '#ffdce6' },
  A: { name: 'AMBER', core: '#f5b545', deep: '#a86e17', hi: '#ffe9c2' },
  T: { name: 'TEAL', core: '#3fc9b0', deep: '#177a6d', hi: '#d7fff4' },
  V: { name: 'VIOLET', core: '#8f7bf0', deep: '#4d3aa8', hi: '#e6dfff' },
};
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-chip]');
const fireBtn = document.querySelector('[data-fire]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let W = 1;
let H = 1;
let fieldL = 0;
let fieldR = 0;
let railY = 0;
let floorY = 0;
let cell = 44;
let rowH = 40;
let muzzle = { x: 0, y: 0 };
let bg = null;

const grid = new Map();
const key = (r, c) => `${r}:${c}`;
ROWS.forEach((str, r) => {
  [...str].forEach((ch, c) => {
    if (ch !== '.') grid.set(key(r, c), { hue: ch, popAt: -1, fallAt: -1 });
  });
});

const cellX = (r, c) => fieldL + (c + (r % 2) * 0.5) * cell + cell / 2;
const cellY = (r) => railY + r * rowH + cell / 2;
const beadR = () => cell * 0.47;
const cols = (r) => (r % 2 ? 14 : 15);

function neighbors(r, c) {
  const list = [[r, c - 1], [r, c + 1]];
  if (r % 2 === 0) list.push([r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]);
  else list.push([r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]);
  return list.filter(([rr, cc]) => rr >= 0 && rr < ROWS.length + 2 && cc >= 0 && cc < cols(rr));
}

function makeSprite(hue) {
  const c = HUES[hue];
  const r = 48;
  const cv = document.createElement('canvas');
  cv.width = r * 2;
  cv.height = r * 2;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(r - r * 0.34, r - r * 0.38, r * 0.12, r, r, r * 0.98);
  grad.addColorStop(0, c.hi);
  grad.addColorStop(0.52, c.core);
  grad.addColorStop(1, c.deep);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(r, r, r * 0.96, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.62)';
  g.lineWidth = 2.4;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath();
  g.ellipse(r - r * 0.3, r - r * 0.36, r * 0.2, r * 0.12, -0.7, 0, TAU);
  g.fill();
  return cv;
}
const SPRITES = { R: makeSprite('R'), A: makeSprite('A'), T: makeSprite('T'), V: makeSprite('V') };

function drawBead(x, y, r, hue, alpha = 1, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.drawImage(SPRITES[hue], -r, -r, r * 2, r * 2);
  ctx.restore();
}

function buildBg() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, W * 0.3, H);
  sky.addColorStop(0, '#251a45');
  sky.addColorStop(0.55, '#191234');
  sky.addColorStop(1, '#0f0b20');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.fillStyle = '#e6dcff';
  for (let i = 0; i < 60; i++) {
    g.globalAlpha = 0.1 + rnd() * 0.45;
    g.beginPath();
    g.arc(W * (0.02 + rnd() * 0.96), H * (0.02 + rnd() * 0.6), 0.6 + rnd() * 1.3, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(255,255,255,0.045)';
  g.beginPath();
  g.roundRect(fieldL - 26, railY - 36, fieldR - fieldL + 52, floorY - railY + 62, 18);
  g.fill();
  g.fillStyle = 'rgba(214,200,255,0.3)';
  g.fillRect(fieldL - 12, railY - 12, fieldR - fieldL + 24, 3);
  g.fillStyle = 'rgba(214,200,255,0.16)';
  g.fillRect(fieldL - 12, floorY, fieldR - fieldL + 24, 2);
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(10,6,22,0)');
  vg.addColorStop(1, 'rgba(10,6,22,0.6)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fieldL = W * 0.4;
  fieldR = W * 0.965;
  railY = H * 0.13;
  floorY = H * 0.78;
  cell = Math.min(CELL, (fieldR - fieldL) / 16.2);
  rowH = cell * 0.9;
  muzzle = { x: fieldL + 7.5 * cell, y: H * 0.845 };
  buildBg();
  sim.aim = Math.atan2(cellY(AIM_TARGET[0]) - muzzle.y, cellX(AIM_TARGET[0], AIM_TARGET[1]) - muzzle.x);
}

// The shot: a parametric flight up the preset line, a seat beside the hit bead, then the
// scheduled chain — seal ring, staggered bursts, orphan flood, rain.
const sim = {
  phase: 'rest', // rest | flight | sealed | pop | rain | clear
  aim: -1.9,
  shots: 0,
  loaded: 0,
  shot: null,
  t0: 0,
  seatAt: 0,
  seatPos: null,
  popStart: 0,
  popList: [],
  floodAt: Infinity,
  flooded: false,
  ring: null,
  falling: [],
  pending: [],
  shards: [],
};

function fire() {
  if (sim.phase !== 'rest') return;
  const hue = LOAD_ORDER[sim.loaded];
  const ax = Math.cos(sim.aim);
  const ay = Math.sin(sim.aim);
  const from = { x: muzzle.x + ax * 54, y: muzzle.y + ay * 54 };
  const reach = Math.hypot(cellY(AIM_TARGET[0]) - muzzle.y, cellX(AIM_TARGET[0], AIM_TARGET[1]) - muzzle.x) + cell * 2;
  const shot = { hue, from, ax, ay, reach, uHit: 1, hitCell: null, seat: null, seatPos: null };
  const collide = beadR() * 1.8;
  for (let i = 1; i <= 480; i++) {
    const u = i / 480;
    const x = from.x + ax * reach * u;
    const y = from.y + ay * reach * u;
    let hit = null;
    for (const [k, b] of grid) {
      if (b.popAt >= 0 || b.fallAt >= 0) continue;
      const [r, c] = k.split(':').map(Number);
      const bx = cellX(r, c);
      const by = cellY(r);
      if ((x - bx) * (x - bx) + (y - by) * (y - by) < collide * collide) {
        hit = [r, c];
        break;
      }
    }
    if (hit) {
      shot.uHit = u;
      shot.hitCell = hit;
      break;
    }
  }
  if (shot.hitCell) {
    const x = from.x + ax * reach * shot.uHit;
    const y = from.y + ay * reach * shot.uHit;
    let best = null;
    let bestD = Infinity;
    for (const [r, c] of neighbors(shot.hitCell[0], shot.hitCell[1])) {
      if (grid.has(key(r, c))) continue;
      const d = (cellX(r, c) - x) * (cellX(r, c) - x) + (cellY(r) - y) * (cellY(r) - y);
      if (d < bestD) {
        bestD = d;
        best = [r, c];
      }
    }
    if (best) {
      shot.seat = best;
      shot.seatPos = { x: cellX(best[0], best[1]), y: cellY(best[0]) };
    }
  }
  sim.shot = shot;
  sim.shots++;
  sim.t0 = performance.now();
  sim.seatAt = shot.uHit * FLIGHT_MS;
  sim.popStart = sim.seatAt + SEALED_MS;
  sim.phase = 'flight';
  chip.textContent = `IN FLIGHT · ${HUES[hue].name}`;
}

function matchGroup(r, c) {
  const hue = grid.get(key(r, c)).hue;
  const seen = new Set([key(r, c)]);
  const stack = [[r, c]];
  const group = [];
  while (stack.length) {
    const [cr, cc] = stack.pop();
    group.push([cr, cc]);
    for (const [nr, nc] of neighbors(cr, cc)) {
      const k = key(nr, nc);
      const b = grid.get(k);
      if (b && !seen.has(k) && b.hue === hue && b.popAt < 0 && b.fallAt < 0) {
        seen.add(k);
        stack.push([nr, nc]);
      }
    }
  }
  return group;
}

function floodOrphans(now) {
  const seen = new Set();
  const stack = [];
  for (const [k, b] of grid) {
    const [r] = k.split(':').map(Number);
    if (r === 0 && b.popAt < 0 && b.fallAt < 0) {
      seen.add(k);
      stack.push(k);
    }
  }
  while (stack.length) {
    const [r, c] = stack.pop().split(':').map(Number);
    for (const [nr, nc] of neighbors(r, c)) {
      const k = key(nr, nc);
      const b = grid.get(k);
      if (b && !seen.has(k) && b.popAt < 0 && b.fallAt < 0) {
        seen.add(k);
        stack.push(k);
      }
    }
  }
  const orphans = [];
  for (const [k, b] of grid) {
    if (!seen.has(k) && b.popAt < 0 && b.fallAt < 0) orphans.push(k);
  }
  orphans.sort((a, b2) => {
    const [ra] = a.split(':').map(Number);
    const [rb] = b2.split(':').map(Number);
    return ra - rb;
  });
  orphans.forEach((k, i) => {
    grid.get(k).fallAt = now + i * 60;
  });
  if (orphans.length) {
    sim.phase = 'rain';
    chip.textContent = `ORPHANS ${orphans.length} · RAINING`;
  }
}

function spawnShards(x, y, hue, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    sim.shards.push({
      x,
      y,
      vx: Math.cos(a) * speed * (0.4 + Math.random() * 0.8),
      vy: Math.sin(a) * speed * (0.4 + Math.random() * 0.8) - speed * 0.5,
      life: 0.55,
      hue,
      r: 1.6 + Math.random() * 1.8,
    });
  }
}

function step(dt, now) {
  // scheduled chain
  if (sim.phase === 'flight' && now - sim.t0 >= sim.seatAt && sim.shot && sim.shot.seat) {
    grid.set(key(sim.shot.seat[0], sim.shot.seat[1]), { hue: sim.shot.hue, popAt: -1, fallAt: -1 });
    sim.seatPos = sim.shot.seatPos;
    sim.ring = { at: now, x: sim.shot.seatPos.x, y: sim.shot.seatPos.y };
    sim.phase = 'sealed';
    chip.textContent = 'SEALED · LINE OF THREE';
  }
  if (sim.phase === 'sealed' && now - sim.t0 >= sim.popStart) {
    const [r, c] = sim.shot.seat;
    const group = matchGroup(r, c);
    if (group.length >= 3) {
      const [sr, sc] = sim.shot.seat;
      const sx = cellX(sr, sc);
      const sy = cellY(sr);
      group.sort((a, b) => {
        const da = (cellX(a[0], a[1]) - sx) ** 2 + (cellY(a[0]) - sy) ** 2;
        const db = (cellX(b[0], b[1]) - sx) ** 2 + (cellY(b[0]) - sy) ** 2;
        return da - db;
      });
      sim.popList = group;
      group.forEach(([gr, gc], i) => {
        grid.get(key(gr, gc)).popAt = sim.popStart + i * POP_STAGGER;
      });
      sim.floodAt = sim.popStart + (group.length - 1) * POP_STAGGER + 60;
      sim.flooded = false;
      sim.phase = 'pop';
      chip.textContent = `POP ×${group.length}`;
    } else {
      sim.floodAt = now + 700;
      sim.flooded = true;
    }
  }
  if (sim.phase === 'pop' && !sim.flooded && now >= sim.floodAt) {
    sim.flooded = true;
    floodOrphans(now);
  }
  if ((sim.phase === 'pop' || sim.phase === 'rain') && now - sim.t0 > (sim.popStart || 0) + 1400) {
    sim.phase = 'clear';
    chip.textContent = 'CLEARED · RELOADING';
    window.setTimeout(() => {
      sim.loaded = (sim.loaded + 1) % LOAD_ORDER.length;
      sim.phase = 'rest';
      sim.shot = null;
      chip.textContent = `LOADED ${HUES[LOAD_ORDER[sim.loaded]].name} · SHOT 0${sim.shots}`;
    }, 520);
  }

  // bursts finishing: remove the bead, throw sparks
  for (const [k, b] of grid) {
    if (b.popAt >= 0 && now >= b.popAt + POP_MS) {
      const [r, c] = k.split(':').map(Number);
      spawnShards(cellX(r, c), cellY(r), b.hue, 6, 240);
      grid.delete(k);
    }
    if (b.fallAt >= 0 && now >= b.fallAt) {
      const [r, c] = k.split(':').map(Number);
      sim.falling.push({
        x: cellX(r, c),
        y: cellY(r),
        vx: (Math.random() - 0.5) * 36,
        vy: -30,
        rot: 0,
        vr: (Math.random() - 0.5) * 3,
        hue: b.hue,
      });
      grid.delete(k);
    }
  }

  // rain, in wall-clock substeps
  const sub = Math.max(1, Math.min(6, Math.ceil(dt / 0.02)));
  const h = dt / sub;
  for (let i = sim.falling.length - 1; i >= 0; i--) {
    const f = sim.falling[i];
    for (let s = 0; s < sub; s++) {
      f.vy += GRAVITY * h;
      f.x += f.vx * h;
      f.y += f.vy * h;
      f.rot += f.vr * h;
    }
    if (f.y >= floorY - beadR() * 0.6) {
      spawnShards(f.x, floorY - 6, f.hue, 4, 160);
      sim.falling.splice(i, 1);
    }
  }
  for (let i = sim.shards.length - 1; i >= 0; i--) {
    const s = sim.shards[i];
    s.life -= dt;
    s.vy += GRAVITY * 0.6 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0) sim.shards.splice(i, 1);
  }
  if (sim.ring && now - sim.ring.at > 450) sim.ring = null;
}

function render(now) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  const R = beadR();

  for (const [k, b] of grid) {
    const [r, c] = k.split(':').map(Number);
    let scale = 1;
    let alpha = 1;
    if (b.popAt >= 0) {
      const q = Math.min(1, Math.max(0, (now - b.popAt) / POP_MS));
      scale = 1 + 0.6 * q;
      alpha = 1 - q;
      ctx.globalAlpha = 0.6 * (1 - q);
      ctx.strokeStyle = HUES[b.hue].hi;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cellX(r, c), cellY(r), R * (1.1 + q * 1.7), 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    drawBead(cellX(r, c), cellY(r), R * scale, b.hue, alpha);
  }

  for (const f of sim.falling) drawBead(f.x, f.y, R * 0.92, f.hue, 1, f.rot);

  if (sim.phase === 'flight' && sim.shot) {
    const u = Math.min(sim.shot.uHit, (now - sim.t0) / FLIGHT_MS);
    const px = -sim.shot.ay;
    const py = sim.shot.ax;
    const wob = Math.sin(u * Math.PI * 3) * 5 * (1 - u);
    for (const back of [0.1, 0.05]) {
      const uu = u - back;
      if (uu <= 0) continue;
      const gx = sim.shot.from.x + sim.shot.ax * sim.shot.reach * uu + px * wob;
      const gy = sim.shot.from.y + sim.shot.ay * sim.shot.reach * uu + py * wob;
      drawBead(gx, gy, R * 0.9, sim.shot.hue, back === 0.05 ? 0.28 : 0.13);
    }
    const x = sim.shot.from.x + sim.shot.ax * sim.shot.reach * u + px * wob;
    const y = sim.shot.from.y + sim.shot.ay * sim.shot.reach * u + py * wob;
    drawBead(x, y, R, sim.shot.hue);
  }

  if (sim.ring) {
    const q = (now - sim.ring.at) / 450;
    ctx.globalAlpha = 0.55 * (1 - q);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sim.ring.x, sim.ring.y, R * (1 + q * 1.4), 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  for (const s of sim.shards) {
    ctx.globalAlpha = Math.max(0, s.life / 0.55);
    ctx.fillStyle = HUES[s.hue].core;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // cannon
  ctx.save();
  ctx.translate(muzzle.x, muzzle.y);
  ctx.rotate(sim.aim);
  ctx.fillStyle = 'rgba(58,44,92,0.95)';
  ctx.strokeStyle = 'rgba(214,200,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-8, -12, 60, 24, 9);
  ctx.fill();
  ctx.stroke();
  if (sim.phase === 'rest') {
    drawBead(40, 0, R * 0.72, LOAD_ORDER[sim.loaded]);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(20,14,40,0.85)';
  ctx.strokeStyle = 'rgba(214,200,255,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(muzzle.x, muzzle.y, 30, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.06, (now - prev) / 1000);
  prev = now;
  step(dt, now);
  render(now);
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointermove', (e) => {
  if (e.clientX > fieldL && e.clientY < muzzle.y - 50) {
    const a = Math.atan2(e.clientY - muzzle.y, e.clientX - muzzle.x);
    sim.aim = Math.max(-2.75, Math.min(-0.35, a));
  }
});
canvas.addEventListener('click', () => fire());
fireBtn.addEventListener('click', () => fire());

window.addEventListener('resize', layout);
layout();
render(performance.now());
requestAnimationFrame(frame);
