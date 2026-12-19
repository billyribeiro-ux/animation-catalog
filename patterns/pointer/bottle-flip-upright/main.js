/**
 * Bottle flip, upright landing — a drag-scrubbed flip with real water.
 *
 * A hand grips the half-full bottle at the neck. Drag up and the flight
 * scrubs with the pull: the bottle leaves the grip, rotates through its
 * flip while the water shears and sloshes against the rotation inside the
 * translucent plastic, touches down on the counter and settles upright with
 * a small rebound. The water is drawn in a world-level plane clipped to the
 * rotating bottle, so it stays honest at every angle. Release early and the
 * flip still completes on its own.
 */

// --- Tunables ------------------------------------------------------------------------
const COUNTER_Y = 0.78;               // counter surface, fraction of height
const START = { x: 0.515, y: 0.545 }; // bottle centre while gripped
const START_TH = -40;                 // deg, cap up-left in the grip
const LAND_X = 0.575;                 // standing spot, fraction of width
const APEX_Y = 0.50;                  // flip apex height, fraction of height
const RELEASE_P = 0.16;               // drag progress where the grip lets go
const TD_Q = 0.88;                    // flight progress of touchdown
const REBOUND_SPAN = 0.18;            // flight progress span of the rebound
const DRAG_PX = 300;                  // px of upward drag for the full flight
const BOTTLE_LEN = 0.47;              // bottle length, fraction of height
const BOTTLE_RAD = 0.075;             // body radius, fraction of height
const HAND_REST = { x: 0.67, y: 0.70 }; // where the open hand comes to rest
// --------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const rotOut = document.querySelector('[data-rot]');
const sloshOut = document.querySelector('[data-slosh]');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
const easeInQuad = (t) => t * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

let W = 1;
let H = 1;
let DPR = 1;
let bg = null;

function resize() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg = buildBg();
}

/* Cream wall, walnut counter with grain. */
function buildBg() {
  const c = document.createElement('canvas');
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  const cy = COUNTER_Y * H;

  let wall = g.createLinearGradient(0, 0, 0, cy);
  wall.addColorStop(0, '#f7f0e0');
  wall.addColorStop(1, '#efe3cb');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, cy);

  let wood = g.createLinearGradient(0, cy, 0, H);
  wood.addColorStop(0, '#9a6a40');
  wood.addColorStop(1, '#73502e');
  g.fillStyle = wood;
  g.fillRect(0, cy, W, H - cy);
  g.fillStyle = 'rgba(255,240,220,0.5)';
  g.fillRect(0, cy, W, 2);
  for (let i = 0; i < 26; i++) {
    const gy = cy + 8 + Math.random() * (H - cy - 10);
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(60,36,16,0.12)' : 'rgba(255,226,190,0.1)';
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    g.moveTo(0, gy);
    g.bezierCurveTo(W * 0.3, gy + (Math.random() - 0.5) * 8, W * 0.7, gy + (Math.random() - 0.5) * 8, W, gy);
    g.stroke();
  }
  return c;
}

/* --- Pointer state --- */

let dragging = false;
let pressX = 0;
let pressY = 0;
let p = 0; // drag progress 0..1
const pointer = { x: 0, y: 0 };
let release = null; // { t0, p0 }
let flightStart = null; // grip pose latched when the bottle leaves the hand
let handGo = null; // hand position + time latched at the same moment

stage.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  dragging = true;
  release = null;
  flightStart = null;
  handGo = null;
  p = 0;
  pressX = e.clientX;
  pressY = e.clientY;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  if (dragging) p = clamp((pressY - e.clientY) / DRAG_PX, 0, 1);
});
window.addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = false;
  release = { t0: performance.now() / 1000, p0: Math.max(p, RELEASE_P) };
});

/* --- Bottle pose from drag progress --- */

function gripPose(k) {
  const rise = clamp((pressY - pointer.y) * 0.3, -40, 40);
  return {
    x: START.x * W + (pointer.x - pressX) * 0.2,
    y: START.y * H - rise,
    th: lerp(START_TH, -28, k),
  };
}

function evaluate(t) {
  const Hh = BOTTLE_LEN * H * 0.5;
  const progress = release
    ? lerp(release.p0, 1.06, easeOutCubic(clamp((t - release.t0) / 0.55, 0, 1)))
    : p;

  if (progress <= RELEASE_P) {
    flightStart = null;
    handGo = null;
    const gp = gripPose(progress / RELEASE_P);
    return { x: gp.x, y: gp.y, th: gp.th, Hh, phase: 'GRIP', amp: 0.12, squash: 1 };
  }

  if (!flightStart) {
    const gp = gripPose(1);
    flightStart = { x: gp.x, y: gp.y };
    const thr = gp.th * Math.PI / 180;
    handGo = {
      t0: t,
      x: gp.x + 0.72 * Hh * Math.sin(thr),
      y: gp.y - 0.72 * Hh * Math.cos(thr),
    };
  }

  const q = (progress - RELEASE_P) / (1 - RELEASE_P);
  const sx = flightStart.x;
  const sy = flightStart.y;
  const lx = LAND_X * W;
  const ly = COUNTER_Y * H - Hh - 0.18 * BOTTLE_RAD * H;
  const ay = APEX_Y * H;
  let th;
  let x;
  let y;
  let amp;
  let squash;

  if (q <= TD_Q) {
    th = -28 + 388 * Math.pow(q, 0.85);
    x = lerp(sx, lx, easeOutQuad(Math.min(1, q / 0.55)));
    y = q < 0.5
      ? lerp(sy, ay, easeOutQuad(q / 0.5))
      : lerp(ay, ly, easeInQuad((q - 0.5) / (TD_Q - 0.5)));
    amp = 0.55;
    squash = 1;
    return { x, y, th, Hh, phase: 'FLIP', amp, squash };
  }

  const r = (q - TD_Q) / REBOUND_SPAN;
  const rc = clamp(r, 0, 1);
  th = 320.3 + 39.7 * easeOutBack(rc);
  x = lx;
  y = ly - 9 * (H / 720) * Math.sin(Math.min(Math.PI, r * 2.4)) * Math.exp(-r * 1.8);
  amp = 0.2 + 0.8 * Math.exp(-r * 2.2);
  squash = 1 - 0.09 * (1 - rc) * Math.sin(Math.min(Math.PI, r * Math.PI));
  return { x, y, th, Hh, phase: 'REBOUND', amp, squash };
}

/* --- Drawing pieces --- */

function bottlePath(g, R, Hh) {
  const rn = R * 0.36;
  g.beginPath();
  g.moveTo(-R * 0.62, Hh);
  g.quadraticCurveTo(-R, Hh * 0.94, -R, Hh * 0.72);
  g.lineTo(-R, -Hh * 0.28);
  g.quadraticCurveTo(-R, -Hh * 0.52, -rn, -Hh);
  g.lineTo(rn, -Hh);
  g.quadraticCurveTo(R, -Hh * 0.52, R, -Hh * 0.28);
  g.lineTo(R, Hh * 0.72);
  g.quadraticCurveTo(R, Hh * 0.94, R * 0.62, Hh);
  g.quadraticCurveTo(0, Hh + R * 0.18, -R * 0.62, Hh);
  g.closePath();
}

function drawBottle(g, pose, tNow) {
  const { x, y, th, Hh, amp, squash } = pose;
  const R = BOTTLE_RAD * H;
  const u = H / 720;
  g.save();
  g.translate(x, y);
  g.rotate(th * Math.PI / 180);
  g.scale(1, squash);

  // translucent body
  bottlePath(g, R, Hh);
  g.fillStyle = 'rgba(214,233,240,0.28)';
  g.fill();

  // water: clip to the bottle, then rotate back so the surface stays level
  g.save();
  bottlePath(g, R, Hh);
  g.clip();
  const wob = 0.09 * amp * Math.sin(tNow * 8.3);
  g.rotate(-th * Math.PI / 180 + wob);
  const ys = 7 * u + 16 * amp * Math.sin(tNow * 11);
  g.beginPath();
  g.moveTo(-420, ys);
  for (let wx = -420; wx <= 420; wx += 28) {
    g.lineTo(wx, ys + 6 * amp * Math.sin(wx * 0.045 + tNow * 7));
  }
  g.lineTo(420, 420);
  g.lineTo(-420, 420);
  g.closePath();
  let wg = g.createLinearGradient(0, ys - 20, 0, ys + 150 * u);
  wg.addColorStop(0, 'rgba(157,199,222,0.82)');
  wg.addColorStop(1, 'rgba(108,156,188,0.9)');
  g.fillStyle = wg;
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 2;
  g.beginPath();
  for (let wx = -420; wx <= 420; wx += 28) {
    const wy = ys + 6 * amp * Math.sin(wx * 0.045 + tNow * 7);
    if (wx === -420) g.moveTo(wx, wy);
    else g.lineTo(wx, wy);
  }
  g.stroke();
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc((-0.35 + 0.24 * i) * R * 2, ys + (22 + i * 17) * u + 5 * Math.sin(tNow * 2.5 + i), (3 + i) * u, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fill();
  }
  g.restore();

  // gloss and plastic
  bottlePath(g, R, Hh);
  g.strokeStyle = 'rgba(96,120,134,0.55)';
  g.lineWidth = Math.max(1.5, 2 * u);
  g.stroke();
  g.beginPath();
  g.roundRect(-R + 8 * u, -Hh * 0.45, 9 * u, Hh * 0.95, 4 * u);
  g.fillStyle = 'rgba(255,255,255,0.42)';
  g.fill();
  g.beginPath();
  g.roundRect(R - 13 * u, -Hh * 0.2, 4 * u, Hh * 0.7, 2 * u);
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 2 * u;
  g.beginPath();
  g.moveTo(-R * 0.36, -Hh * 0.58);
  g.lineTo(R * 0.36, -Hh * 0.58);
  g.moveTo(-R * 0.36, -Hh * 0.66);
  g.lineTo(R * 0.36, -Hh * 0.66);
  g.stroke();

  // cap
  g.beginPath();
  g.roundRect(-22 * u, -Hh - 26 * u, 44 * u, 30 * u, 6 * u);
  g.fillStyle = '#2e6fb0';
  g.fill();
  g.strokeStyle = 'rgba(20,50,90,0.5)';
  g.lineWidth = 1.5 * u;
  g.stroke();
  g.beginPath();
  g.roundRect(-16 * u, -Hh - 21 * u, 32 * u, 3 * u, 1.5 * u);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fill();

  g.restore();
}

function skinGradient(g, x0, y0, x1, y1) {
  const sg = g.createLinearGradient(x0, y0, x1, y1);
  sg.addColorStop(0, '#f0c2a0');
  sg.addColorStop(1, '#d99a74');
  return sg;
}

function capsule(g, x, y, ang, len, wid) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.beginPath();
  g.roundRect(-len / 2, -wid / 2, len, wid, wid / 2);
  g.fillStyle = skinGradient(g, 0, -wid / 2, 0, wid / 2);
  g.fill();
  g.strokeStyle = 'rgba(150,90,55,0.35)';
  g.lineWidth = 1.2;
  g.stroke();
  g.beginPath();
  g.moveTo(-len * 0.18, -wid * 0.3);
  g.quadraticCurveTo(-len * 0.02, 0, -len * 0.18, wid * 0.3);
  g.strokeStyle = 'rgba(150,90,55,0.3)';
  g.stroke();
  g.restore();
}

/* Arm and palm go behind the bottle; fingers wrap in front of it. */

function drawArmAndPalm(g, hand, gripping, thr) {
  const u = H / 720;
  g.save();
  g.strokeStyle = '#e2a980';
  g.lineCap = 'round';
  g.lineWidth = 56 * u;
  g.beginPath();
  g.moveTo(hand.x, hand.y + 10 * u);
  g.quadraticCurveTo(hand.x + 0.1 * W, hand.y + 0.26 * H, hand.x + 0.19 * W, H + 40);
  g.stroke();
  g.strokeStyle = 'rgba(150,90,55,0.25)';
  g.lineWidth = 2;
  g.stroke();
  g.restore();

  g.save();
  g.translate(hand.x, hand.y);
  g.rotate(gripping ? thr : -0.4);
  g.beginPath();
  g.ellipse(0, 0, 40 * u, 32 * u, 0, 0, Math.PI * 2);
  g.fillStyle = skinGradient(g, -30 * u, -30 * u, 30 * u, 30 * u);
  g.fill();
  g.strokeStyle = 'rgba(150,90,55,0.35)';
  g.lineWidth = 1.5;
  g.stroke();
  g.restore();
}

function drawFingers(g, pose, hand, gripping) {
  const u = H / 720;
  const { x, y, th, Hh } = pose;
  const thr = th * Math.PI / 180;
  const perp = Math.atan2(Math.sin(thr), Math.cos(thr));

  if (gripping) {
    for (let i = 0; i < 4; i++) {
      const s = -Hh * (0.6 + 0.085 * i);
      const fx = x - s * Math.sin(thr) - Math.cos(thr) * 4 * u;
      const fy = y + s * Math.cos(thr) - Math.sin(thr) * 4 * u;
      capsule(g, fx, fy, perp, 46 * u, 17 * u);
    }
    const tx = x + 26 * u * Math.cos(thr) + 0.56 * Hh * Math.sin(thr);
    const ty = y + 26 * u * Math.sin(thr) - 0.56 * Hh * Math.cos(thr);
    capsule(g, tx, ty, perp + 0.5, 50 * u, 18 * u);
  } else {
    for (let i = 0; i < 4; i++) {
      capsule(g, hand.x + (18 + i * 20) * u, hand.y + (14 + i * 5) * u, 0.5 + i * 0.06, 46 * u, 16 * u);
    }
    capsule(g, hand.x - 26 * u, hand.y + 20 * u, 1.1, 48 * u, 17 * u);
  }
}

/* --- Frame --- */

function frame(nowMs) {
  const t = nowMs / 1000;
  const u = H / 720;
  const pose = evaluate(t);
  const gripping = pose.phase === 'GRIP';
  const thr = pose.th * Math.PI / 180;

  let hand;
  if (gripping) {
    hand = {
      x: pose.x + 0.72 * pose.Hh * Math.sin(thr),
      y: pose.y - 0.72 * pose.Hh * Math.cos(thr),
    };
  } else {
    const k = easeOutCubic(clamp((t - handGo.t0) / 0.45, 0, 1));
    hand = {
      x: lerp(handGo.x, HAND_REST.x * W, k),
      y: lerp(handGo.y, HAND_REST.y * H, k),
    };
  }

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  // contact shadow under the base end of the bottle
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.ellipse(pose.x - pose.Hh * Math.sin(thr), COUNTER_Y * H + 8 * u, 62 * u, 11 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2a18';
  ctx.fill();
  ctx.restore();

  drawArmAndPalm(ctx, hand, gripping, thr);
  drawBottle(ctx, pose, t);
  drawFingers(ctx, pose, hand, gripping);

  const rotDeg = ((pose.th % 360) + 360) % 360;
  rotOut.textContent = Math.round(rotDeg) + '°';
  sloshOut.textContent = pose.amp < 0.25 ? 'LOW' : pose.amp < 0.6 ? 'MID' : 'HIGH';

  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
