/**
 * Sailboat heel and wake. The pointer is the wind: how far it travels per step is how hard
 * it blows, and where it sits is the mark the sloop chases across the bay. A hard gust fills
 * the sails and heels the hull rail-down and lingers a while; a feeble puff spills at once.
 * When the wind dies the sails luff and the boat glides to a stop behind a fading wake.
 * Pure canvas 2D, no libraries.
 */

// --- Tunables --------------------------------------------------------------------------------
const FOLLOW_K = 9;        // spring stiffness: how hard the sloop chases the pointer's x
const FOLLOW_D = 6;        // spring damping
const GUST_RANGE = 70;     // px one pointer step travels that reads as a full gust
const GUST_HOLD = 0.6;     // gusts above this strength hold; weaker ones spill at once
const GUST_HOLD_TAU = 1.6; // seconds-scale a held gust lingers while the pointer rests
const GUST_DIE_TAU = 0.1;  // seconds-scale a spent gust dies
const WIND_ATTACK = 0.1;   // seconds-scale for wind to fill the sails
const WIND_DECAY = 0.1;    // seconds-scale for wind to die down
const HEEL_ATTACK = 0.2;   // seconds-scale for the hull to heel over
const HEEL_DECAY = 0.1;    // seconds-scale for the hull to come back upright
const HEEL_MAX = 42;       // degrees of rail-down heel at full wind
const LUFF_WIND = 0.24;    // wind below this and the sails luff
const HARD_HEEL = 22;      // heel in degrees the readout calls a hard heel
const WAKE_ATTACK = 0.3;   // seconds-scale for the wake to build
const WAKE_DECAY = 0.25;   // seconds-scale for the wake to fade
const SKY_TOP = '#cfe2ee';
const SKY_LOW = '#f4d5a2';
const SEA_TOP = '#2b7076';
const SEA_LOW = '#10333f';
const HULL = '#1d3d4e';
const RAIL = '#f3e6cd';
const SAIL = '#f8f1e2';
const ACCENT = '#c25e2e';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipWind = document.querySelector('[data-wind]');
const chipHeel = document.querySelector('[data-heel]');
const chipTrim = document.querySelector('[data-trim]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let horizon = 0;
let waterline = 0;

const pointer = { x: 0, y: 0, t: 0 };
let windTarget = 0;
let holdTau = GUST_HOLD_TAU;
let wind = 0;
let heel = 0;        // signed: negative leans the mast to the left, positive to the right
let heelSide = 1;    // side the wind comes from: +1 pointer right of her, -1 pointer left
let dir = 1;         // heading: +1 bow to the right, -1 bow to the left; she tacks to chase
let boatX = 0;
let boatV = 0;
let wake = 0;
let sprayPower = 0;  // how much bow spray the current drive still holds up
let flutter = 0;
let lastMove = -1e9;
const spray = [];

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(1.35, Math.max(0.7, Math.min(w / 1280, h / 720)));
  horizon = Math.round(h * 0.42);
  waterline = Math.round(h * 0.66);
  if (!pointer.t) {
    // Place the sloop on the board before the first frame, ahead of the pointer.
    pointer.x = w * 0.5;
    pointer.y = h * 0.5;
    boatX = w * 0.5;
  }
}
new ResizeObserver(layout).observe(hero);
layout();

hero.addEventListener('pointermove', (e) => {
  const box = hero.getBoundingClientRect();
  const x = e.clientX - box.left;
  const y = e.clientY - box.top;
  const now = performance.now();
  if (pointer.t) {
    // A long pointer step is a hard gust that fills and holds the sails; a short one is a
    // feeble puff that spills them, so it pulls the wind down instead of refilling it.
    const gust = Math.min(1, Math.hypot(x - pointer.x, y - pointer.y) / GUST_RANGE);
    windTarget = gust > GUST_HOLD ? Math.max(windTarget * 0.55, gust) : Math.min(windTarget, gust * 0.55);
    holdTau = gust > GUST_HOLD ? GUST_HOLD_TAU : GUST_DIE_TAU;
  }
  pointer.x = x;
  pointer.y = y;
  pointer.t = now;
  lastMove = now;
});

function step(dt, t) {
  const now = performance.now();
  if (now - lastMove > 140) windTarget += (0 - windTarget) * (1 - Math.exp(-dt / holdTau));
  const windTau = windTarget > wind ? WIND_ATTACK : WIND_DECAY;
  wind += (windTarget - wind) * (1 - Math.exp(-dt / windTau));

  // The wind comes from the pointer's side, so she heels rail-down to leeward, away from it,
  // whichever way she faces; the ease through zero lets her roll upright as she tacks.
  const side = pointer.x - boatX;
  if (Math.abs(side) > 30 * u) heelSide = side > 0 ? 1 : -1;
  const heelGoal = -HEEL_MAX * wind * heelSide;
  const heelTau = Math.abs(heelGoal) > Math.abs(heel) ? HEEL_ATTACK : HEEL_DECAY;
  heel += (heelGoal - heel) * (1 - Math.exp(-dt / heelTau));

  const ax = (pointer.x - boatX) * FOLLOW_K - boatV * FOLLOW_D;
  boatV += ax * dt;
  boatX += boatV * dt;

  // a sloop makes way bow-first: she tacks to point the way she travels
  if (boatV > 26 * u) dir = 1;
  else if (boatV < -26 * u) dir = -1;

  const wakeGoal = wind * 0.85 + Math.min(1, Math.abs(boatV) / 420) * 0.15;
  const wakeTau = wakeGoal > wake ? WAKE_ATTACK : WAKE_DECAY;
  wake += (Math.min(1.2, wakeGoal) - wake) * (1 - Math.exp(-dt / wakeTau));

  // the spray fades with the drive that threw it: no wind and no way through the water,
  // nothing trails
  const sprayGoal = Math.min(1, wind) * Math.min(1, Math.abs(boatV) / (240 * u));
  sprayPower += (sprayGoal - sprayPower) * (1 - Math.exp(-dt / (sprayGoal > sprayPower ? 0.08 : 0.12)));

  flutter = Math.max(0, Math.min(1, (LUFF_WIND - wind) / LUFF_WIND));

  // spray off the bow while the wind drives her ahead at speed
  if (wind > 0.4 && Math.abs(boatV) > 160 * u && spray.length < 90) {
    const n = 1 + Math.round(wind * 2);
    for (let i = 0; i < n; i++) {
      spray.push({
        x: boatX + dir * 88 * u + (Math.random() - 0.5) * 20 * u,
        y: waterline - 8 * u,
        vx: dir * (90 + Math.random() * 200) * u,
        vy: (-140 - Math.random() * 160) * u,
        age: 0,
        life: 0.55 + Math.random() * 0.3,
        r: (1.6 + Math.random() * 2.6) * u,
      });
    }
  }
  for (let i = spray.length - 1; i >= 0; i--) {
    const p = spray[i];
    p.age += dt;
    if (p.age > p.life) {
      spray.splice(i, 1);
      continue;
    }
    p.vy += 640 * u * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  chipWind.textContent = Math.round(wind * 30) + ' kn';
  chipHeel.textContent = Math.round(Math.abs(heel)) + '\u00B0';
  chipTrim.textContent = wind < LUFF_WIND ? 'LUFFING' : Math.abs(heel) > HARD_HEEL ? 'HARD HEEL' : 'BEAT';
}

function drawClouds(t) {
  const specs = [
    [0.16, 0.14, 1],
    [0.45, 0.24, 0.7],
    [0.85, 0.12, 0.85],
  ];
  for (let i = 0; i < specs.length; i++) {
    const drift = ((specs[i][0] * w + t * (7 + i * 3)) % (w + 320)) - 160;
    const cy = specs[i][1] * h;
    const s = specs[i][2] * u;
    ctx.fillStyle = 'rgba(252, 246, 234, 0.85)';
    ctx.beginPath();
    ctx.ellipse(drift, cy, 64 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(drift + 34 * s, cy - 10 * s, 42 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(drift - 30 * s, cy - 6 * s, 34 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSea(t) {
  const sea = ctx.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, SEA_TOP);
  sea.addColorStop(1, SEA_LOW);
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = 'rgba(255, 236, 200, 0.5)';
  ctx.fillRect(0, horizon, w, 1.5);
  ctx.strokeStyle = 'rgba(250, 240, 214, 0.32)';
  ctx.lineWidth = 1.6 * u;
  for (let i = 0; i < 18; i++) {
    const yy = horizon + 10 + i * ((h - horizon) / 20) + Math.sin(t * 0.8 + i * 2.1) * 3;
    const xx = ((i * 149 + t * 14) % (w + 160)) - 80;
    const ln = 26 + (i % 5) * 22;
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 1.3 + i);
    ctx.beginPath();
    ctx.moveTo(xx, yy);
    ctx.lineTo(xx + ln * u, yy);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawIsland() {
  const ix = w * 0.14;
  ctx.fillStyle = '#1c4f55';
  ctx.beginPath();
  ctx.ellipse(ix, horizon + 2, 90 * u, 14 * u, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f4ede0';
  ctx.fillRect(ix - 5 * u, horizon - 30 * u, 10 * u, 30 * u);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(ix - 5 * u, horizon - 22 * u, 10 * u, 7 * u);
  ctx.beginPath();
  ctx.arc(ix, horizon - 32 * u, 6 * u, Math.PI, 0);
  ctx.fill();
}

function drawWaterShadow() {
  ctx.fillStyle = 'rgba(8, 40, 46, 0.35)';
  ctx.beginPath();
  ctx.ellipse(boatX, waterline + 10 * u, 120 * u, 14 * u, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWake() {
  const sternX = boatX - dir * 82 * u; // astern, opposite her heading
  const strength = Math.min(1, wake);
  if (strength < 0.03) return;
  const len = (70 + 340 * strength) * u;
  const spread = (16 + 120 * strength) * u;
  ctx.lineCap = 'round';
  for (let s = -1; s <= 1; s += 2) {
    const grad = ctx.createLinearGradient(sternX, waterline, sternX - dir * len, waterline + s * spread);
    grad.addColorStop(0, 'rgba(243, 249, 248, 0.85)');
    grad.addColorStop(1, 'rgba(243, 249, 248, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = (2.4 + 3.2 * strength) * u;
    ctx.beginPath();
    ctx.moveTo(sternX, waterline + 3 * u);
    ctx.quadraticCurveTo(
      sternX - dir * len * 0.5,
      waterline + s * spread * 0.42 + 4 * u,
      sternX - dir * len,
      waterline + s * spread + 6 * u
    );
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(243, 249, 248, 0.5)';
  for (let i = 0; i < 10; i++) {
    const f = i / 10;
    const fx = sternX - dir * f * len + Math.sin(i * 12.9) * 12 * u;
    const fy = waterline + 4 + Math.sin(i * 7.3) * spread * 0.32 * f + f * 2;
    ctx.globalAlpha = (1 - f) * 0.4 * strength;
    ctx.beginPath();
    ctx.arc(fx, fy, (1.4 + 2.2 * Math.abs(Math.sin(i * 5.1))) * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBoat(t) {
  const L = 150 * u;
  const mastH = 300 * u;
  ctx.save();
  // pressed hull: the harder she heels, the deeper the deck sits at the water
  ctx.translate(boatX, waterline + 12 * u * (Math.abs(heel) / HEEL_MAX));
  // heel leans the mast to leeward in the world; the mirror then turns the whole rig,
  // hull, sails and pennant, to point the way she travels
  ctx.rotate((heel * Math.PI) / 180);
  ctx.scale(dir, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const belly = heelSide * dir; // sails billow to leeward, away from the wind's side

  // mast and boom
  ctx.strokeStyle = '#33241d';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(L * 0.05, -14 * u);
  ctx.lineTo(L * 0.02, -mastH);
  ctx.stroke();
  ctx.lineWidth = 3.5 * u;
  ctx.beginPath();
  ctx.moveTo(L * 0.06, -22 * u);
  ctx.lineTo(-L * 0.5, -30 * u);
  ctx.stroke();

  // mainsail: cambered by the wind, flapping when it luffs
  const headX = L * 0.03;
  const headY = -mastH + 6 * u;
  const clkX = -L * 0.5;
  const clkY = -30 * u;
  const camber = (5 + 34 * wind) * u * (1 - flutter * 0.85);
  const wag = Math.sin(t * 21) * 22 * u * flutter;
  ctx.fillStyle = SAIL;
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.quadraticCurveTo((headX + clkX) / 2 - camber * belly + wag, (headY + clkY) / 2 + 10 * u, clkX + wag * 0.6, clkY);
  ctx.lineTo(L * 0.06, -18 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(196, 182, 158, 0.45)';
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.quadraticCurveTo((headX + clkX) / 2 - camber * 0.5 * belly + wag, (headY + clkY) / 2 + 2 * u, L * 0.045, -20 * u);
  ctx.closePath();
  ctx.fill();

  // jib
  const tackX = L * 0.62;
  const tackY = -10 * u;
  ctx.fillStyle = SAIL;
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.quadraticCurveTo(
    (headX + tackX) / 2 + (10 + 26 * wind) * u * belly,
    (headY + tackY) / 2 + 8 * u,
    tackX,
    tackY
  );
  ctx.lineTo(L * 0.2, -40 * u);
  ctx.closePath();
  ctx.fill();

  // pennant at the masthead
  ctx.fillStyle = ACCENT;
  const pw = Math.sin(t * 6) * 4 * u;
  ctx.beginPath();
  ctx.moveTo(headX, headY - 2 * u);
  ctx.lineTo(headX - (18 + wind * 8) * u, headY - 6 * u + pw);
  ctx.lineTo(headX, headY - 10 * u);
  ctx.closePath();
  ctx.fill();

  // hull
  ctx.fillStyle = HULL;
  ctx.beginPath();
  ctx.moveTo(-L * 0.55, -14 * u);
  ctx.quadraticCurveTo(-L * 0.62, 2 * u, -L * 0.4, 15 * u);
  ctx.quadraticCurveTo(0, 27 * u, L * 0.46, 13 * u);
  ctx.quadraticCurveTo(L * 0.6, 5 * u, L * 0.62, -12 * u);
  ctx.quadraticCurveTo(L * 0.2, -21 * u, -L * 0.55, -14 * u);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 106, 56, 0.8)';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, 13 * u);
  ctx.quadraticCurveTo(0, 24 * u, L * 0.44, 11 * u);
  ctx.stroke();
  ctx.strokeStyle = RAIL;
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(-L * 0.55, -14 * u);
  ctx.quadraticCurveTo(L * 0.2, -21 * u, L * 0.62, -12 * u);
  ctx.stroke();

  // cabin with portholes
  ctx.fillStyle = RAIL;
  ctx.beginPath();
  ctx.roundRect(-L * 0.18, -34 * u, L * 0.3, 20 * u, 4 * u);
  ctx.fill();
  ctx.fillStyle = HULL;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-L * 0.12 + i * L * 0.09, -24 * u, 2.6 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSpray() {
  if (sprayPower < 0.02) return;
  ctx.fillStyle = 'rgba(246, 250, 250, 0.85)';
  for (let i = 0; i < spray.length; i++) {
    const p = spray[i];
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life) * 0.8 * sprayPower;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function draw(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(1, SKY_LOW);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 1);

  const sunX = w * 0.72;
  const sunY = horizon - h * 0.1;
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, h * 0.34);
  glow.addColorStop(0, 'rgba(255, 222, 158, 0.55)');
  glow.addColorStop(1, 'rgba(255, 222, 158, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - h * 0.4, sunY - h * 0.4, h * 0.8, h * 0.8);

  drawClouds(t);
  drawSea(t);
  drawIsland();
  drawWaterShadow();
  drawWake();
  drawBoat(t);
  drawSpray();
}

let prev = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - prev) / 1000));
  prev = nowMs;
  const t = nowMs / 1000;
  step(dt, t);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
