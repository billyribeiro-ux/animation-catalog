/**
 * Feather shuttlecock smash, driven by the pointer.
 *
 * A sweep of the pointer fires the shot: the feather skirt flips open at
 * launch, air drag stalls the arc near the apex, the shuttle tips nose-down
 * and drops near-vertical to stick cork-first in the turf with a small
 * wobble. The pointer's distance from the serve spot sets the power — hard
 * smashes flare the feathers wider and land farther out. Every frame is a
 * pure function of the clock, so the captured stops always land on real
 * stages of the flight.
 */

// --- Tunables ------------------------------------------------------------------------
const ORIGIN = { x: 0.30, y: 0.82 };        // serve spot on the turf
const LAUNCH_STEP = { x: 0.045, y: -0.24 }; // first beat of the climb, from the origin
const APEX_X_NEAR = 0.50;                   // landing x for the softest shot (of width)
const APEX_X_SPAN = 0.20;                   // extra landing travel at full power
const APEX_Y_SOFT = 0.236;                  // apex height for a soft lob (of height)
const APEX_Y_HARD = 0.348;                  // flatter apex for a hard smash
const STICK_SINK = 0.165;                   // standing cork height above the turf line
const T_LAUNCH = 0.30;                      // s: skirt flips open at launch
const T_CLIMB = 0.55;                       // s: climb while drag bleeds speed
const T_STALL = 0.45;                       // s: the arc stalls, feathers flare wide
const T_DROP = 0.35;                        // s: near-vertical drop, cork first
const T_WOBBLE = 0.60;                      // s: wobble after the cork sticks
const FLARE_REST = 13;                      // deg, skirt at rest
const FLARE_SOFT = 24;                      // deg, skirt on a soft lob
const FLARE_HARD = 38;                      // deg, skirt on a full smash
const SHUTTLE_FRAC = 0.42;                  // shuttle length / stage height
const AIM_MIN = 120;                        // px: shortest aim distance that counts
const AIM_MAX = 760;                        // px: aim distance read as a full smash
const POWER_MIN = 0.25;                     // power at the shortest aim
const IDLE_FIRE = 0.35;                     // s of pointer quiet before a sweep fires
const REFIRE_AFTER = 2.3;                   // s before a settled shot can be replaced
const AMBIENT_PERIOD = 4.4;                 // s between automatic shots
const FIRST_SHOT_AT = 0.9;                  // s after load: first automatic shot
// --------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const powerOut = document.querySelector('[data-power]');
const flareOut = document.querySelector('[data-flare]');
const phaseOut = document.querySelector('[data-phase]');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
const easeInQuad = (t) => t * t;
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

let W = 1;
let H = 1;
let DPR = 1;
let court = null;

function resize() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  court = buildCourt();
}

/* The hall: dark air above, a striped turf court with white lines below. */
function buildCourt() {
  const c = document.createElement('canvas');
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  const turfTop = 0.42 * H;

  let air = g.createLinearGradient(0, 0, 0, turfTop);
  air.addColorStop(0, '#0a130e');
  air.addColorStop(1, '#17321f');
  g.fillStyle = air;
  g.fillRect(0, 0, W, turfTop);

  let grass = g.createLinearGradient(0, turfTop, 0, H);
  grass.addColorStop(0, '#22563a');
  grass.addColorStop(0.5, '#2b6c46');
  grass.addColorStop(1, '#1e4f33');
  g.fillStyle = grass;
  g.fillRect(0, turfTop, W, H - turfTop);

  let y = turfTop;
  let band = 16;
  while (y < H) {
    g.fillStyle = 'rgba(255,255,240,0.05)';
    g.fillRect(0, y, W, band);
    y += band * 2;
    band *= 1.45;
  }

  const xL = (py) => lerp(0.13 * W, 0.055 * W, (py - turfTop) / (H - turfTop));
  const xR = (py) => lerp(0.87 * W, 0.945 * W, (py - turfTop) / (H - turfTop));
  g.strokeStyle = 'rgba(243,247,238,0.8)';
  g.lineWidth = Math.max(2.5, 0.004 * W);
  g.beginPath();
  g.moveTo(xL(turfTop), turfTop);
  g.lineTo(xL(H), H);
  g.moveTo(xR(turfTop), turfTop);
  g.lineTo(xR(H), H);
  for (const fy of [0.5, 0.61, 0.72, 0.83]) {
    const py = fy * H;
    g.moveTo(xL(py), py);
    g.lineTo(xR(py), py);
  }
  g.stroke();

  for (let i = 0; i < 1800; i++) {
    const px = Math.random() * W;
    const py = turfTop + Math.random() * (H - turfTop);
    const len = 3 + Math.random() * 3.5;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(14,44,26,0.35)' : 'rgba(126,196,138,0.22)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + (Math.random() - 0.5) * 2, py - len);
    g.stroke();
  }

  let vig = g.createRadialGradient(0.5 * W, 0.45 * H, 0.2 * W, 0.5 * W, 0.45 * H, 0.78 * W);
  vig.addColorStop(0, 'rgba(4,10,6,0)');
  vig.addColorStop(1, 'rgba(4,10,6,0.42)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
  return c;
}

/* --- Flight choreography: a pure function of (time since launch, power) --- */

const T_STICK = T_LAUNCH + T_CLIMB + T_STALL + T_DROP;

function flightPose(u, power) {
  const ox = ORIGIN.x * W;
  const oy = ORIGIN.y * H;
  const restY = oy - 0.055 * H;
  const p1x = ox + LAUNCH_STEP.x * W;
  const p1y = oy + LAUNCH_STEP.y * H;
  const ax = (APEX_X_NEAR + APEX_X_SPAN * power) * W;
  const ay = (APEX_Y_SOFT + (APEX_Y_HARD - APEX_Y_SOFT) * power) * H;
  const sy = oy - STICK_SINK * H;
  const L = SHUTTLE_FRAC * H;
  const flareMax = FLARE_SOFT + (FLARE_HARD - FLARE_SOFT) * power;
  const base = { ax, ay, sy, L };

  if (u <= 0) {
    return { ...base, x: ox, y: restY, th: -4, flare: FLARE_REST, spd: 0, phase: 'REST' };
  }
  if (u < T_LAUNCH) {
    const p = u / T_LAUNCH;
    return {
      ...base,
      x: lerp(ox, p1x, easeOutQuad(p)),
      y: lerp(restY, p1y, easeOutQuad(p)),
      th: lerp(-4, -48, easeOutQuad(p)),
      flare: lerp(FLARE_REST, flareMax * 0.55, p),
      spd: 1 - p * 0.25,
      phase: 'LAUNCH',
    };
  }
  if (u < T_LAUNCH + T_CLIMB) {
    const p = (u - T_LAUNCH) / T_CLIMB;
    return {
      ...base,
      x: lerp(p1x, ax, easeInOutSine(p)),
      y: lerp(p1y, ay, easeOutQuad(p)),
      th: lerp(-48, -10, p),
      flare: lerp(flareMax * 0.55, flareMax, p),
      spd: 0.75 - p * 0.5,
      phase: 'CLIMB',
    };
  }
  if (u < T_LAUNCH + T_CLIMB + T_STALL) {
    const p = (u - T_LAUNCH - T_CLIMB) / T_STALL;
    return {
      ...base,
      x: ax + 10 * p,
      y: ay + 12 * p * p,
      th: lerp(-10, 88, easeInOutQuad(p)),
      flare: flareMax + 3,
      spd: 0.18,
      phase: 'STALL',
    };
  }
  if (u < T_STICK) {
    const p = (u - T_LAUNCH - T_CLIMB - T_STALL) / T_DROP;
    return {
      ...base,
      x: lerp(ax + 10, ax, p),
      y: lerp(ay + 12, sy, easeInQuad(p)),
      th: lerp(88, 90, p),
      flare: flareMax * 0.8,
      spd: 0.4 + 0.6 * p,
      phase: 'DROP',
    };
  }
  const w = u - T_STICK;
  return {
    ...base,
    x: ax,
    y: sy + 12 * Math.sin(Math.min(Math.PI, w * 12)) * Math.exp(-w * 2.6),
    th: 90 + 7 * Math.sin(w * 16) * Math.exp(-w * 4.2),
    flare: lerp(flareMax * 0.8, 18, Math.min(1, w / T_WOBBLE)),
    spd: 0,
    phase: 'STUCK',
  };
}

/* --- Drawing --- */

function drawShuttle(g, x, y, thDeg, flareDeg, L, alpha) {
  const th = thDeg * Math.PI / 180;
  g.save();
  g.translate(x, y);
  g.rotate(th);
  g.globalAlpha = alpha;
  const R = 0.14 * L;
  const cx = 0.3 * L;
  const bx = 0.2 * L;
  const rb = 0.115 * L;
  const tx = -0.55 * L;
  const wt = (0.15 + 0.15 * clamp(flareDeg / FLARE_HARD, 0, 1)) * L;

  g.beginPath();
  g.moveTo(bx, -rb);
  g.quadraticCurveTo((bx + tx) / 2, -rb - (wt - rb) * 0.6, tx, -wt);
  g.lineTo(tx, wt);
  g.quadraticCurveTo((bx + tx) / 2, rb + (wt - rb) * 0.6, bx, rb);
  g.closePath();
  g.fillStyle = '#f4efe1';
  g.fill();

  g.save();
  g.clip();
  let sh = g.createLinearGradient(bx, 0, tx, 0);
  sh.addColorStop(0, 'rgba(168,155,122,0.42)');
  sh.addColorStop(0.55, 'rgba(168,155,122,0.1)');
  sh.addColorStop(1, 'rgba(255,252,240,0.3)');
  g.fillStyle = sh;
  g.fillRect(tx - 2, -wt, bx - tx + 4, wt * 2);
  g.restore();

  g.strokeStyle = 'rgba(150,138,108,0.5)';
  g.lineWidth = Math.max(1, L * 0.004);
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const yB = -rb + 2 * rb * t;
    const yT = -wt + 2 * wt * t;
    g.beginPath();
    g.moveTo(bx, yB);
    g.quadraticCurveTo((bx + tx) / 2, yB + (yT - yB) * 0.45, tx, yT);
    g.stroke();
  }

  g.beginPath();
  g.ellipse(cx - R * 0.72, 0, R * 0.42, rb, 0, 0, Math.PI * 2);
  g.fillStyle = '#e4dbc6';
  g.fill();
  g.strokeStyle = 'rgba(140,124,92,0.5)';
  g.stroke();

  g.beginPath();
  g.arc(cx, 0, R, 0, Math.PI * 2);
  let ck = g.createRadialGradient(cx - R * 0.35, -R * 0.4, R * 0.2, cx, 0, R);
  ck.addColorStop(0, '#f7efdd');
  ck.addColorStop(1, '#d9c8a4');
  g.fillStyle = ck;
  g.fill();
  g.strokeStyle = 'rgba(122,104,74,0.55)';
  g.lineWidth = Math.max(1, L * 0.005);
  g.stroke();

  g.beginPath();
  g.ellipse(cx - R * 0.3, -R * 0.42, R * 0.22, R * 0.13, -0.5, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,248,0.75)';
  g.fill();

  g.restore();
}

function drawStreaks(g, x, y, thDeg, spd, L) {
  if (spd < 0.22) return;
  const th = thDeg * Math.PI / 180;
  const dx = Math.cos(th);
  const dy = Math.sin(th);
  const len = (30 + 80 * spd) * (L / 320);
  g.save();
  g.globalAlpha = 0.32 * Math.min(1, (spd - 0.22) / 0.5);
  g.strokeStyle = '#f6fbf2';
  g.lineWidth = Math.max(1.5, L * 0.008);
  g.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const ox = -dy * i * L * 0.05;
    const oy = dx * i * L * 0.05;
    g.beginPath();
    g.moveTo(x + ox - dx * len * 0.35, y + oy - dy * len * 0.35);
    g.lineTo(x + ox - dx * len * 1.35, y + oy - dy * len * 1.35);
    g.stroke();
  }
  g.restore();
}

function drawAim(g, tNow, shot) {
  if (!pointer.seen) return;
  const dtRec = tNow - pointer.t;
  if (dtRec > 0.45) return;
  const power = powerFromDist(pointer.x, pointer.y);
  const ox = ORIGIN.x * W;
  const oy = ORIGIN.y * H;
  const ax = (APEX_X_NEAR + APEX_X_SPAN * power) * W;
  const ay = (APEX_Y_SOFT + (APEX_Y_HARD - APEX_Y_SOFT) * power) * H;
  const sy = oy - STICK_SINK * H;
  g.save();
  g.globalAlpha = 0.55 * (1 - dtRec / 0.45);
  g.strokeStyle = '#f2f6ea';
  g.lineWidth = 2;
  g.setLineDash([9, 11]);
  g.beginPath();
  g.moveTo(ox, oy - 14);
  g.quadraticCurveTo((ox + ax) / 2, Math.min(oy, ay) - 90, ax, sy);
  g.stroke();
  g.restore();
}

/* --- Grass burst when the cork sticks --- */

let particles = [];

function spawnBurst(x, gy) {
  for (let i = 0; i < 12; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 30,
      y: gy - 4,
      vx: (Math.random() - 0.5) * 300,
      vy: -(120 + Math.random() * 200),
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 8,
      life: 0.55 + Math.random() * 0.2,
      age: 0,
    });
  }
}

function drawParticles(g, dt) {
  particles = particles.filter((p) => p.age < p.life);
  for (const p of particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 900 * dt;
    p.r += p.vr * dt;
    g.save();
    g.globalAlpha = 1 - p.age / p.life;
    g.translate(p.x, p.y);
    g.rotate(p.r);
    g.fillStyle = '#143c26';
    g.fillRect(-4, -1.5, 8, 3);
    g.restore();
  }
}

/* --- Pointer and shot state --- */

let shot = null;
let lastShotT = -10;
let prevPhase = 'REST';
const pointer = { x: 0, y: 0, t: -10, seen: false };

function powerFromDist(px, py) {
  const d = Math.hypot(px - ORIGIN.x * W, py - ORIGIN.y * H);
  const t = clamp((d - AIM_MIN) / (AIM_MAX - AIM_MIN), 0, 1);
  return POWER_MIN + (1 - POWER_MIN) * t;
}

window.addEventListener('pointermove', (e) => {
  const t = performance.now() / 1000;
  const wasQuiet = t - pointer.t > IDLE_FIRE;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.t = t;
  pointer.seen = true;
  if (wasQuiet && (!shot || t - shot.t0 > REFIRE_AFTER)) {
    shot = { t0: t, power: powerFromDist(pointer.x, pointer.y) };
    lastShotT = t;
  }
});

let lastT = 0;

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.004, t - lastT));
  lastT = t;

  if (!shot && t > FIRST_SHOT_AT) {
    shot = { t0: t, power: 0.62 };
    lastShotT = t;
  }
  if (t - lastShotT > AMBIENT_PERIOD) {
    shot = { t0: t, power: 0.62 };
    lastShotT = t;
  }
  if (shot && pointer.seen) shot.power = powerFromDist(pointer.x, pointer.y);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(court, 0, 0, W, H);
  drawAim(ctx, t, shot);

  const u = shot ? t - shot.t0 : -1;
  const pose = flightPose(u, shot ? shot.power : 0.6);
  if (pose.phase === 'STUCK' && prevPhase !== 'STUCK') spawnBurst(pose.x, ORIGIN.y * H);
  prevPhase = pose.phase;

  drawStreaks(ctx, pose.x, pose.y, pose.th, pose.spd, pose.L);
  drawShuttle(ctx, pose.x, pose.y, pose.th, pose.flare, pose.L, 1);
  drawParticles(ctx, dt);

  powerOut.textContent = shot ? Math.round(shot.power * 100) + '%' : '—';
  flareOut.textContent = Math.round(pose.flare) + '°';
  phaseOut.textContent = pose.phase.charAt(0) + pose.phase.slice(1).toLowerCase();

  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
