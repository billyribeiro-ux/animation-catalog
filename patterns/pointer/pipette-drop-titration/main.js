/**
 * Pipette titration. A glass pipette rides the cursor above an Erlenmeyer flask; every
 * click releases one hanging bead. The bead stretches as it falls, lands with a splash and
 * a meniscus wobble, and phenolphthalein blushes pink where it lands before folding into
 * the liquid. The meniscus climbs a hair per drop, a new bead swells at the tip, and on the
 * eighth drop the whole flask trips clear to pink. Before the cursor takes it, the pipette
 * rests above the flask with a full bead hanging.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 2400; // px per second squared on a falling bead
const BEAD_R = 9; // full radius of a hanging bead, px
const REFILL = 0.75; // seconds for the next bead to swell back
const REFILL_HOLD = 0.7; // seconds the tip stays bare before the next bead swells
const FOLLOW = 11; // how stiffly the pipette chases the cursor, per second
const SWIRL_COUNT = 26; // pink clouds one drop folds into
const LINGER_COUNT = 7; // faint haze that holds while the blush mixes even
const LEVEL_RISE = 3.2; // px the meniscus climbs per drop
const THRESHOLD = 8; // drops that trip the indicator
const TIP_HOME = { x: 640, y: 356 }; // where the tip rests before the cursor takes it
// --- flask geometry ----------------------------------------------------------------------------
const MOUTH = { x: 640, y: 404, half: 30 };
const NECK_Y = 468;
const BASE_Y = 656;
const BASE_HALF = 152;
const BENCH_Y = 664;
const LEVEL0 = 556;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipDrops = document.querySelector('[data-drops]');
const chipState = document.querySelector('[data-state]');

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clamp01 = (v) => Math.min(1, Math.max(0, v));

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function makeSprite(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
const pink = makeSprite(64, 'rgba(224,84,150,1)', 'rgba(224,84,150,0)');

function surfaceY() {
  return LEVEL0 - drops.n * LEVEL_RISE;
}

function halfWidthAt(y) {
  if (y <= MOUTH.y) return 0;
  if (y <= NECK_Y) return 23;
  const f = (y - NECK_Y) / (BASE_Y - NECK_Y);
  return 23 + f * (BASE_HALF - 23);
}

// --- state ---------------------------------------------------------------------------------------

const drops = { n: 0 };
const bead = { state: 'hang', x: TIP_HOME.x, y: TIP_HOME.y + 2 + BEAD_R, r: BEAD_R, vy: 0, in: false, wait: 0 };
let pointer = null;
let tipX = TIP_HOME.x;
let tipY = TIP_HOME.y;
let tipVX = 0;
let surfaceWob = { x: 640, age: 99 };
let mixAge = 99; // seconds since the last drop landed; drives the even-blush mix
let endpoint = -1;
const rings = [];
const droplets = [];
const swirls = [];
const stains = [];
const spills = [];

function landIn(x, t) {
  drops.n += 1;
  mixAge = 0;
  surfaceWob = { x, age: 0 };
  rings.push({ x, age: 0 }, { x, age: -0.14 });
  const y0 = surfaceY();
  for (let i = 0; i < 7; i++) {
    droplets.push({
      x: x + (Math.random() - 0.5) * 16,
      y: y0 - 4,
      vx: (Math.random() - 0.5) * 130,
      vy: -(70 + Math.random() * 140),
    });
  }
  for (let i = 0; i < SWIRL_COUNT; i++) {
    swirls.push({
      x: x + (Math.random() - 0.5) * 18,
      y: y0 + 10 + Math.random() * 26,
      vx: (Math.random() - 0.5) * 2 * (40 + Math.random() * 90),
      vy: 30 + Math.random() * 90,
      age: 0,
      life: 1.0 + Math.random() * 0.45,
      s: 13 + Math.random() * 26,
      kind: 0,
    });
  }
  for (let i = 0; i < LINGER_COUNT; i++) {
    swirls.push({
      x: x + (Math.random() - 0.5) * 60,
      y: y0 + 20 + Math.random() * 90,
      vx: (Math.random() - 0.5) * 40,
      vy: 10 + Math.random() * 30,
      age: 0,
      life: 1.2 + Math.random() * 0.4,
      s: 26 + Math.random() * 34,
      kind: 1,
    });
  }
  stains.push({ x: x + (Math.random() - 0.5) * 50, y: y0 + 30 + Math.random() * 80, s: 46 + Math.random() * 46 });
  if (stains.length > 16) stains.shift();
  if (drops.n >= THRESHOLD && endpoint < 0) endpoint = t;
}

function release() {
  if (bead.state !== 'hang' || bead.r < BEAD_R * 0.6) return;
  bead.state = 'fall';
  bead.in = false;
  bead.vy = 40;
}

// --- drawing --------------------------------------------------------------------------------------

function interiorPath() {
  ctx.beginPath();
  ctx.moveTo(MOUTH.x - 24, MOUTH.y);
  ctx.lineTo(MOUTH.x - 23, NECK_Y);
  ctx.lineTo(MOUTH.x - BASE_HALF, BASE_Y - 4);
  ctx.quadraticCurveTo(MOUTH.x - BASE_HALF, BASE_Y, MOUTH.x - BASE_HALF + 12, BASE_Y);
  ctx.lineTo(MOUTH.x + BASE_HALF - 12, BASE_Y);
  ctx.quadraticCurveTo(MOUTH.x + BASE_HALF, BASE_Y, MOUTH.x + BASE_HALF, BASE_Y - 4);
  ctx.lineTo(MOUTH.x + 23, NECK_Y);
  ctx.lineTo(MOUTH.x + 24, MOUTH.y);
  ctx.closePath();
}

function mix(a, b, f) {
  return Math.round(a + (b - a) * f);
}

function drawFlask(t) {
  const sy = surfaceY();
  const mixF = clamp01((mixAge - 0.55) / 0.85); // the bloom fades, the blush goes even
  // shadow on the bench
  ctx.fillStyle = 'rgba(120,140,158,0.28)';
  ctx.beginPath();
  ctx.ellipse(MOUTH.x, BENCH_Y + 6, 168, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // liquid, clipped inside the glass
  ctx.save();
  interiorPath();
  ctx.clip();
  const f = endpoint < 0 ? 0 : clamp01((t - endpoint) / 1.6);
  ctx.fillStyle = `rgb(${mix(233, 246, f)}, ${mix(241, 199, f)}, ${mix(243, 219, f)})`;
  ctx.fillRect(MOUTH.x - BASE_HALF - 4, sy, BASE_HALF * 2 + 8, BASE_Y - sy + 6);
  const tintA = mixF * Math.min(0.4, 0.18 * drops.n);
  if (tintA > 0.004) {
    ctx.fillStyle = `rgba(224,84,150,${tintA.toFixed(3)})`;
    ctx.fillRect(MOUTH.x - BASE_HALF - 4, sy, BASE_HALF * 2 + 8, BASE_Y - sy + 6);
  }
  for (const st of stains) {
    ctx.globalAlpha = 0.1;
    ctx.drawImage(pink, st.x - st.s / 2, st.y - st.s / 2, st.s, st.s);
  }
  for (const s of swirls) {
    const inF = Math.min(1, s.age / 0.1);
    const outF = s.age > s.life * 0.45 ? Math.max(0, 1 - (s.age - s.life * 0.45) / (s.life * 0.55)) : 1;
    ctx.globalAlpha = (s.kind === 0 ? 0.34 : 0.13) * inF * outF;
    ctx.drawImage(pink, s.x - s.s / 2, s.y - s.s / 2, s.s, s.s);
  }
  ctx.globalAlpha = 1;
  if (endpoint >= 0) {
    const bf = Math.min(1, (t - endpoint) / 1.4);
    ctx.strokeStyle = `rgba(214,74,140,${0.5 * (1 - bf)})`;
    ctx.lineWidth = 10 - 7 * bf;
    ctx.beginPath();
    ctx.ellipse(MOUTH.x, (sy + BASE_Y) / 2 + 40 * (1 - bf), 20 + bf * 200, 14 + bf * 130, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // surface line with the fresh splash wobble; the meniscus climbs the walls
  const hw = halfWidthAt(sy);
  const amp = 3.5 * Math.exp(-surfaceWob.age / 0.75);
  ctx.strokeStyle = 'rgba(150,175,190,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = -hw; x <= hw; x += 8) {
    const wx = MOUTH.x + x;
    const dx = x - (surfaceWob.x - MOUTH.x);
    const wy =
      sy +
      (Math.abs(x) > hw - 4 ? -2.4 : 0) +
      amp * Math.sin(x * 0.12 + surfaceWob.age * 24) * Math.exp(-(dx * dx) / (2 * 60 * 60));
    if (x === -hw) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.stroke();

  // glass
  interiorPath();
  ctx.strokeStyle = 'rgba(102,124,146,0.9)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(MOUTH.x, MOUTH.y, MOUTH.half + 4, 6.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(102,124,146,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(MOUTH.x, MOUTH.y, MOUTH.half - 4, 4.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(MOUTH.x - BASE_HALF * 0.62, NECK_Y + 60);
  ctx.lineTo(MOUTH.x - BASE_HALF * 0.42, NECK_Y + 130);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MOUTH.x + BASE_HALF * 0.55, NECK_Y + 40);
  ctx.lineTo(MOUTH.x + BASE_HALF * 0.66, NECK_Y + 110);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(MOUTH.x - 17, MOUTH.y + 8);
  ctx.lineTo(MOUTH.x - 17, NECK_Y);
  ctx.stroke();
}

function drawPipette() {
  const lean = clamp(tipVX * 0.003, -0.09, 0.09);
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(lean);
  // rubber bulb
  ctx.beginPath();
  ctx.roundRect(-13, -266, 26, 62, 13);
  ctx.fillStyle = 'rgba(250,253,255,0.6)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(102,124,146,0.9)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#64778c';
  ctx.beginPath();
  ctx.roundRect(-7, -278, 14, 14, 5);
  ctx.fill();
  // glass tube and tapered tip
  ctx.beginPath();
  ctx.moveTo(-1.8, 2);
  ctx.lineTo(-1.8, -16);
  ctx.lineTo(-6.5, -36);
  ctx.lineTo(-6.5, -208);
  ctx.lineTo(6.5, -208);
  ctx.lineTo(6.5, -36);
  ctx.lineTo(1.8, -16);
  ctx.lineTo(1.8, 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(250,253,255,0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(102,124,146,0.95)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // graduations
  ctx.strokeStyle = 'rgba(96,118,140,0.6)';
  ctx.lineWidth = 1;
  let tick = 0;
  for (let y = -52; y > -204; y -= 16) {
    const len = tick % 3 === 0 ? 8 : 5;
    ctx.beginPath();
    ctx.moveTo(2.5, y);
    ctx.lineTo(2.5 + len, y);
    ctx.stroke();
    tick += 1;
  }
  // column of titrant inside
  ctx.fillStyle = 'rgba(213,232,240,0.55)';
  ctx.fillRect(-3.4, -168, 6.8, 150);
  ctx.fillStyle = 'rgba(150,175,190,0.7)';
  ctx.fillRect(-3.4, -169, 6.8, 1.6);
  // glass highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-3.6, -44);
  ctx.lineTo(-3.6, -200);
  ctx.stroke();
  ctx.restore();
}

function drawBead(t) {
  if (bead.state === 'hang' && bead.r > 0.4) {
    // a hanging bead trembles: the meniscus pulling at the tip
    const wob = Math.sin(t * 9.5);
    const rx = bead.r * (1 + 0.07 * wob);
    const ry = bead.r * (1 - 0.07 * wob);
    ctx.beginPath();
    ctx.ellipse(bead.x, bead.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(216,235,247,0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,145,168,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bead.x - rx * 0.32, bead.y - ry * 0.3, rx * 0.26, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fill();
  } else if (bead.state === 'fall') {
    const stretch = Math.min(1.35, 1 + bead.vy * 0.00035);
    ctx.beginPath();
    ctx.ellipse(bead.x, bead.y, bead.r / Math.sqrt(stretch), bead.r * stretch, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(216,235,247,0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,145,168,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (const r of rings) {
    if (r.age < 0) continue;
    const f = r.age / 0.8;
    ctx.strokeStyle = `rgba(214,74,140,${0.55 * (1 - f)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, surfaceY(), 6 + f * 84, (6 + f * 84) * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const d of droplets) {
    ctx.fillStyle = 'rgba(190,214,228,0.9)';
    ctx.beginPath();
    ctx.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const sp of spills) {
    ctx.globalAlpha = 0.3 * Math.max(0, 1 - sp.age / 4);
    ctx.fillStyle = '#9fb0bd';
    ctx.beginPath();
    ctx.ellipse(sp.x, BENCH_Y + 3, 26, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// --- backdrop --------------------------------------------------------------------------------------

let backdrop = null;

function buildStatic() {
  backdrop = document.createElement('canvas');
  backdrop.width = Math.max(1, Math.round(W * DPR));
  backdrop.height = Math.max(1, Math.round(H * DPR));
  const g = backdrop.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  const paper = g.createLinearGradient(0, 0, 0, H);
  paper.addColorStop(0, '#f4f7fa');
  paper.addColorStop(1, '#e6ebf1');
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);

  // faint lab tile grid
  g.strokeStyle = 'rgba(126,148,170,0.10)';
  g.lineWidth = 1;
  for (let x = 44; x < W; x += 44) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 44; y < H; y += 44) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }

  // bench
  g.fillStyle = '#d5dce3';
  g.fillRect(0, BENCH_Y, W, H - BENCH_Y);
  g.fillStyle = 'rgba(255,255,255,0.65)';
  g.fillRect(0, BENCH_Y, W, 2);
  g.fillStyle = 'rgba(96,118,138,0.35)';
  g.fillRect(0, BENCH_Y + 2, W, 1);

  // graduated cylinder at the left of the bench
  const cx = 118;
  const top = 542;
  const bot = BENCH_Y - 2;
  const half = 30;
  g.fillStyle = 'rgba(120,140,158,0.22)';
  g.beginPath();
  g.ellipse(cx, BENCH_Y + 4, half + 14, 7, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.roundRect(cx - half, top, half * 2, bot - top, 7);
  g.fillStyle = 'rgba(252,254,255,0.55)';
  g.fill();
  g.strokeStyle = 'rgba(102,124,146,0.85)';
  g.lineWidth = 2;
  g.stroke();
  g.beginPath();
  g.ellipse(cx, top, half, 5, 0, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(198,222,234,0.6)';
  g.beginPath();
  g.roundRect(cx - half + 4, 596, half * 2 - 8, bot - 596 - 3, 5);
  g.fill();
  g.strokeStyle = 'rgba(96,118,140,0.55)';
  g.lineWidth = 1;
  for (let y = top + 16; y < bot - 8; y += 15) {
    g.beginPath();
    g.moveTo(cx - half + 3, y);
    g.lineTo(cx - half + 12, y);
    g.stroke();
  }
}

// --- frame loop --------------------------------------------------------------------------------------

let last = 0;

function frame(nowMs) {
  const t = nowMs / 1000; // one clock, converted to seconds once, here
  const dt = Math.min(0.08, Math.max(0.001, t - last));
  last = t;

  // the pipette rides the cursor, tip at the pointer
  const targetX = pointer ? clamp(pointer.x, 90, 1190) : TIP_HOME.x;
  const targetY = pointer ? clamp(pointer.y, 268, 380) : TIP_HOME.y;
  const k = 1 - Math.exp(-FOLLOW * dt);
  const prevX = tipX;
  tipX += (targetX - tipX) * k;
  tipY += (targetY - tipY) * k;
  tipVX = (tipX - prevX) / dt;

  // bead
  if (bead.state === 'hang') {
    bead.x = tipX;
    bead.y = tipY + 2 + bead.r;
    if (bead.wait > 0) bead.wait = Math.max(0, bead.wait - dt);
    else if (bead.r < BEAD_R) bead.r = Math.min(BEAD_R, bead.r + (dt * BEAD_R) / REFILL);
  } else {
    bead.vy += GRAVITY * dt;
    const prevY = bead.y;
    bead.y += bead.vy * dt;
    if (!bead.in && prevY < MOUTH.y && bead.y >= MOUTH.y && Math.abs(bead.x - MOUTH.x) < 24) bead.in = true;
    if (bead.in && bead.y + bead.r >= surfaceY()) {
      landIn(bead.x, t);
      bead.state = 'hang';
      bead.r = 0;
      bead.vy = 0;
      bead.wait = REFILL_HOLD;
    } else if (!bead.in && bead.y > BENCH_Y - 4) {
      spills.push({ x: bead.x, age: 0 });
      bead.state = 'hang';
      bead.r = 0;
      bead.vy = 0;
      bead.wait = REFILL_HOLD;
    }
  }

  // splash parts
  surfaceWob.age += dt;
  mixAge += dt;
  for (let i = rings.length - 1; i >= 0; i--) {
    rings[i].age += dt;
    if (rings[i].age > 0.8) rings.splice(i, 1);
  }
  for (let i = droplets.length - 1; i >= 0; i--) {
    const d = droplets[i];
    d.vy += GRAVITY * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.y > surfaceY() || d.vy > 0) droplets.splice(i, 1);
  }
  for (let i = swirls.length - 1; i >= 0; i--) {
    const s = swirls[i];
    s.age += dt;
    if (s.age >= s.life) {
      swirls.splice(i, 1);
      continue;
    }
    s.vx *= Math.exp(-1.5 * dt);
    s.vy = s.vy * Math.exp(-0.6 * dt) + (s.kind === 0 ? 20 : 6) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const hw = halfWidthAt(clamp(s.y, NECK_Y + 4, BASE_Y - 6)) - 10;
    if (Math.abs(s.x - MOUTH.x) > hw) {
      s.x = MOUTH.x + Math.sign(s.x - MOUTH.x) * hw;
      s.vx *= -0.45;
    }
    if (s.y > BASE_Y - 8) {
      s.y = BASE_Y - 8;
      s.vy = 0;
    }
  }
  for (let i = spills.length - 1; i >= 0; i--) {
    spills[i].age += dt;
    if (spills[i].age > 4) spills.splice(i, 1);
  }

  // draw
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(backdrop, 0, 0, W, H);
  drawFlask(t);
  drawBead(t);
  drawPipette();

  chipDrops.textContent = String(drops.n).padStart(3, '0');
  chipState.textContent = endpoint >= 0
    ? 'ENDPOINT'
    : bead.state === 'fall'
      ? 'DROP AWAY'
      : bead.r < BEAD_R - 0.2
        ? 'REFILLING'
        : 'BEAD SET';

  requestAnimationFrame(frame);
}

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  buildStatic();
}

stage.addEventListener('pointerdown', release);
window.addEventListener('pointermove', (event) => {
  pointer = { x: event.clientX, y: event.clientY };
});
new ResizeObserver(resize).observe(stage);
resize();

requestAnimationFrame(frame);
