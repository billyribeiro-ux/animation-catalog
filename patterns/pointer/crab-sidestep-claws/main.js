/**
 * Rock crab sidestep. The crab's carapace long axis stays along its travel, so
 * every move reads as a sideways scuttle while its stalked eyes and claw arms
 * swing to face the cursor. A calm cursor is followed at a polite standoff with
 * the claws rising as it nears. A poke (pointerdown within range, or a very
 * fast close approach) snaps a defensive pinch, kicks sand, and retreats along
 * the same sideways gait before holding the wide-claw pose.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STANDOFF = 170; // px the crab keeps from a calm cursor
const CRUISE = 240; // px/s follow speed
const POKE_RANGE = 340; // px within which a poke startles the crab
const DART_SPEED = 1100; // px/s closing speed that also counts as a poke
const RETREAT = 190; // px of defensive retreat
const RETREAT_T = 0.95; // seconds the retreat runs (near-linear, so blur reads)
const HOLD_T = 1.55; // seconds the wide-claw defensive pose is held
const KICK_COUNT = 48; // sand grains in one kick
const SCALE = 1.5; // the crab and its effects draw 1.5x, so the figure carries the frame
const SHELL = '#c25a2e';
const SHELL_DARK = '#8a3a1c';
const LIMB = '#96421f';
const LIMB_DARK = '#6e2f15';
const CLAW_TIP = '#f2e3c8';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let sandGrad = null;

function layout() {
  width = Math.max(320, stage.clientWidth);
  height = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sandGrad = ctx.createLinearGradient(0, height * 0.2, 0, height);
  sandGrad.addColorStop(0, '#c3b298');
  sandGrad.addColorStop(0.35, '#cdbfa3');
  sandGrad.addColorStop(1, '#dbcfb6');
}

// --- scene helpers ----------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function drawWater(t) {
  const foamY = height * 0.3; // tide line lower in the frame: the closer view keeps the crab on the wet sand
  ctx.fillStyle = '#9db6a8';
  ctx.fillRect(0, 0, width, foamY);
  ctx.fillStyle = '#8fa89b';
  ctx.fillRect(0, 0, width, foamY * 0.4);
  // drifting light streaks on the water
  ctx.fillStyle = 'rgba(233, 242, 230, 0.14)';
  for (let i = 0; i < 6; i++) {
    const y = 12 + i * (foamY * 0.13);
    const w = 120 + (i * 37) % 150;
    const x = ((t * (9 + i * 2) + i * 210) % (width + 280)) - 200;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 5 + (i % 3) * 2, 4);
    ctx.fill();
  }
  // foam edge: scalloped band
  ctx.fillStyle = 'rgba(244, 239, 224, 0.92)';
  ctx.beginPath();
  ctx.moveTo(0, foamY);
  for (let x = 0; x <= width + 26; x += 26) {
    const r = (x / 26) % 2 === 0 ? 13 : 9;
    ctx.arc(x + 13, foamY, r, Math.PI, 0, false);
  }
  ctx.lineTo(width, foamY + 10);
  ctx.lineTo(0, foamY + 10);
  ctx.closePath();
  ctx.fill();
  // broken foam lines below the edge
  ctx.strokeStyle = 'rgba(244, 239, 224, 0.5)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let row = 0; row < 2; row++) {
    const y = foamY + 22 + row * 20;
    const drift = (t * (4 + row * 2)) % 64;
    for (let x = -64 + drift; x < width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 30 + row * 10, y);
      ctx.stroke();
    }
  }
  // wet reflective band
  ctx.fillStyle = 'rgba(140, 122, 96, 0.28)';
  ctx.fillRect(0, foamY + 10, width, 64);
}

function drawSand() {
  ctx.fillStyle = sandGrad;
  ctx.fillRect(0, height * 0.2, width, height * 0.8);
  // ripple arcs, kept to the right and lower edges so the copy keeps clear ground
  ctx.strokeStyle = 'rgba(90, 72, 52, 0.09)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const x = width * (0.5 + i * 0.11);
    const y = height * (0.78 + (i % 3) * 0.06);
    ctx.beginPath();
    ctx.arc(x, y, 90 + i * 26, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // pebbles and a shell, off the copy block
  const stones = [
    [0.1, 0.87, 20, 14],
    [0.155, 0.93, 13, 10],
    [0.88, 0.9, 17, 12],
  ];
  for (const [fx, fy, r, sq] of stones) {
    const x = fx * width;
    const y = fy * height;
    ctx.fillStyle = 'rgba(60, 46, 32, 0.18)';
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 5, r, sq * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a3906f';
    ctx.beginPath();
    ctx.ellipse(x, y, r, sq, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8f7c5e';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.25, y - sq * 0.2, r * 0.5, sq * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const sx = 0.3 * width;
  const sy = 0.93 * height;
  ctx.fillStyle = '#bfae8e';
  ctx.beginPath();
  ctx.arc(sx, sy, 11, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 72, 52, 0.5)';
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(sx, sy - 1);
    ctx.lineTo(sx + i * 5, sy - 10 + Math.abs(i) * 2);
    ctx.stroke();
  }
}

// --- state ------------------------------------------------------------------------------------
const S = {
  cursor: null,
  mode: 'idle', // idle | track | retreat | hold
  pos: { x: 0, y: 0 },
  from: { x: 0, y: 0 },
  poke: { x: 0, y: 0 },
  t0: 0,
  aim: -2.3, // world angle the claws aim along
  bodyAngle: -2.3 + Math.PI / 2,
  side: 1,
  speed: 0,
  clawOpen: 0.26,
  clawRaise: 0.32,
  walkPhase: 0,
  kicked: false,
  blinkAt: 2.2,
};

function homePos() {
  // nudged left of the old berth: after the retreat the wide defensive pose lies
  // nearly horizontal, and a 1.5x leg span must still clear the right frame edge
  return { x: width * 0.615, y: height * 0.6 };
}

// --- sand kick particles ----------------------------------------------------------------------
const grains = [];
const dust = [];
function kickSand() {
  grains.length = 0;
  dust.length = 0;
  const dir = { x: S.pos.x - S.poke.x, y: S.pos.y - S.poke.y };
  const len = Math.hypot(dir.x, dir.y) || 1;
  dir.x /= len;
  dir.y /= len;
  const groundY = S.pos.y + 56 * SCALE;
  for (let i = 0; i < KICK_COUNT; i++) {
    // the kick runs in two waves: a high first burst, then a shorter follow-up
    // a beat later, so the spray stays a column of sand while the crab retreats
    const late = i >= 28;
    const delay = late ? 0.22 : 0;
    const slow = late ? 0.72 : 1;
    const side = (i % 2 === 0 ? 1 : -1) * (14 + (i * 13) % 66) * SCALE;
    grains.push({
      x: S.pos.x - dir.x * 34 * SCALE - dir.y * side,
      y: groundY - 8 * SCALE - (i % 5) * 5 * SCALE,
      vx: dir.x * (230 + (i * 29) % 130) * SCALE * slow - dir.y * side * 1.7,
      vy: (-240 - (i * 17) % 120) * SCALE * slow,
      groundY: groundY + ((i * 37) % 29) - 14,
      age: -delay,
      rest: 0,
      life: 0.6 + delay,
      settled: false,
      settleAt: 0,
    });
  }
  dust.push({ x: S.pos.x - dir.x * 30 * SCALE, y: groundY - 12 * SCALE, r: 24 * SCALE, age: 0, life: 1 });
  dust.push({ x: S.pos.x - dir.x * 58 * SCALE, y: groundY - 4 * SCALE, r: 32 * SCALE, age: 0.1, life: 1 });
}

function stepParticles(dt) {
  for (const g of grains) {
    if (g.settled) {
      g.rest += dt;
      continue;
    }
    g.age += dt;
    if (g.age < 0) continue; // second wave not launched yet
    g.vy += 760 * SCALE * dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    if (g.y >= g.groundY || g.age > g.life) {
      g.y = g.groundY;
      g.settled = true;
      g.settleAt = g.age;
    }
  }
  for (const d of dust) {
    d.age += dt;
    d.r += 40 * dt;
  }
}

function drawParticles() {
  for (const d of dust) {
    const a = clamp(0.45 * (1 - d.age / d.life), 0, 0.45);
    if (a <= 0) continue;
    ctx.fillStyle = `rgba(150, 125, 90, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const g of grains) {
    if (g.age < 0 || g.settled) continue; // second wave not launched yet; landed grains go under the crab
    ctx.fillStyle = 'rgba(84, 50, 28, 0.9)';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 5 * SCALE, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLandedGrains() {
  // landed grains keep lying where they fell, on the sand under the crab: the kick leaves its residue
  ctx.fillStyle = 'rgba(84, 50, 28, 0.9)';
  for (const g of grains) {
    if (g.age < 0 || !g.settled) continue;
    ctx.beginPath();
    ctx.arc(g.x, g.y, 5 * SCALE, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- update -----------------------------------------------------------------------------------
function startPoke(px, py, t) {
  S.poke.x = px;
  S.poke.y = py;
  S.from.x = S.pos.x;
  S.from.y = S.pos.y;
  S.t0 = t;
  S.mode = 'retreat';
  S.kicked = false;
  S.aim = Math.atan2(py - S.pos.y, px - S.pos.x);
  S.bodyAngle = S.aim + Math.PI / 2 * S.side;
}

function update(t, dt) {
  if (S.mode === 'retreat') {
    const p = clamp((t - S.t0) / RETREAT_T, 0, 1);
    const bx = S.from.x - S.poke.x;
    const by = S.from.y - S.poke.y;
    const bl = Math.hypot(bx, by) || 1;
    S.pos.x = S.from.x + (bx / bl) * RETREAT * p;
    S.pos.y = S.from.y + (by / bl) * RETREAT * p;
    S.speed = p < 1 ? RETREAT / RETREAT_T : 0;
    S.walkPhase += S.speed * dt * 0.055;
    S.aim = Math.atan2(S.poke.y - S.pos.y, S.poke.x - S.pos.x);
    S.bodyAngle = S.aim + Math.PI / 2 * S.side;
    S.clawRaise = 1;
    // pinch snap: open, slam shut, reopen wide
    const rt = t - S.t0;
    if (rt < 0.1) S.clawOpen = 0.72;
    else if (rt < 0.24) S.clawOpen = 0.05;
    else if (rt < 0.4) S.clawOpen = 0.05 + ((rt - 0.24) / 0.16) * 0.8;
    else S.clawOpen = 0.85;
    if (!S.kicked && rt >= 0.12) {
      S.kicked = true;
      kickSand();
    }
    if (p >= 1) S.mode = 'hold';
  } else if (S.mode === 'hold') {
    S.speed = 0;
    S.clawOpen = 0.85;
    S.clawRaise = 1;
    if (t - S.t0 > HOLD_T) S.mode = S.cursor ? 'track' : 'idle';
    S.walkPhase += dt * 0.6;
  } else if (S.cursor) {
    S.mode = 'track';
    const dx = S.cursor.x - S.pos.x;
    const dy = S.cursor.y - S.pos.y;
    const dist = Math.hypot(dx, dy) || 1;
    S.aim = Math.atan2(dy, dx);
    S.bodyAngle = S.aim + Math.PI / 2 * S.side;
    let vx = 0;
    let vy = 0;
    if (dist > STANDOFF + 24) {
      const spd = Math.min(CRUISE, (dist - STANDOFF) * 2.4);
      vx = (dx / dist) * spd;
      vy = (dy / dist) * spd;
    } else if (dist < STANDOFF - 24) {
      vx = -(dx / dist) * 60;
      vy = -(dy / dist) * 60;
    }
    S.pos.x += vx * dt;
    S.pos.y += vy * dt;
    S.speed = Math.hypot(vx, vy);
    S.walkPhase += S.speed * dt * 0.055;
    S.clawRaise = clamp(1 - (dist - 120) / 240, 0.3, 1);
    S.clawOpen = 0.3 + 0.38 * S.clawRaise;
  } else {
    S.mode = 'idle';
    S.speed = 0;
    S.clawOpen = 0.26 + Math.sin(t * 1.3) * 0.02;
    S.clawRaise = 0.32;
    S.walkPhase += dt * 0.6;
  }
  stepParticles(dt);
}

// --- crab drawing -----------------------------------------------------------------------------
// Local frame: +x is the crab's FRONT (eyes and claw mounts), the long axis of
// the carapace runs along y, which is the direction a scuttling crab travels.
function drawStreaks() {
  if (S.speed < 130) return;
  const bl = Math.hypot(S.from.x - S.poke.x, S.from.y - S.poke.y) || 1;
  const bx = (S.from.x - S.poke.x) / bl;
  const by = (S.from.y - S.poke.y) / bl;
  ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const off = (k % 2 === 0 ? 1 : -1) * (28 + k * 26) * SCALE;
    const len = Math.min(160, S.speed * 0.32) * SCALE;
    ctx.strokeStyle = `rgba(122, 102, 74, ${(0.3 - k * 0.05).toFixed(3)})`;
    ctx.lineWidth = 6 * SCALE;
    ctx.beginPath();
    ctx.moveTo(S.pos.x - bx * (30 + k * 26) * SCALE - by * off, S.pos.y - by * (30 + k * 26) * SCALE + bx * off);
    ctx.lineTo(S.pos.x - bx * (30 + k * 26 + len) * SCALE - by * off, S.pos.y - by * (30 + k * 26 + len) * SCALE + bx * off);
    ctx.stroke();
  }
}

function drawPincer(x, y, ang, open, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(scale, scale);
  // palm
  ctx.fillStyle = SHELL_DARK;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  // fixed jaw (drawn as a tapered filled horn)
  ctx.fillStyle = SHELL;
  ctx.beginPath();
  ctx.moveTo(4, -6);
  ctx.quadraticCurveTo(34, -20, 62, -6);
  ctx.quadraticCurveTo(34, -10, 4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = CLAW_TIP;
  ctx.beginPath();
  ctx.moveTo(52, -8);
  ctx.quadraticCurveTo(60, -7, 62, -6);
  ctx.quadraticCurveTo(56, -4, 50, -5);
  ctx.closePath();
  ctx.fill();
  // moving jaw, swung open by the pinch animation
  ctx.save();
  ctx.rotate(-open);
  ctx.fillStyle = SHELL;
  ctx.beginPath();
  ctx.moveTo(4, 6);
  ctx.quadraticCurveTo(36, 22, 64, 4);
  ctx.quadraticCurveTo(36, 12, 4, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = CLAW_TIP;
  ctx.beginPath();
  ctx.moveTo(54, 7);
  ctx.quadraticCurveTo(62, 5, 64, 4);
  ctx.quadraticCurveTo(57, 1, 52, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawCrab(t) {
  const tremble = S.mode === 'hold' ? Math.sin(t * 34) * 2.6 * SCALE : 0;
  const bx = S.pos.x + tremble;
  const by = S.pos.y;
  // ground shadow
  ctx.fillStyle = 'rgba(60, 46, 32, 0.2)';
  ctx.beginPath();
  ctx.ellipse(bx, by + 64 * SCALE, 124 * SCALE, 26 * SCALE, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(S.bodyAngle);
  ctx.scale(SCALE, SCALE); // one uniform zoom: the drawing itself is untouched
  const relAim = S.aim - S.bodyAngle;
  const stride = clamp(S.speed * 0.13, 3, 26);
  const lift = clamp(S.speed / 150, 0.12, 1);

  // far legs behind the shell
  for (let i = 0; i < 3; i++) drawLegPairHalf(i, stride, lift, true);

  // carapace: short axis to the front (+x), long axis along travel (y)
  ctx.fillStyle = SHELL_DARK;
  ctx.beginPath();
  ctx.ellipse(-6, 4, 58, 102, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SHELL;
  ctx.beginPath();
  ctx.ellipse(0, 0, 64, 108, 0, 0, Math.PI * 2);
  ctx.fill();
  // scalloped front edge
  ctx.fillStyle = SHELL_DARK;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(58, i * 19, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // shell speckles
  ctx.fillStyle = 'rgba(242, 227, 200, 0.4)';
  const dots = [[8, -46], [-16, -14], [16, 18], [-10, 48], [22, -66], [-22, 70], [4, -4]];
  for (const [dx, dy] of dots) {
    ctx.beginPath();
    ctx.arc(dx, dy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // near legs in front of the shell edge
  for (let i = 0; i < 3; i++) drawLegPairHalf(i, stride, lift, false);

  // stalked eyes at the front
  const blink = t > S.blinkAt && t < S.blinkAt + 0.13;
  if (t > S.blinkAt + 0.2) S.blinkAt = t + 2.6 + (t % 1.7);
  for (const side of [-1, 1]) {
    ctx.strokeStyle = LIMB_DARK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(42, side * 9);
    ctx.lineTo(58, side * 13);
    ctx.stroke();
    ctx.fillStyle = '#241512';
    ctx.beginPath();
    ctx.ellipse(64, side * 14, 7, blink ? 1.8 : 7, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!blink) {
      ctx.fillStyle = 'rgba(242, 227, 200, 0.85)';
      ctx.beginPath();
      ctx.arc(66.5, side * 14 - 2.4, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // claw arms: mounted at the front corners, both reaching toward the cursor
  const aimDirX = Math.cos(relAim);
  const aimDirY = Math.sin(relAim);
  for (const side of [-1, 1]) {
    const lead = Math.sign(aimDirY) === side;
    const raise = lead ? S.clawRaise : S.clawRaise * 0.6;
    const mx = 36;
    const my = side * 50;
    const reach = 62 + raise * 10;
    // braced wider in the hold, so the defensive pinch is a pose of its own
    const splay = side * (S.mode === 'hold' ? 26 : 16);
    const wx = mx + aimDirX * reach - aimDirY * splay;
    const wy = my + aimDirY * reach + aimDirX * splay;
    const cx = mx + aimDirX * 30 + side * 14;
    const cy = my + aimDirY * 30 + side * 10;
    ctx.strokeStyle = LIMB;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.quadraticCurveTo(cx, cy, wx, wy);
    ctx.stroke();
    const pAng = relAim + (side === 1 ? -0.16 : 0.16);
    drawPincer(wx, wy, pAng, S.clawOpen, 1 + raise * 0.16);
  }
  ctx.restore();
}

// half of a leg pair (one side), so far legs can be drawn behind the shell
function drawLegPairHalf(i, stride, lift, farSide) {
  const side = farSide ? -1 : 1;
  ctx.strokeStyle = farSide ? LIMB_DARK : LIMB;
  ctx.lineCap = 'round';
  const hx = 34 - i * 28;
  const hy = side * (84 + i * 5);
  const swing = Math.sin(S.walkPhase + i * 2.1 + (farSide ? 0.9 : 0)) * stride;
  const liftK = Math.max(0, Math.sin(S.walkPhase * 1.05 + i * 1.9 + (farSide ? 0.5 : 0))) * lift;
  const kx = hx - 20;
  const ky = side * (128 + i * 8) - liftK * 8;
  const fx = kx + 4;
  const fy = side * (182 + i * 6) - liftK * 26 + swing;
  ctx.lineWidth = farSide ? 7 : 8;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(kx, ky);
  ctx.stroke();
  ctx.lineWidth = farSide ? 5 : 5.5;
  ctx.beginPath();
  ctx.moveTo(kx, ky);
  ctx.lineTo(fx, fy);
  ctx.stroke();
}

// --- chip -------------------------------------------------------------------------------------
let chipText = '';
function setChip(text) {
  if (text === chipText) return;
  chipText = text;
  chip.textContent = text;
}

function chipState() {
  const dist = S.cursor ? Math.hypot(S.cursor.x - S.pos.x, S.cursor.y - S.pos.y) : 9999;
  if (S.mode === 'retreat') return 'Sideways retreat';
  if (S.mode === 'hold') return 'Defensive pinch';
  if (S.mode === 'track' && S.speed > 60) return 'Scuttling sideways';
  if (S.mode === 'track' && dist < 250) return 'Claws raised';
  return 'Stance · Wary';
}

// --- frame loop -------------------------------------------------------------------------------
function frame(nowMs) {
  const t = nowMs / 1000;
  update(t, Math.min(0.05, Math.max(0.001, t - (frame.lastT || t - 0.016))));
  frame.lastT = t;
  ctx.clearRect(0, 0, width, height);
  drawSand();
  drawWater(t);
  drawStreaks();
  drawLandedGrains();
  drawCrab(t);
  drawParticles();
  setChip(chipState());
  requestAnimationFrame(frame);
}

// --- pointer ----------------------------------------------------------------------------------
let lastPtr = null;
window.addEventListener('pointermove', (e) => {
  const x = e.clientX;
  const y = e.clientY;
  const t = performance.now() / 1000;
  if (lastPtr) {
    const dt = Math.max(0.008, t - lastPtr.t);
    const spd = Math.hypot(x - lastPtr.x, y - lastPtr.y) / dt;
    const dist = Math.hypot(x - S.pos.x, y - S.pos.y);
    if (spd > DART_SPEED && dist < POKE_RANGE && S.mode !== 'retreat' && S.mode !== 'hold') {
      startPoke(x, y, t);
    }
  }
  lastPtr = { x, y, t };
  S.cursor = { x, y };
});
stage.addEventListener('pointerdown', (e) => {
  const dist = Math.hypot(e.clientX - S.pos.x, e.clientY - S.pos.y);
  if (dist < POKE_RANGE + 60 && S.mode !== 'retreat' && S.mode !== 'hold') {
    startPoke(e.clientX, e.clientY, performance.now() / 1000);
  }
});
window.addEventListener('pointerleave', () => {
  S.cursor = null;
});

window.addEventListener('resize', layout);
layout();
S.pos = homePos();
// one synchronous frame so the subject is on the board before the first paint
frame(performance.now());
