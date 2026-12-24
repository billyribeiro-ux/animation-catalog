/**
 * Ice-skate carve. A follower with bicycle-style steering chases the cursor: it aims at a
 * weaving rendezvous point around the cursor, so momentum bends every approach into a long
 * S-carve. Grooves, ice chips, skid scrapes and settled snow are painted once into a
 * persistent layer; only live particles and the skate redraw each frame. A hard cursor
 * flick after the cursor has been still commands a hockey stop: the blade yaws sideways,
 * a snow cloud bursts, and the flakes settle onto the groove.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TURN_RATE = 6.0; // rad/s the blade can steer
const MAX_SPEED = 560; // px/s top glide speed
const WEAVE_AMP = 130; // px lateral weave around the straight line
const WEAVE_LEN = 420; // px of travel per weave period
const S_ANG = 0.68; // rad the opening pass swings the blade tangent: the S bends
const S_HOLD = 4.9; // rad of weave phase the opening pass holds at full strength
const S_DONE = 6.8; // rad of weave phase where the opening S hands over to homing
const ARRIVE_R = 30; // px: close enough to the cursor to rest
const FLICK_DIST = 100; // px of sudden cursor travel that commands a hockey stop
const IDLE_FOR_FLICK = 0.25; // s the cursor must have been still before a flick counts
const CHIP_TURN = 1.15; // rad/s of steering that starts throwing chips
const SNOW_COUNT = 130; // puffs in the hockey-stop burst
const PX_PER_M = 42; // ice pixels per metre, for the readout
const SKATE_S = 1.45; // skate size multiplier
const START = { x: 1010, y: 510 }; // where the skate rests before the first glide
const COPY_RECT = { x: 36, y: 56, w: 560, h: 320 }; // blade and trail stay off the copy
// ---------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;
const TAU = Math.PI * 2;

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bg = document.createElement('canvas');
const bgx = bg.getContext('2d');
const layer = document.createElement('canvas'); // persistent ice: grooves, skids, settled snow
const lx = layer.getContext('2d');

let w = 1;
let h = 1;
let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapPi = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};

let seed = 9;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function rrect(g, x, y, ww, hh, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + ww, y, x + ww, y + hh, r);
  g.arcTo(x + ww, y + hh, x, y + hh, r);
  g.arcTo(x, y + hh, x, y, r);
  g.arcTo(x, y, x + ww, y, r);
  g.closePath();
}

function makeSprite(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}
const puffSprite = makeSprite(64, 'rgba(240,246,251,0.85)', 'rgba(240,246,251,0)');
const mistSprite = makeSprite(48, 'rgba(198,222,238,0.5)', 'rgba(198,222,238,0)');

// Shore silhouette, sampled once so every rebuild is identical.
const SHORE = [];
for (let x = 640; x <= W + 24; x += 24) {
  SHORE.push({ x, y: 146 + Math.sin(x * 0.011) * 7 + rnd() * 10 });
}
const CONIFERS = [];
for (let i = 0; i < 7; i++) {
  CONIFERS.push({ x: 700 + rnd() * 520, h: 16 + rnd() * 16, w: 9 + rnd() * 7 });
}

function buildBackground() {
  bgx.setTransform(1, 0, 0, 1, 0, 0);
  bgx.fillStyle = '#0a141e';
  bgx.fillRect(0, 0, bg.width, bg.height);
  bgx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  const ice = bgx.createLinearGradient(0, 0, 0, H);
  ice.addColorStop(0, '#0e1b28');
  ice.addColorStop(0.45, '#0b1622');
  ice.addColorStop(1, '#0d1a26');
  bgx.fillStyle = ice;
  bgx.fillRect(0, 0, W, H);

  // pale low sun with a halo and its long mirror smear on the ice
  const halo = bgx.createRadialGradient(1002, 100, 0, 1002, 100, 210);
  halo.addColorStop(0, 'rgba(216,234,244,0.20)');
  halo.addColorStop(1, 'rgba(216,234,244,0)');
  bgx.fillStyle = halo;
  bgx.fillRect(790, -110, 430, 430);
  bgx.fillStyle = 'rgba(234,243,248,0.55)';
  bgx.beginPath();
  bgx.arc(1002, 100, 24, 0, TAU);
  bgx.fill();
  const smear = bgx.createLinearGradient(0, 130, 0, 460);
  smear.addColorStop(0, 'rgba(200,224,240,0.10)');
  smear.addColorStop(1, 'rgba(200,224,240,0)');
  bgx.fillStyle = smear;
  bgx.fillRect(962, 130, 80, 330);

  // far shore, right half only so the copy keeps clear sky
  bgx.fillStyle = '#0a1119';
  bgx.beginPath();
  bgx.moveTo(640, 168);
  for (const p of SHORE) bgx.lineTo(p.x, p.y);
  bgx.lineTo(W + 24, 176);
  bgx.lineTo(W + 24, 128);
  bgx.lineTo(640, 128);
  bgx.closePath();
  bgx.fill();
  bgx.fillStyle = '#0c1520';
  for (const t of CONIFERS) {
    const base = 152 + Math.sin(t.x * 0.011) * 7;
    bgx.beginPath();
    bgx.moveTo(t.x, base - t.h);
    bgx.lineTo(t.x - t.w, base + 2);
    bgx.lineTo(t.x + t.w, base + 2);
    bgx.closePath();
    bgx.fill();
  }
  bgx.fillStyle = 'rgba(6,12,18,0.5)';
  bgx.fillRect(640, 168, W - 640, 26);

  // broad mirror glare across the sheet of ice
  bgx.save();
  bgx.translate(700, 430);
  bgx.rotate(-0.3);
  const glare = bgx.createLinearGradient(-900, 0, 900, 0);
  glare.addColorStop(0, 'rgba(190,215,235,0)');
  glare.addColorStop(0.5, 'rgba(190,215,235,0.075)');
  glare.addColorStop(1, 'rgba(190,215,235,0)');
  bgx.fillStyle = glare;
  bgx.fillRect(-900, -70, 1800, 140);
  bgx.restore();
  bgx.fillStyle = 'rgba(200,224,240,0.05)';
  bgx.fillRect(80, 508, 640, 2);
  bgx.fillRect(420, 574, 700, 2);
  bgx.fillRect(140, 646, 520, 2);

  const vig = bgx.createRadialGradient(640, 360, 320, 640, 360, 860);
  vig.addColorStop(0, 'rgba(4,8,12,0)');
  vig.addColorStop(1, 'rgba(4,8,12,0.55)');
  bgx.fillStyle = vig;
  bgx.fillRect(0, 0, W, H);
}

function resize() {
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  for (const c of [canvas, bg, layer]) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  scale = Math.min(w / W, h / H);
  ox = (w - W * scale) / 2;
  oy = (h - H * scale) / 2;
  for (const g of [ctx, bgx, lx]) g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  buildBackground();
}

// --- state ------------------------------------------------------------------------------------
const ptr = { x: 0, y: 0, has: false };
const skate = {
  x: START.x,
  y: START.y,
  heading: -Math.PI * 0.75,
  speed: 0,
  mode: 'rest', // rest | glide | stop
  weavePhase: 0,
  yaw: 0,
  yawSide: 1,
  stopT: 0,
  pitch: 0,
  turnSign: 1,
  firstGlide: true, // opening pass: the weave is held through one full S period
};
const trail = []; // carved groove points, painted as they are laid
const chips = []; // airborne ice chips
const puffs = []; // airborne snow
const mist = []; // spray mist
let lastMoveT = -10;

function clampSkateOut() {
  const m = 26;
  const rx = COPY_RECT.x - m;
  const ry = COPY_RECT.y - m;
  const rw = COPY_RECT.w + m * 2;
  const rh = COPY_RECT.h + m * 2;
  const s = skate;
  if (s.x > rx && s.x < rx + rw && s.y > ry && s.y < ry + rh) {
    const dl = s.x - rx;
    const dr = rx + rw - s.x;
    const dtp = s.y - ry;
    const db = ry + rh - s.y;
    const mn = Math.min(dl, dr, dtp, db);
    if (mn === dtp) s.y = ry;
    else if (mn === db) s.y = ry + rh;
    else if (mn === dl) s.x = rx;
    else s.x = rx + rw;
  }
}

function clampOffCopy(p, m) {
  const rx = COPY_RECT.x - m;
  const ry = COPY_RECT.y - m;
  const rw = COPY_RECT.w + m * 2;
  const rh = COPY_RECT.h + m * 2;
  if (p.x > rx && p.x < rx + rw && p.y > ry && p.y < ry + rh) {
    const dl = p.x - rx;
    const dr = rx + rw - p.x;
    const dtp = p.y - ry;
    const db = ry + rh - p.y;
    const mn = Math.min(dl, dr, dtp, db);
    if (mn === dtp) p.y = ry;
    else if (mn === db) p.y = ry + rh;
    else if (mn === dl) p.x = rx;
    else p.x = rx + rw;
  }
  return p;
}

function keepOffCopy(p) {
  return clampOffCopy(p, 80);
}

function layGroove(x, y, width, side) {
  const lastP = trail[trail.length - 1];
  trail.push({ x, y, w: width });
  if (!lastP) return;
  const dx = x - lastP.x;
  const dy = y - lastP.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const outX = -side * nx; // shavings pile on the outside of the carve
  const outY = -side * ny;
  lx.lineCap = 'round';
  // pale shoulder of shaved snow pushed out of the bite
  lx.strokeStyle = 'rgba(190, 215, 235, 0.12)';
  lx.lineWidth = width * 0.85;
  lx.beginPath();
  lx.moveTo(lastP.x + outX * width * 0.68, lastP.y + outY * width * 0.68);
  lx.lineTo(x + outX * width * 0.68, y + outY * width * 0.68);
  lx.stroke();
  // the groove itself: a broad dark bite
  lx.strokeStyle = 'rgba(5, 12, 20, 0.62)';
  lx.lineWidth = width;
  lx.beginPath();
  lx.moveTo(lastP.x, lastP.y);
  lx.lineTo(x, y);
  lx.stroke();
  // bitten lips: bright shaved edges, scalloped segment to segment
  const j1 = 0.6 + rnd() * 1.8;
  const j2 = 0.6 + rnd() * 1.8;
  lx.lineWidth = 1.6;
  lx.strokeStyle = 'rgba(168, 204, 228, 0.42)';
  lx.beginPath();
  lx.moveTo(lastP.x + nx * (width * 0.5 + j1), lastP.y + ny * (width * 0.5 + j1));
  lx.lineTo(x + nx * (width * 0.5 + j2), y + ny * (width * 0.5 + j2));
  lx.stroke();
  lx.lineWidth = 1.2;
  lx.strokeStyle = 'rgba(168, 204, 228, 0.26)';
  lx.beginPath();
  lx.moveTo(lastP.x - nx * (width * 0.5 + j2), lastP.y - ny * (width * 0.5 + j2));
  lx.lineTo(x - nx * (width * 0.5 + j1), y - ny * (width * 0.5 + j1));
  lx.stroke();
  // fresh shavings scattered along the outer lip
  if (rnd() < 0.65) {
    const t = rnd();
    const off = width * 0.5 + 2 + rnd() * 3.5;
    lx.fillStyle = 'rgba(222, 236, 246, ' + (0.26 + rnd() * 0.3).toFixed(2) + ')';
    lx.fillRect(lastP.x + dx * t + outX * off - 1.6, lastP.y + dy * t + outY * off - 1.1, 3.2, 2.2);
  }
}

function paintSkid(x1, y1, x2, y2, width) {
  lx.lineCap = 'round';
  lx.strokeStyle = 'rgba(228, 240, 248, 0.28)';
  lx.lineWidth = width;
  lx.beginPath();
  lx.moveTo(x1, y1);
  lx.lineTo(x2, y2);
  lx.stroke();
  lx.strokeStyle = 'rgba(182, 206, 224, 0.22)';
  lx.lineWidth = width * 0.45;
  lx.beginPath();
  lx.moveTo(x1, y1);
  lx.lineTo(x2, y2);
  lx.stroke();
}

function throwChips(n, spread) {
  const s = skate;
  const out = s.heading - s.turnSign * (Math.PI / 2);
  for (let i = 0; i < n; i++) {
    if (chips.length > 200) break;
    const a = out + (Math.random() - 0.5) * spread;
    const sp = 150 + Math.random() * 220;
    chips.push({
      x: s.x,
      y: s.y,
      vx: Math.cos(a) * sp - Math.cos(s.heading) * 50,
      vy: Math.sin(a) * sp - Math.sin(s.heading) * 50,
      t: 0,
      life: 0.55 + Math.random() * 0.3,
      s: 2.8 + Math.random() * 2.4,
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 14,
    });
  }
}

function spawnMist() {
  const s = skate;
  if (mist.length > 130) return;
  mist.push({
    x: s.x - Math.cos(s.heading) * 60,
    y: s.y - Math.sin(s.heading) * 60,
    vx: -Math.cos(s.heading) * 40 + (Math.random() - 0.5) * 50,
    vy: -Math.sin(s.heading) * 40 + (Math.random() - 0.5) * 50,
    t: 0,
    life: 0.4 + Math.random() * 0.2,
    s: 11 + Math.random() * 13,
  });
}

function startHockeyStop() {
  const s = skate;
  s.firstGlide = false; // a stop ends the opening pass
  const hx = Math.cos(s.heading);
  const hy = Math.sin(s.heading);
  let side = Math.sign(hy * (ptr.x - s.x) - hx * (ptr.y - s.y)) || 1;
  // throw the cloud away from the copy block
  const awayX = s.x - (COPY_RECT.x + COPY_RECT.w / 2);
  const awayY = s.y - (COPY_RECT.y + COPY_RECT.h / 2);
  const awayLen = Math.hypot(awayX, awayY) || 1;
  if (
    (Math.cos(s.heading + side * (Math.PI / 2)) * awayX +
      Math.sin(s.heading + side * (Math.PI / 2)) * awayY) /
      awayLen <
    0.15
  ) {
    side = -side;
  }
  s.mode = 'stop';
  s.stopT = 0;
  s.yawSide = side;
  s.speed = Math.max(s.speed, 240);
  const perp = s.heading + side * (Math.PI / 2);
  for (let i = 0; i < SNOW_COUNT; i++) {
    const a = perp + (Math.random() - 0.5) * 2.0;
    const sp = 70 + Math.random() * 270;
    puffs.push({
      x: s.x + hx * 40,
      y: s.y + hy * 40,
      vx: Math.cos(a) * sp + hx * 60,
      vy: Math.sin(a) * sp + hy * 60,
      s: 7 + Math.random() * 14,
      life: 0.7 + Math.random() * 0.9,
      t: 0,
    });
  }
}

// --- simulation -------------------------------------------------------------------------------
function step(dt) {
  const s = skate;
  if (s.mode === 'stop') {
    s.stopT += dt;
    if (s.stopT < 0.24) {
      const k = 1 - s.stopT / 0.24;
      const v = 560 * k * k;
      const px = s.x;
      const py = s.y;
      s.x += Math.cos(s.heading) * v * dt;
      s.y += Math.sin(s.heading) * v * dt;
      clampSkateOut();
      paintSkid(px, py, s.x, s.y, 8 + 26 * k);
    }
    s.yaw = Math.min(1, s.stopT / 0.16);
    s.pitch = lerp(s.pitch, s.yawSide * 0.14, Math.min(1, dt * 8));
    if (s.stopT < 0.9 && Math.random() < dt * 22) {
      const a = s.heading + s.yawSide * (Math.PI / 2) + (Math.random() - 0.5) * 1.6;
      const sp = 60 + Math.random() * 190;
      puffs.push({
        x: s.x,
        y: s.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        s: 6 + Math.random() * 12,
        life: 0.6 + Math.random() * 0.8,
        t: 0,
      });
    }
    if (s.stopT > 1.3) s.mode = 'glide';
    return;
  }
  s.yaw = Math.max(0, s.yaw - dt * 2.4);
  s.pitch = lerp(s.pitch, 0, Math.min(1, dt * 3));
  if (!ptr.has) {
    s.speed = Math.max(0, s.speed - dt * 500);
    return;
  }
  const dx = ptr.x - s.x;
  const dy = ptr.y - s.y;
  const dist = Math.hypot(dx, dy);
  const toT = Math.atan2(dy, dx);
  const env = clamp01(dist / 700) * clamp01((dist - 140) / 300);
  let toA;
  if (s.firstGlide) {
    // opening pass: steer the blade tangent through one full sine period, laying two
    // equal bends, then hand over to the weaving rendezvous homing so it still settles
    const fade = clamp01((S_DONE - s.weavePhase) / (S_DONE - S_HOLD));
    toA = toT + Math.sin(s.weavePhase) * S_ANG * fade;
    if (s.weavePhase >= S_DONE || dist < ARRIVE_R) s.firstGlide = false;
  } else {
    const off = Math.sin(s.weavePhase) * WEAVE_AMP * env;
    const aim = keepOffCopy({
      x: ptr.x + Math.cos(toT + Math.PI / 2) * off,
      y: ptr.y + Math.sin(toT + Math.PI / 2) * off,
    });
    toA = Math.atan2(aim.y - s.y, aim.x - s.x);
  }
  const err = wrapPi(toA - s.heading);
  const turned = Math.max(-TURN_RATE * dt, Math.min(TURN_RATE * dt, err));
  s.heading += turned;
  s.turnSign = Math.sign(turned) || s.turnSign;
  const turnRate = Math.abs(turned) / Math.max(dt, 1e-4);
  s.pitch = lerp(
    s.pitch,
    Math.max(-0.16, Math.min(0.16, -Math.sign(turned) * turnRate * 0.05)),
    Math.min(1, dt * 6)
  );
  const vT = MAX_SPEED * clamp01(dist / 300);
  s.speed += (vT - s.speed) * Math.min(1, dt * 3.0);
  if (dist < ARRIVE_R + 6) s.speed = Math.min(s.speed, 130 * clamp01((dist - 6) / ARRIVE_R) + 18);
  if (dist > ARRIVE_R) {
    const stepLen = s.speed * dt;
    s.x += Math.cos(s.heading) * stepLen;
    s.y += Math.sin(s.heading) * stepLen;
    clampSkateOut();
    s.weavePhase += (stepLen * TAU) / WEAVE_LEN;
    const lastP = trail[trail.length - 1];
    if (!lastP || Math.hypot(s.x - lastP.x, s.y - lastP.y) >= 5) {
      layGroove(s.x, s.y, 8 + 4 * clamp01(turnRate / 2.6) * clamp01(s.speed / 420), s.turnSign);
    }
    if (turnRate > CHIP_TURN && s.speed > 240 && Math.random() < dt * 28) throwChips(5, 1.5);
    if (s.speed > 330 && Math.random() < dt * 22) throwChips(2, 0.7);
    if (s.speed > 340 && Math.random() < dt * 30) spawnMist();
    s.mode = 'glide';
  } else if (s.speed < 90) {
    s.speed = 0;
    s.mode = 'rest';
  }
}

function updateParticles(dt) {
  for (let i = chips.length - 1; i >= 0; i--) {
    const p = chips[i];
    p.t += dt;
    p.vy += 300 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    clampOffCopy(p, 12); // keep the chip fan clear of the copy block
    if (p.t >= p.life) {
      lx.fillStyle = 'rgba(222, 236, 246, 0.55)';
      lx.fillRect(p.x - 2, p.y - 1.5, 4, 3);
      chips.splice(i, 1);
    }
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.t += dt;
    const drag = Math.exp(-2.1 * dt);
    p.vx *= drag;
    p.vy *= drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (
      p.x > COPY_RECT.x - 12 &&
      p.x < COPY_RECT.x + COPY_RECT.w + 12 &&
      p.y > COPY_RECT.y - 12 &&
      p.y < COPY_RECT.y + COPY_RECT.h + 12
    ) {
      p.x = COPY_RECT.x - 12; // keep the settling cloud out of the copy block
    }
    if (p.t >= p.life) {
      lx.globalAlpha = 0.32;
      lx.drawImage(puffSprite, p.x - p.s * 1.5, p.y - p.s * 1.5, p.s * 3, p.s * 3);
      lx.globalAlpha = 1;
      puffs.splice(i, 1);
    }
  }
  for (let i = mist.length - 1; i >= 0; i--) {
    const p = mist[i];
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampOffCopy(p, 24);
    if (p.t >= p.life) mist.splice(i, 1);
  }
}

// --- drawing ----------------------------------------------------------------------------------
function bootSilhouette() {
  ctx.fillStyle = '#0c1620';
  ctx.beginPath();
  ctx.moveTo(-64, -6);
  ctx.lineTo(-64, -80);
  ctx.quadraticCurveTo(-60, -90, -46, -90);
  ctx.lineTo(30, -88);
  ctx.quadraticCurveTo(66, -84, 66, -50);
  ctx.quadraticCurveTo(66, -30, 48, -26);
  ctx.lineTo(-40, -22);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-84, -9, 172, 8);
}

function drawBladeAndBoot() {
  // blade with a steel gradient and a bright glint along its top edge
  const steel = ctx.createLinearGradient(0, -16, 0, 2);
  steel.addColorStop(0, '#eef4f8');
  steel.addColorStop(0.55, '#9fb2bf');
  steel.addColorStop(1, '#5d6f7c');
  ctx.strokeStyle = steel;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-84, -3);
  ctx.bezierCurveTo(-40, -8, 40, -8, 72, -7);
  ctx.quadraticCurveTo(84, -6, 88, -13);
  ctx.stroke();
  const glint = ctx.createLinearGradient(-52, 0, 52, 0);
  glint.addColorStop(0, 'rgba(255,255,255,0)');
  glint.addColorStop(0.5, 'rgba(255,255,255,0.95)');
  glint.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = glint;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-52, -7.5);
  ctx.lineTo(52, -7);
  ctx.stroke();

  // stanchions
  ctx.fillStyle = '#232d38';
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (const [x1, x2] of [[-52, -34], [44, 62]]) {
    ctx.beginPath();
    ctx.moveTo(x1, -6);
    ctx.lineTo(x1 + 4, -28);
    ctx.lineTo(x2, -28);
    ctx.lineTo(x2 - 4, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // boot
  ctx.fillStyle = '#1c2833';
  rrect(ctx, -64, -88, 130, 64, 16);
  ctx.fill();
  ctx.fillStyle = '#26343f';
  ctx.beginPath();
  ctx.ellipse(42, -36, 30, 22, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#16202a';
  rrect(ctx, -64, -88, 36, 64, 15);
  ctx.fill();
  ctx.fillStyle = 'rgba(53, 72, 90, 0.9)';
  ctx.beginPath();
  ctx.moveTo(-18, -84);
  ctx.lineTo(30, -84);
  ctx.lineTo(22, -48);
  ctx.lineTo(-12, -48);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e9e2d2';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = -14 + i * 10;
    ctx.beginPath();
    ctx.moveTo(x, -80);
    ctx.lineTo(x + 9, -52);
    ctx.moveTo(x + 9, -80);
    ctx.lineTo(x, -52);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(196, 80, 46, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-60, -38);
  ctx.lineTo(58, -38);
  ctx.stroke();
  ctx.fillStyle = '#121a22';
  rrect(ctx, -58, -96, 46, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#c4502e';
  ctx.beginPath();
  ctx.arc(52, -70, 3.2, 0, TAU);
  ctx.fill();
}

function drawSkate() {
  const s = skate;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading);
  if (Math.cos(s.heading) < 0) ctx.scale(-1, -1);
  ctx.rotate(s.yawSide * s.yaw * 1.05 + s.pitch * 0.6);
  ctx.scale(SKATE_S, SKATE_S);

  // mirror reflection in the ice
  ctx.save();
  ctx.translate(0, 12);
  ctx.scale(1, -0.5);
  ctx.globalAlpha = 0.08;
  bootSilhouette();
  ctx.restore();
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(3, 9, 14, 0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 96, 9, 0, 0, TAU);
  ctx.fill();

  drawBladeAndBoot();

  // breath fog at the toe
  ctx.globalAlpha = 0.1;
  ctx.drawImage(mistSprite, 78, -108, 46, 46);
  ctx.globalAlpha = 0.08;
  ctx.drawImage(mistSprite, 104, -128, 30, 30);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawChipHud() {
  const s = skate;
  let value;
  if (s.mode === 'stop') value = 'HOCKEY STOP · SNOW SETTLING';
  else if (s.mode === 'glide') value = 'CARVING · ' + (s.speed / PX_PER_M).toFixed(1) + ' M/S';
  else if (trail.length === 0) value = 'MIRROR ICE · 0.0 M/S';
  else value = 'AT REST · 0.0 M/S';
  ctx.fillStyle = 'rgba(7, 13, 19, 0.78)';
  rrect(ctx, 978, 650, 270, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 205, 225, 0.22)';
  ctx.lineWidth = 1;
  rrect(ctx, 978.5, 650.5, 269, 45, 10);
  ctx.stroke();
  ctx.fillStyle = '#7d93a5';
  ctx.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('B L A D E', 1000, 668);
  ctx.fillStyle = '#e2ecf4';
  ctx.font = "500 13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(value, 1000, 686);
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, 0, 0);
  ctx.drawImage(layer, 0, 0);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  for (const p of mist) {
    ctx.globalAlpha = (1 - p.t / p.life) * 0.22;
    ctx.drawImage(mistSprite, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
  }
  for (const p of chips) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = 'rgba(228, 240, 248, 0.92)';
    ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    ctx.restore();
  }
  for (const p of puffs) {
    ctx.globalAlpha = Math.sin(Math.PI * clamp01(p.t / p.life)) * 0.55;
    ctx.drawImage(puffSprite, p.x - p.s * 1.2, p.y - p.s * 1.2, p.s * 2.4, p.s * 2.4);
  }
  ctx.globalAlpha = 1;

  drawSkate();
  drawChipHud();
}

// --- input ------------------------------------------------------------------------------------
function toDesign(cx, cy) {
  return { x: (cx - ox) / scale, y: (cy - oy) / scale };
}

const burst = { active: false, x: 0, y: 0 };
let prevPX = null;
let prevPY = null;

window.addEventListener('pointermove', (e) => {
  const p = toDesign(e.clientX, e.clientY);
  const now = performance.now() / 1000;
  const idle = now - lastMoveT;
  if (idle > IDLE_FOR_FLICK) {
    // the cursor had been still: measure the next burst from where it stood
    burst.active = prevPX !== null;
    burst.x = prevPX === null ? p.x : prevPX;
    burst.y = prevPY === null ? p.y : prevPY;
  }
  prevPX = p.x;
  prevPY = p.y;
  ptr.x = p.x;
  ptr.y = p.y;
  ptr.has = true;
  if (burst.active && trail.length > 0 && skate.mode !== 'stop') {
    if (Math.hypot(p.x - burst.x, p.y - burst.y) > FLICK_DIST) {
      burst.active = false;
      const toNew = Math.atan2(p.y - skate.y, p.x - skate.x);
      const aligned = Math.abs(wrapPi(toNew - skate.heading));
      // a slow blade has no momentum to carry into a lead, so its flick is always a stop
      if (skate.mode === 'rest' || skate.speed < 160 || aligned > 0.6) startHockeyStop();
    }
  }
  lastMoveT = now;
});

// --- loop -------------------------------------------------------------------------------------
let lastT = -1;
function frame(nowMs) {
  const t = nowMs / 1000; // the clock enters in milliseconds; divide once, here
  if (lastT < 0) lastT = t;
  const dt = Math.min(0.05, t - lastT);
  lastT = t;
  step(dt);
  updateParticles(dt);
  render();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
render();
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
  requestAnimationFrame(frame);
});
