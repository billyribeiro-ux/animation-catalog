/**
 * Hula hoop momentum. The hoop rides the cursor's waist dot on a dark stage; pointer movement
 * feeds the spin, and stalling momentum lets it sag, wobble and clatter down around the ankles
 * until fresh motion picks it up again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DECAY = 0.45;       // momentum lost per second
const GAIN = 1 / 900;     // momentum gained per reference px of pointer travel
const SAG_E = 0.7;        // below this share of momentum the hoop starts to sag
const FALL_E = 0.15;      // below this it slips to the floor
const SAG_LOCK = 0.35;    // seconds of sag after which the slip is committed
const SAG_GRACE = 1.2;    // seconds of sagging before the committed slip becomes a fall
const FALL_DECAY = 1.2;   // extra momentum loss while the hoop clatters down
const GRAVITY = 3200;     // fall acceleration, reference px/s^2
const SPIN_MIN = 0.3;     // rev/s while fallen
const SPIN_MAX = 9;       // rev/s at full momentum
const HOOP_RX = 140;      // hoop radius, reference px
const START_E = 0.9;      // momentum held from load until the pointer first moves
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fillOut = document.querySelector('[data-fill]');
const spinOut = document.querySelector('[data-spin]');
const stateOut = document.querySelector('[data-state]');

const CREAM = '#f2e6d4';
const PERSIMMON = '#ff7a45';
const TEAL = '#3fc1a5';

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let u = 1;
let waistY = 1;
let floorY = 1;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(W / 1280, H / 720);
  waistY = H * 0.54;
  floorY = H * 0.84;
}
layout();
window.addEventListener('resize', layout);

const easeInOut = (t) => t * t * (3 - 2 * t);

let targetX = 0.5;
let px = 0.5;
let started = false; // the steady pre-interaction spin holds until the pointer first moves
let e = START_E;
let mode = 'up'; // up | sag | fall | down | lift
let drop = 0;
let vy = 0;
let bounces = 0;
let phase = 0;
let downFor = 0;
let clatter = 0;
let liftT = 0;
let sway = 1.2;
let omegaNow = SPIN_MIN;
let sagNow = 0;
let tiltNow = 0;
let sagFor = 0;   // seconds spent sagging
let sagLocked = false; // once set, the slip runs on the wall clock and cannot be rescued

let lastX = null;
let lastY = null;
window.addEventListener('pointermove', (ev) => {
  started = true;
  targetX = Math.min(0.93, Math.max(0.07, ev.clientX / W));
  if (lastX !== null) {
    const d = Math.hypot(ev.clientX - lastX, ev.clientY - lastY) / u;
    e = Math.min(1, e + d * GAIN);
  }
  lastX = ev.clientX;
  lastY = ev.clientY;
});

const motes = Array.from({ length: 22 }, () => ({
  x: Math.random(),
  y: Math.random(),
  s: 0.5 + Math.random() * 1.4,
}));

function step(dt) {
  if (!started) e = START_E; // she holds the steady waist-high spin until the pointer moves
  else e = Math.max(0, e - DECAY * dt);
  omegaNow = SPIN_MIN + (SPIN_MAX - SPIN_MIN) * e;
  phase += omegaNow * Math.PI * 2 * dt;
  sway += dt;

  px += (targetX - px) * (1 - Math.exp(-7 * dt));

  sagNow = e < SAG_E ? Math.min(1, (SAG_E - e) / (SAG_E - FALL_E)) : 0;
  const floorDrop = floorY - 18 * u - waistY;

  if (mode === 'up' || mode === 'sag') {
    drop = sagNow * 170 * u;
    mode = sagNow > 0 ? 'sag' : 'up';
    if (sagLocked) {
      sagFor += dt; // the slip is committed: even a late burst of speed cannot cancel it
    } else if (mode === 'sag') {
      sagFor += dt;
      if (sagFor >= SAG_LOCK) sagLocked = true;
    } else {
      sagFor = 0; // caught before the wobble set in
    }
    if (sagFor >= SAG_GRACE || e <= FALL_E) {
      mode = 'fall';
      vy = 80 * u;
      bounces = 0;
      sagFor = 0;
      sagLocked = false;
    }
  } else if (mode === 'fall') {
    vy += GRAVITY * u * dt;
    drop += vy * dt;
    if (drop >= floorDrop) {
      drop = floorDrop;
      if (vy > 320 * u && bounces < 2) {
        vy = -vy * 0.38;
        bounces += 1;
        clatter = 0.5;
      } else {
        mode = 'down';
        clatter = 0.5;
        downFor = 0;
      }
    }
  } else if (mode === 'down') {
    drop = floorDrop;
    downFor += dt;
    if (e > 0.5 || downFor > 2.4) {
      mode = 'lift';
      liftT = 0;
      e = Math.max(e, 0.8);
    }
  } else if (mode === 'lift') {
    liftT += dt;
    const q = Math.min(1, liftT / 0.55);
    drop = floorDrop * (1 - easeInOut(q));
    if (q >= 1) {
      mode = 'up';
      drop = 0;
    }
  }
  clatter = Math.max(0, clatter - dt);
  if (mode === 'fall') e = Math.max(0, e - FALL_DECAY * dt); // the clatter kills the spin

  if (mode === 'up') tiltNow = Math.sin(sway * 2.1) * 0.05;
  else if (mode === 'sag') tiltNow = (0.1 + 0.5 * sagNow) * Math.sin(sway * 16.5);
  else if (mode === 'fall') tiltNow = 0.85;
  else if (mode === 'down') tiltNow = -0.13 + Math.sin(sway * 1.7) * 0.02;
  else tiltNow = 0.85 * (1 - Math.min(1, liftT / 0.55));
}

function drawStage(wx, t, dt) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#181126');
  bg.addColorStop(1, '#241a38');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // spotlight beam
  ctx.fillStyle = 'rgba(255, 238, 206, 0.05)';
  ctx.beginPath();
  ctx.moveTo(wx - 70 * u, 0);
  ctx.lineTo(wx + 70 * u, 0);
  ctx.lineTo(wx + 200 * u, floorY);
  ctx.lineTo(wx - 200 * u, floorY);
  ctx.closePath();
  ctx.fill();
  // dust motes in the beam
  motes.forEach((m, i) => {
    m.y += dt * 0.012 * m.s;
    if (m.y > 1) m.y -= 1;
    const my = m.y * floorY;
    const mxp = wx + (m.x - 0.5) * (140 + 320 * m.y) * u;
    ctx.fillStyle = `rgba(255, 240, 214, ${0.05 + 0.09 * (0.5 + 0.5 * Math.sin(t * m.s * 3 + i))})`;
    ctx.beginPath();
    ctx.arc(mxp, my, 1.6 * u, 0, Math.PI * 2);
    ctx.fill();
  });
  // floor boards
  ctx.fillStyle = '#251a30';
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.strokeStyle = 'rgba(242, 230, 212, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = floorY + 22 * u; y < H; y += 26 * u) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(242, 230, 212, 0.22)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.moveTo(0, floorY + 0.5);
  ctx.lineTo(W, floorY + 0.5);
  ctx.stroke();
  // pool of light on the boards
  const pool = ctx.createRadialGradient(wx, floorY + 8 * u, 10 * u, wx, floorY + 8 * u, 300 * u);
  pool.addColorStop(0, 'rgba(255, 240, 214, 0.12)');
  pool.addColorStop(1, 'rgba(255, 240, 214, 0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(wx, floorY + 8 * u, 300 * u, 64 * u, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDancer(wx, hoopCy, hoopRy) {
  const reach = Math.min(1, drop / (170 * u));
  const lean = Math.sin(sway * 2.1) * 12 * u + reach * 10 * u;
  const neckX = wx + lean;
  const neckY = waistY - 118 * u;
  ctx.strokeStyle = CREAM;
  ctx.lineCap = 'round';
  // legs and feet
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(wx, waistY + 8 * u);
  ctx.quadraticCurveTo(wx - 20 * u, waistY + 70 * u, wx - 27 * u, floorY);
  ctx.moveTo(wx, waistY + 8 * u);
  ctx.quadraticCurveTo(wx + 20 * u, waistY + 68 * u, wx + 27 * u, floorY);
  ctx.stroke();
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(wx - 27 * u, floorY);
  ctx.lineTo(wx - 40 * u, floorY);
  ctx.moveTo(wx + 27 * u, floorY);
  ctx.lineTo(wx + 40 * u, floorY);
  ctx.stroke();
  // torso
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.moveTo(wx, waistY);
  ctx.quadraticCurveTo(wx + lean * 0.4, waistY - 60 * u, neckX, neckY);
  ctx.stroke();
  // head and bun
  ctx.fillStyle = CREAM;
  const headX = neckX + lean * 0.35;
  const headY = neckY - 34 * u;
  ctx.beginPath();
  ctx.arc(headX, headY, 19 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(headX, headY - 25 * u, 8 * u, 0, Math.PI * 2);
  ctx.fill();
  // arms, hands riding the hoop or reaching down to it
  const shX = neckX;
  const shY = neckY + 12 * u;
  const handUpY = hoopCy + hoopRy * 0.1;
  const handDownY = floorY - 64 * u;
  const handY = handUpY + (handDownY - handUpY) * reach;
  ctx.lineWidth = 5 * u;
  for (const side of [-1, 1]) {
    const handX = wx + side * (HOOP_RX * u * 0.72 * (1 - reach) + 34 * u * reach);
    ctx.beginPath();
    ctx.moveTo(shX, shY);
    ctx.quadraticCurveTo(shX + side * 46 * u, shY + 34 * u, handX, handY);
    ctx.stroke();
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(handX, handY, 4.5 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  // the waist dot
  ctx.fillStyle = PERSIMMON;
  ctx.beginPath();
  ctx.arc(wx, waistY, 6.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(wx, waistY, (11 + 3 * Math.sin(sway * 3)) * u, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 122, 69, 0.5)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
}

function drawHoop(wx) {
  const cy = waistY + drop;
  let rx;
  let ry;
  let rot;
  if (mode === 'down') {
    rx = 152 * u;
    ry = 26 * u;
    rot = tiltNow;
  } else {
    rx = HOOP_RX * u;
    ry = rx * (0.3 + 0.22 * sagNow);
    rot = tiltNow;
  }
  // shadow on the boards
  const dropN = Math.min(1, drop / Math.max(1, floorY - 18 * u - waistY));
  ctx.fillStyle = `rgba(0, 0, 0, ${0.05 + 0.13 * (1 - dropN)})`;
  ctx.beginPath();
  ctx.ellipse(wx, floorY + 10 * u, rx * (0.75 + 0.35 * dropN), 6 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // Spin blur: ghost rings flanking the rim plus a trailing smear on every segment, so the
  // speed reads in a single still. The old ghosts sat on the same curve as the rim and its
  // dark outline painted straight over them, which is why the fast hoop used to read crisp.
  const spinBlur = omegaNow > 5.5;
  const smear = omegaNow > 6 ? Math.min(0.85, (omegaNow - 6) * 0.16) : 0;
  const offset = Math.min(0.6, 0.08 * omegaNow);
  const stripes = 10;
  const span = (Math.PI * 2) / stripes * 0.82;
  const stripeRing = (ph, scale, width, alpha) => {
    ctx.lineCap = 'round';
    for (let i = 0; i < stripes; i += 1) {
      const base = ph + (i * Math.PI * 2) / stripes;
      ctx.beginPath();
      ctx.ellipse(wx, cy, rx * scale, ry * scale, rot, base - smear, base + span);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = i % 5 === 0 ? TEAL : i % 2 === 1 ? CREAM : PERSIMMON;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  if (spinBlur) {
    stripeRing(phase - offset, 1.08, 8 * u, 0.3);
    stripeRing(phase + offset, 0.92, 8 * u, 0.3);
  }
  ctx.beginPath();
  ctx.ellipse(wx, cy, rx, ry, rot, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(16, 10, 24, 0.55)';
  ctx.lineWidth = 15 * u;
  ctx.stroke();
  stripeRing(phase, 1, 12 * u, 1);
  // speed streaks at full spin
  if (omegaNow > 7) {
    ctx.strokeStyle = 'rgba(242, 230, 212, 0.22)';
    ctx.lineWidth = 3 * u;
    for (const a of [1.3, 3.9]) {
      ctx.beginPath();
      ctx.ellipse(wx, cy, rx * 1.12, ry * 1.12, rot, phase + a, phase + a + 0.55);
      ctx.stroke();
    }
  }
  // clatter marks on landing
  if (clatter > 0) {
    ctx.strokeStyle = `rgba(255, 122, 69, ${clatter * 0.9})`;
    ctx.lineWidth = 2.5 * u;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(wx + side * 62 * u, floorY - 8 * u, 15 * u, side > 0 ? -0.6 : Math.PI - 0.6, side > 0 ? 0.6 : Math.PI + 0.6);
      ctx.stroke();
    }
  }
}

function draw(t, dt) {
  const wx = px * W;
  drawStage(wx, t, dt);
  const hoopRy = mode === 'down' ? 26 * u : HOOP_RX * u * (0.3 + 0.22 * sagNow);
  const hoopCy = waistY + drop;
  drawDancer(wx, hoopCy, hoopRy);
  drawHoop(wx);

  fillOut.style.height = `${Math.round(e * 100)}%`;
  spinOut.textContent = `${omegaNow.toFixed(1)} rev/s`;
  stateOut.textContent = { up: 'SPINNING', sag: 'SAGGING', fall: 'CLATTERING', down: 'CLATTERED', lift: 'PICKING UP' }[mode];
}

// Fixed wall-clock sub-steps: momentum decays on the wall clock even at low frame rates.
let prev = performance.now();
let acc = 0;
function frame(now) {
  const dtReal = Math.min(0.25, (now - prev) / 1000);
  prev = now;
  acc += dtReal;
  const h = 1 / 120;
  let guard = 0;
  while (acc >= h && guard < 40) {
    step(h);
    acc -= h;
    guard += 1;
  }
  draw(now / 1000, dtReal);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
