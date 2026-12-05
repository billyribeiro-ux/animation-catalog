/**
 * Sheepdog herding trial.
 *
 * Every sheep is a small flocking agent (cohesion, separation, alignment) with one loud
 * instinct: flee the dog. The dog is a three-state machine — flank to the far side of the
 * flock relative to the gate, dash into it, rest — so its position alone decides which way
 * the panic points. Fleeing sheep pile toward the gate, the fence rails funnel them through,
 * and penned sheep nest near the pen anchor until the round completes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SHEEP = 42; // sheep in the flock
const DOG_CRUISE = 330; // speed the dog flanks at, px/s
const DOG_DASH = 435; // speed of the dash into the flock, px/s
const FLEE_RADIUS = 145; // distance at which a sheep panics, px
const FLEE_FORCE = 1650; // panic acceleration inside that radius
const FLANK_DISTANCE = 155; // how far behind the flock the dog sets up, px
const DASH_TIME = 0.95; // seconds each dash lasts
const REGROUP_TIME = 0.6; // seconds between dashes
const GATE_STEER = 0.85; // panicked sheep stream gate-ward on top of the flee push
const PEN_PULL = 0.22; // gentle homing pull toward the pen for loose sheep
const PENNED_PULL = 2.2; // pull that keeps penned sheep clustered
const SHEEP_MAX = 120; // grazing speed cap, px/s
const PANIC_MAX = 250; // speed cap while panicking, px/s
const PANIC_DECAY = 0.9; // seconds a sheep keeps running after the dog moves off
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const countEl = document.querySelector('[data-count]');
const roundEl = document.querySelector('[data-round]');
const stateEl = document.querySelector('[data-state]');

// --- Deterministic rng for placements ---------------------------------------------------------
let seed = 20241210;
const rng = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

// World geometry, recomputed on resize.
let W = 1;
let H = 1;
let pen = { x0: 0, y0: 0, x1: 0, y1: 0, gy0: 0, gy1: 0, ax: 0, ay: 0, gx: 0, gy: 0 };
let fences = []; // [x0, y0, x1, y1] segments
let bg = null;

// Sheep state arrays.
const sx = new Float32Array(SHEEP);
const sy = new Float32Array(SHEEP);
const svx = new Float32Array(SHEEP);
const svy = new Float32Array(SHEEP);
const panic = new Float32Array(SHEEP);
const heading = new Float32Array(SHEEP);

const dog = { x: 0, y: 0, vx: 0, vy: 0, state: 'flank', t: 0 };

let round = 1;
let penned = 0;
let completeAt = 0;

function layout() {
  const oldW = W;
  const oldH = H;
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const x0 = W * 0.63;
  const x1 = W * 0.9;
  const y0 = H * 0.32;
  const y1 = H * 0.72;
  const gy0 = H * 0.44;
  const gy1 = H * 0.57;
  pen = {
    x0, y0, x1, y1, gy0, gy1,
    gx: x0,
    gy: (gy0 + gy1) / 2,
    ax: x0 + (x1 - x0) * 0.6,
    ay: (y0 + y1) / 2,
  };
  fences = [
    [x0, y0, x1, y0],
    [x1, y0, x1, y1],
    [x0, y1, x1, y1],
    [x0, y0, x0, gy0],
    [x0, gy1, x0, y1],
  ];

  paintBackground();

  if (oldW > 1) {
    const kx = W / oldW;
    const ky = H / oldH;
    for (let i = 0; i < SHEEP; i++) {
      sx[i] *= kx;
      sy[i] *= ky;
    }
    dog.x *= kx;
    dog.y *= ky;
  }
}

function paintBackground() {
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Mowing stripes.
  for (let y = 0, i = 0; y < H; y += 84, i++) {
    b.fillStyle = i % 2 ? '#a0b178' : '#aabd85';
    b.fillRect(0, y, W, 84);
  }
  // Grass tufts.
  b.strokeStyle = 'rgba(70, 88, 44, 0.28)';
  b.lineWidth = 1.4;
  b.beginPath();
  for (let i = 0; i < 150; i++) {
    const x = rng() * W;
    const y = rng() * H;
    b.moveTo(x, y);
    b.lineTo(x + (rng() - 0.5) * 5, y - 4 - rng() * 4);
  }
  b.stroke();
  // Sun wash.
  const wash = b.createRadialGradient(W * 0.24, H * 0.1, 40, W * 0.24, H * 0.1, W * 0.9);
  wash.addColorStop(0, 'rgba(255, 250, 224, 0.20)');
  wash.addColorStop(1, 'rgba(255, 250, 224, 0)');
  b.fillStyle = wash;
  b.fillRect(0, 0, W, H);

  // Pen floor.
  b.fillStyle = 'rgba(196, 180, 138, 0.55)';
  b.fillRect(pen.x0 + 3, pen.y0 + 3, pen.x1 - pen.x0 - 6, pen.y1 - pen.y0 - 6);

  // Fence rails and posts.
  b.lineCap = 'round';
  for (const [ax0, ay0, ax1, ay1] of fences) {
    const len = Math.hypot(ax1 - ax0, ay1 - ay0) || 1;
    const nx = (-(ay1 - ay0) / len) * 5;
    const ny = ((ax1 - ax0) / len) * 5;
    b.strokeStyle = '#57452c';
    b.lineWidth = 3;
    b.beginPath();
    b.moveTo(ax0 + nx, ay0 + ny);
    b.lineTo(ax1 + nx, ay1 + ny);
    b.moveTo(ax0 - nx, ay0 - ny);
    b.lineTo(ax1 - nx, ay1 - ny);
    b.stroke();
    b.fillStyle = '#3e311e';
    for (let d = 0; d <= len; d += 34) {
      const px = ax0 + ((ax1 - ax0) * d) / len;
      const py = ay0 + ((ay1 - ay0) * d) / len;
      b.fillRect(px - 2, py - 7, 4, 14);
    }
  }
  // Gate posts, rust red so the opening reads at a glance.
  for (const gy of [pen.gy0, pen.gy1]) {
    b.fillStyle = '#a6431f';
    b.fillRect(pen.x0 - 3, gy - 10, 6, 20);
  }

  // Field border hedge.
  b.strokeStyle = 'rgba(56, 70, 36, 0.55)';
  b.lineWidth = 16;
  b.strokeRect(8, 8, W - 16, H - 16);
}

function insidePen(x, y) {
  return x > pen.x0 + 5 && x < pen.x1 - 5 && y > pen.y0 + 5 && y < pen.y1 - 5;
}

// Closest point on segment, writes into the shared scratch.
const scratch = { x: 0, y: 0, d: 0 };
function closestOnSeg(px, py, seg) {
  const [ax0, ay0, ax1, ay1] = seg;
  const dx = ax1 - ax0;
  const dy = ay1 - ay0;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax0) * dx + (py - ay0) * dy) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = ax0 + dx * t;
  const cy = ay0 + dy * t;
  const d = Math.hypot(px - cx, py - cy) || 0.001;
  scratch.x = cx;
  scratch.y = cy;
  scratch.d = d;
}

function resetTrial(first) {
  if (!first) round++;
  const cx = W * 0.2;
  const cy = H * 0.52;
  for (let i = 0; i < SHEEP; i++) {
    sx[i] = cx + (rng() - 0.5) * W * 0.18;
    sy[i] = cy + (rng() - 0.5) * H * 0.44;
    svx[i] = 0;
    svy[i] = 0;
    panic[i] = 0;
    heading[i] = rng() * Math.PI * 2;
  }
  dog.x = W * 0.13;
  dog.y = H * 0.82;
  dog.vx = 0;
  dog.vy = 0;
  dog.state = 'flank';
  dog.t = 0;
  penned = 0;
  completeAt = 0;
  countEl.textContent = '00';
  roundEl.textContent = String(round);
  stateEl.textContent = 'working the flock';
}

function step(h) {
  // Flock centroid for the dog AI.
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < SHEEP; i++) {
    cx += sx[i];
    cy += sy[i];
  }
  cx /= SHEEP;
  cy /= SHEEP;

  // Flank point: behind the flock relative to the gate.
  const fdx = cx - pen.gx;
  const fdy = cy - pen.gy;
  const fl = Math.hypot(fdx, fdy) || 1;
  let tx = cx + (fdx / fl) * FLANK_DISTANCE;
  let ty = cy + (fdy / fl) * FLANK_DISTANCE;
  tx = Math.max(50, Math.min(W - 50, tx));
  ty = Math.max(50, Math.min(H - 50, ty));
  if (tx > pen.x0 - 46 && ty > pen.y0 && ty < pen.y1) tx = pen.x0 - 46;

  dog.t += h;
  if (dog.state === 'flank' && Math.hypot(tx - dog.x, ty - dog.y) < 38) {
    dog.state = 'dash';
    dog.t = 0;
  } else if (dog.state === 'dash' && (dog.t > DASH_TIME || Math.hypot(cx - dog.x, cy - dog.y) < 36)) {
    dog.state = 'rest';
    dog.t = 0;
  } else if (dog.state === 'rest' && dog.t > REGROUP_TIME) {
    dog.state = 'flank';
    dog.t = 0;
  }
  const dogTargetX = dog.state === 'dash' ? cx : tx;
  const dogTargetY = dog.state === 'dash' ? cy : ty;
  const dogSpeed = dog.state === 'dash' ? DOG_DASH : DOG_CRUISE;
  {
    const ddx = dogTargetX - dog.x;
    const ddy = dogTargetY - dog.y;
    const dd = Math.hypot(ddx, ddy) || 1;
    const want = Math.min(dogSpeed, dd / h);
    const k = Math.min(1, 6 * h);
    dog.vx += ((ddx / dd) * want - dog.vx) * k;
    dog.vy += ((ddy / dd) * want - dog.vy) * k;
    dog.x += dog.vx * h;
    dog.y += dog.vy * h;
    for (const seg of fences) {
      closestOnSeg(dog.x, dog.y, seg);
      if (scratch.d < 34) {
        const push = (34 - scratch.d) * 90 * h;
        dog.x += ((dog.x - scratch.x) / scratch.d) * push;
        dog.y += ((dog.y - scratch.y) / scratch.d) * push;
      }
    }
  }

  const damp = Math.exp(-2.4 * h);
  for (let i = 0; i < SHEEP; i++) {
    const x = sx[i];
    const y = sy[i];
    const pennedNow = insidePen(x, y);

    // Flee the dog.
    const ddx = x - dog.x;
    const ddy = y - dog.y;
    const dd = Math.hypot(ddx, ddy) || 0.001;
    let accX = 0;
    let accY = 0;
    if (dd < FLEE_RADIUS * (pennedNow ? 0.5 : 1)) {
      const w = (1 - dd / FLEE_RADIUS) * FLEE_FORCE;
      accX += (ddx / dd) * w;
      accY += (ddy / dd) * w;
      panic[i] = 1;
    } else {
      panic[i] = Math.max(0, panic[i] - h / PANIC_DECAY);
    }

    // The dash sets the panic; the panic points gate-ward, so fleeing sheep
    // stream toward the pen instead of scattering radially around the dog.
    if (!pennedNow && panic[i] > 0) {
      const g = panic[i] * panic[i];
      accX += (pen.gx - x) * GATE_STEER * g;
      accY += (pen.gy - y) * GATE_STEER * g;
    }

    // Flocking: cohesion, alignment, separation.
    let cax = 0;
    let cay = 0;
    let avx = 0;
    let avy = 0;
    let spx = 0;
    let spy = 0;
    let n = 0;
    for (let j = 0; j < SHEEP; j++) {
      if (j === i) continue;
      const ox = sx[j] - x;
      const oy = sy[j] - y;
      const d2 = ox * ox + oy * oy;
      if (d2 < 6400) {
        cax += sx[j];
        cay += sy[j];
        avx += svx[j];
        avy += svy[j];
        n++;
      }
      if (d2 < 700 && d2 > 0.01) {
        const inv = 1 / d2;
        spx -= ox * inv;
        spy -= oy * inv;
      }
    }
    if (n > 0) {
      accX += (cax / n - x) * 2.0 + (avx / n - svx[i]) * 1.8;
      accY += (cay / n - y) * 2.0 + (avy / n - svy[i]) * 1.8;
    }
    accX += spx * 2400;
    accY += spy * 2400;

    // Homing pull: weak for loose sheep, firm once penned.
    const anchorX = pennedNow ? pen.ax : pen.gx;
    const anchorY = pennedNow ? pen.ay : pen.gy;
    accX += (anchorX - x) * (pennedNow ? PENNED_PULL : PEN_PULL);
    accY += (anchorY - y) * (pennedNow ? PENNED_PULL : PEN_PULL);

    // Wander.
    accX += (Math.random() - 0.5) * 260;
    accY += (Math.random() - 0.5) * 260;

    // Fence rails.
    for (const seg of fences) {
      closestOnSeg(x, y, seg);
      if (scratch.d < 28) {
        const push = (28 - scratch.d) * 70;
        accX += ((x - scratch.x) / scratch.d) * push;
        accY += ((y - scratch.y) / scratch.d) * push;
      }
    }
    // Field walls.
    const m = 30;
    if (x < m) accX += (m - x) * 220;
    if (x > W - m) accX -= (x - (W - m)) * 220;
    if (y < m) accY += (m - y) * 220;
    if (y > H - m) accY -= (y - (H - m)) * 220;

    svx[i] = (svx[i] + accX * h) * damp;
    svy[i] = (svy[i] + accY * h) * damp;
    const cap = SHEEP_MAX + (PANIC_MAX - SHEEP_MAX) * panic[i];
    const sp = Math.hypot(svx[i], svy[i]);
    if (sp > cap) {
      svx[i] = (svx[i] / sp) * cap;
      svy[i] = (svy[i] / sp) * cap;
    }
    sx[i] = x + svx[i] * h;
    sy[i] = y + svy[i] * h;
    if (sp > 5) heading[i] = Math.atan2(svy[i], svx[i]);
  }
}

function drawSheep() {
  // Shadows first, bodies second.
  ctx.fillStyle = 'rgba(34, 42, 20, 0.12)';
  ctx.beginPath();
  for (let i = 0; i < SHEEP; i++) {
    ctx.moveTo(sx[i] + 12.5, sy[i] + 5);
    ctx.ellipse(sx[i] + 2, sy[i] + 5, 10, 4, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  for (let i = 0; i < SHEEP; i++) {
    const a = heading[i];
    const s = 1 + panic[i] * 0.1;
    ctx.save();
    ctx.translate(sx[i], sy[i]);
    ctx.rotate(a);
    ctx.scale(s, s);
    ctx.fillStyle = '#f4f1e2';
    ctx.strokeStyle = 'rgba(74, 68, 50, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 6.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#332d24';
    ctx.beginPath();
    ctx.arc(8.6, 0, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawDog(now) {
  const sp = Math.hypot(dog.vx, dog.vy);
  const a = sp > 12 ? Math.atan2(dog.vy, dog.vx) : heading[0];
  ctx.fillStyle = 'rgba(34, 42, 20, 0.16)';
  ctx.beginPath();
  ctx.ellipse(dog.x + 2, dog.y + 6, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(dog.x, dog.y);
  ctx.rotate(a);
  // Tail, white tip, wagging while it runs.
  ctx.strokeStyle = '#dcdcd2';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(-20, Math.sin(now * 9) * 4 * (sp > 30 ? 1 : 0.3));
  ctx.stroke();
  ctx.fillStyle = '#20232b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 13.5, 6.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e9e7de';
  ctx.beginPath();
  ctx.ellipse(4, 0, 5.5, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20232b';
  ctx.beginPath();
  ctx.arc(12.5, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(11, -3.4);
  ctx.lineTo(14.5, -6.2);
  ctx.lineTo(15, -2.6);
  ctx.moveTo(11, 3.4);
  ctx.lineTo(14.5, 6.2);
  ctx.lineTo(15, 2.6);
  ctx.fill();
  ctx.restore();
}

let last = performance.now() / 1000;

function frame() {
  const now = performance.now() / 1000;
  let dt = now - last;
  last = now;
  if (dt > 0.12) dt = 0.12;
  const steps = Math.max(1, Math.min(6, Math.round(dt / 0.02)));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) step(h);

  // Count penned sheep; announce a finished round and reset after a hold.
  let count = 0;
  for (let i = 0; i < SHEEP; i++) if (insidePen(sx[i], sy[i])) count++;
  if (count !== penned) {
    penned = count;
    countEl.textContent = String(penned).padStart(2, '0');
  }
  if (!completeAt && penned === SHEEP) {
    completeAt = now + 2.4;
    stateEl.textContent = 'round complete';
  }
  if (completeAt && now >= completeAt) resetTrial(false);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  drawSheep();
  drawDog(now);
  requestAnimationFrame(frame);
}

layout();
resetTrial(true);
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
