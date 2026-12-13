/**
 * Jump the count — a chalk-drawn skip-rope court on asphalt, drawn on one canvas.
 *
 * Two turners swing a braided rope in a continuous counted arc. Clicking the chalked call
 * ring sends the runner in: she times one clean jump over the rope, pops for a second, then
 * misses — the cord catches her ankle, wraps itself into a coil that holds, and only the
 * uncoil at the end of the hold lets the swing resume while she limps back to the wall.
 * Every position is a pure function of the clock, so the choreography survives any frame
 * rate the shared gate manages.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROPE_PERIOD = 0.62; // seconds per full swing of the rope
const RUN_TIME = 0.5; // seconds from the call to the middle of the court
const JUMP_HEIGHT = 96; // peak of a clean jump, px at 720 tall
const AIR_TIME = 0.55; // seconds of a clean jump
const TAKEOFF_LEAD = 0.21; // seconds before the rope's bottom pass that a jump starts
const MISS_HEIGHT = 34; // peak of the late, short second jump
const HOLD_AFTER_MISS = 3.2; // seconds the coiled rope holds before the uncoil
const WAVE_LOOP = 5; // wave lobes along the rope
const REST_BELLY = 104; // hanging belly (px at 720 tall) kept while the swing is low or crossing
const CROSS_WAVE = 26; // S-wave amplitude while the belly changes ends
// ---------------------------------------------------------------------------------------------

const T = ROPE_PERIOD;
const canvas = document.querySelector('.scene');
const ctx = canvas.getContext('2d');
const court = document.querySelector('.court');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let seed = 777001;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const INK = '#262c31';
const ROPE_RED = '#e4573d';
const ROPE_DARK = '#a8351f';
const CHALK = 'rgba(244, 241, 230, 0.85)';

let W = 2;
let H = 2;
let S = 1;
let groundY = 0;
let xL = 0;
let xR = 0;
let sx = 0;
let yHand = 0;
let Rh = 0;
let Rr = 0;
let TH = 0;
let xWait = 0;
let speckle = [];
let asphaltGrad = null;
let vignetteGrad = null;

const T0 = performance.now();
const nowS = () => (performance.now() - T0) / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (k) => k * k * (3 - 2 * k);

let phase0 = 0.37; // a rope bottom pass lands at phase0 + k * T
const nextBottom = (after) => phase0 + Math.ceil((after - phase0) / T) * T;

let sched = null;
let passes = 0;
let lastPassFloor = -1;

// --- layout -----------------------------------------------------------------------------------

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.max(0.62, Math.min(1.3, Math.min(W / 1280, H / 720)));
  groundY = H * 0.84;
  xL = W * 0.155;
  xR = W * 0.845;
  sx = W * 0.5;
  TH = 205 * S;
  yHand = groundY - TH * 0.62;
  Rh = 70 * S;
  Rr = 2 * (groundY - 8 * S - yHand) - Rh;
  xWait = W * 0.905;

  asphaltGrad = ctx.createLinearGradient(0, 0, 0, H);
  asphaltGrad.addColorStop(0, '#464c51');
  asphaltGrad.addColorStop(1, '#3a4045');
  vignetteGrad = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.3, W * 0.5, H * 0.45, Math.max(W, H) * 0.8);
  vignetteGrad.addColorStop(0, 'rgba(16, 20, 23, 0)');
  vignetteGrad.addColorStop(1, 'rgba(16, 20, 23, 0.42)');

  let s2 = 424242;
  const r2 = () => {
    s2 = (s2 * 16807) % 2147483647;
    return s2 / 2147483647;
  };
  speckle = Array.from({ length: 240 }, () => ({
    x: r2(),
    y: r2(),
    r: 0.8 + r2() * 1.8,
    lite: r2() > 0.5,
    a: 0.04 + r2() * 0.07,
  }));
}

// --- schedule ---------------------------------------------------------------------------------

function schedule(c) {
  const arrival = c + 0.06 + RUN_TIME;
  const B1 = nextBottom(arrival + TAKEOFF_LEAD + 0.06);
  const takeoff1 = B1 - TAKEOFF_LEAD;
  const land1 = takeoff1 + AIR_TIME;
  const B2 = B1 + T;
  const takeoff2 = B2 - TAKEOFF_LEAD;
  const catchT = B2;
  const holdEnd = catchT + HOLD_AFTER_MISS;
  const backAt = holdEnd + 0.4 + 1.15;
  return { c, arrival, B1, takeoff1, land1, takeoff2, catchT, holdEnd, backAt };
}

court.addEventListener('pointerdown', (e) => {
  if (sched && nowS() < sched.backAt) return; // a run is already on
  sched = schedule(nowS());
  callFlash.t = nowS();
  callFlash.x = e.clientX;
  callFlash.y = e.clientY;
});

const callFlash = { t: -10, x: 0, y: 0 };

// --- rope -------------------------------------------------------------------------------------

function ropePhase(t) {
  return ((t - phase0) / T) * Math.PI * 2;
}

function swingRopePoints(t) {
  const phi = ropePhase(t);
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const handY = yHand + Rh * c;
  const handXs = Rh * 0.3 * s;
  const p0 = { x: xL + handXs, y: handY };
  const p2 = { x: xR + handXs, y: handY };
  // the rope never reads as a straight cord: a hanging belly holds it curled whenever the
  // swing is low or crossing, melting away only into the deep arc of the bottom pass
  const flip = ease(clamp((c + 0.62) / 0.5, 0, 1)); // belly yields to the overhead arc
  const keep = 1 - ease(clamp((c - 0.4) / 0.6, 0, 1)); // belly melts into the bottom-pass arc
  const belly = REST_BELLY * S * flip * keep;
  const cX = sx + Rr * 0.22 * s;
  const cY = yHand + Rr * c + belly;
  const pts = [];
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const v = 1 - u;
    const x = v * v * p0.x + 2 * u * v * cX + u * u * p2.x;
    let y = v * v * p0.y + 2 * u * v * cY + u * u * p2.y;
    const bottomness = Math.max(0, c) ** 2;
    const amp = (3 + 44 * bottomness) * S;
    y += amp * Math.sin(WAVE_LOOP * Math.PI * u + phi * 5) * Math.sin(Math.PI * u);
    y -= CROSS_WAVE * S * Math.pow(1 - c * c, 1.5) * Math.sin(2 * Math.PI * u); // crossing S-wave
    y = Math.min(y, groundY - 3 * S); // the wave may kiss the chalk line, never dig under it
    pts.push({ x, y });
  }
  return { pts, p0, p2 };
}

function caughtRopePoints(t, ankle, sinceCatch) {
  const jx = ankle.x;
  const jy = ankle.y;
  const p0 = { x: xL + 60 * S, y: groundY - 60 * S };
  const p2 = { x: xR - 60 * S, y: groundY - 60 * S };
  const c1 = { x: sx - 160 * S, y: groundY + 6 * S };
  const c2 = { x: sx + 160 * S, y: groundY + 6 * S };
  const jitter = sinceCatch < 0.3 ? Math.sin(t * 42) * 2.4 * S : 0;
  const pts = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const v = 1 - u;
    pts.push({ x: v * v * p0.x + 2 * u * v * c1.x + u * u * jx + jitter, y: v * v * p0.y + 2 * u * v * c1.y + u * u * jy });
  }
  for (let i = 1; i <= N; i++) {
    const u = i / N;
    const v = 1 - u;
    pts.push({ x: v * v * jx + 2 * u * v * c2.x + u * u * p2.x + jitter, y: v * v * jy + 2 * u * v * c2.y + u * u * p2.y });
  }
  return { pts, p0, p2 };
}

function strokeRope(pts, t) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.strokeStyle = ROPE_RED;
  ctx.lineWidth = 5.5 * S;
  ctx.stroke();
  const braids = pts.map((p) => ({ x: p.x, y: p.y }));
  ctx.beginPath();
  ctx.moveTo(braids[0].x, braids[0].y);
  for (let i = 1; i < braids.length; i++) ctx.lineTo(braids[i].x, braids[i].y);
  ctx.strokeStyle = ROPE_DARK;
  ctx.lineWidth = 5.5 * S;
  ctx.setLineDash([6 * S, 10 * S]);
  ctx.lineDashOffset = -((t * 160 * S) % (16 * S));
  ctx.stroke();
  ctx.setLineDash([]);
}

// --- figures ----------------------------------------------------------------------------------

function limb(x1, y1, x2, y2, x3, y3) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(x2, y2, x3, y3);
  ctx.stroke();
}

function shoe(x, y, ang, lift) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = lift > 4 ? '#f06a4c' : ROPE_RED;
  ctx.beginPath();
  ctx.roundRect(-7 * S, -4.5 * S, 15 * S, 7 * S, 3 * S);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillRect(-7 * S, 0.6 * S, 15 * S, 1.8 * S);
  ctx.restore();
}

function shadow(x, footY, rx2, strength) {
  ctx.fillStyle = `rgba(14, 18, 21, ${strength})`;
  ctx.beginPath();
  ctx.ellipse(x, footY + 4 * S, rx2, 6.5 * S, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTurner(px, hand, side, t, tense) {
  const lean = tense ? side * 0.12 : Math.sin(t * 1.3 + side) * 0.02;
  const hipY = groundY - TH * 0.5;
  const shY = groundY - TH * 0.78;
  const headY = groundY - TH * 0.9;
  const shX = px + lean * 40 * S;
  shadow(px, groundY, 30 * S, 0.22);

  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 7 * S;
  limb(px - 4 * S, hipY, px - 13 * S, groundY - TH * 0.24, px - 12 * S, groundY);
  limb(px + 4 * S, hipY, px + 13 * S, groundY - TH * 0.24, px + 12 * S, groundY);

  ctx.lineWidth = 10 * S;
  limb(px, hipY, shX - 6 * S, (hipY + shY) / 2, shX, shY);

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(shX + 3 * S, headY, 11 * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 241, 230, 0.5)';
  ctx.lineWidth = 1.6 * S;
  ctx.beginPath();
  ctx.arc(shX + 3 * S, headY, 11 * S, 0, Math.PI * 2);
  ctx.stroke();

  // back arm resting across the body
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.5 * S;
  limb(shX, shY + 2 * S, shX - side * 16 * S, shY + 26 * S, shX - side * 8 * S, hipY + 4 * S);

  // front arm swings the rope handle
  const mx = (shX + hand.x) / 2 + side * 10 * S;
  const my = (shY + hand.y) / 2 + 16 * S;
  ctx.lineWidth = 7 * S;
  limb(shX, shY, mx, my, hand.x, hand.y);
  ctx.fillStyle = '#e8c9a8';
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, 4.5 * S, 0, Math.PI * 2);
  ctx.fill();
}

function drawJumper(x, footLift, pose, t) {
  // pose: 'run' | 'tuck' | 'late' | 'stumble' | 'hop' | 'walk' | 'wait'
  const hipY = groundY - TH * 0.52 - footLift;
  const shY = groundY - TH * 0.8 - footLift;
  const headY = groundY - TH * 0.93 - footLift;
  let lean = 0;
  let footA = { x: x - 10 * S, y: groundY - footLift };
  let footB = { x: x + 10 * S, y: groundY - footLift };
  let angA = 0;
  let angB = 0;
  let handF = { x: x + 14 * S, y: shY + 30 * S };
  let handB = { x: x - 14 * S, y: shY + 30 * S };
  const run = pose.run || 0;

  if (pose.kind === 'run' || pose.kind === 'walk') {
    const sc = Math.sin(run * 14);
    footA = { x: x - 10 * S + sc * 20 * S, y: groundY - footLift - Math.max(0, -sc) * 12 * S };
    footB = { x: x + 10 * S - sc * 20 * S, y: groundY - footLift - Math.max(0, sc) * 12 * S };
    handF = { x: x + 14 * S - sc * 12 * S, y: shY + 26 * S - Math.abs(sc) * 8 * S };
    handB = { x: x - 14 * S + sc * 12 * S, y: shY + 26 * S + Math.abs(sc) * 4 * S };
    lean = pose.kind === 'run' ? 0.1 : 0.04;
  } else if (pose.kind === 'tuck' || pose.kind === 'late') {
    const h = pose.height || 0;
    footA = { x: x - 9 * S, y: groundY - footLift + 16 * S - h * 0.2 };
    footB = { x: x + 11 * S, y: groundY - footLift + 20 * S - h * 0.24 };
    angA = -0.5;
    angB = -0.7;
    handF = { x: x + 16 * S, y: shY + (pose.kind === 'tuck' ? -14 * S : 6 * S) };
    handB = { x: x - 16 * S, y: shY + (pose.kind === 'tuck' ? -12 * S : 10 * S) };
  } else if (pose.kind === 'stumble' || pose.kind === 'hop') {
    lean = 0.24;
    const ropedUp = pose.kind === 'hop' ? 16 * S : 6 * S;
    footB = { x: x + 12 * S, y: groundY - footLift - ropedUp };
    angB = 0.55;
    handF = { x: x + 20 * S, y: shY - 26 * S + Math.sin(t * 20) * 6 * S };
    handB = { x: x - 16 * S, y: shY + 34 * S };
  } else {
    // waiting at the wall
    lean = -0.03;
    const bob = Math.sin(t * 3) * 3 * S;
    footA = { x: x - 9 * S, y: groundY - bob * 0.2 };
    footB = { x: x + 9 * S, y: groundY };
    handF = { x: x + 15 * S, y: shY + 30 * S + bob * 0.4 };
    handB = { x: x - 15 * S, y: shY + 30 * S };
  }

  shadow(x, groundY, Math.max(16 * S, 30 * S - footLift * 0.16), Math.max(0.08, 0.24 - footLift * 0.001));

  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 6.5 * S;
  limb(x - 2 * S, hipY, (footA.x + x) / 2 - 3 * S, (hipY + footA.y) / 2, footA.x, footA.y);
  shoe(footA.x, footA.y, angA, footLift);
  limb(x + 2 * S, hipY, (footB.x + x) / 2 + 3 * S, (hipY + footB.y) / 2, footB.x, footB.y);
  shoe(footB.x, footB.y, angB, footLift);

  ctx.lineWidth = 10 * S;
  const shX = x + lean * 44 * S;
  limb(x, hipY, shX - 5 * S, (hipY + shY) / 2, shX, shY);

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(shX + 4 * S, headY, 11 * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 241, 230, 0.55)';
  ctx.lineWidth = 1.6 * S;
  ctx.beginPath();
  ctx.arc(shX + 4 * S, headY, 11 * S, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 6 * S;
  limb(shX, shY + 2 * S, (handB.x + shX) / 2, (handB.y + shY) / 2 + 6 * S, handB.x, handB.y);
  limb(shX, shY + 2 * S, (handF.x + shX) / 2, (handF.y + shY) / 2 + 6 * S, handF.x, handF.y);
}

// --- court furniture --------------------------------------------------------------------------

function drawCourt(t) {
  ctx.fillStyle = asphaltGrad;
  ctx.fillRect(0, 0, W, H);
  for (const sp of speckle) {
    ctx.fillStyle = sp.lite ? `rgba(255, 255, 255, ${sp.a})` : `rgba(0, 0, 0, ${sp.a})`;
    ctx.fillRect(sp.x * W, sp.y * H, sp.r * S, sp.r * S);
  }

  // faint worn patches
  ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
  ctx.beginPath();
  ctx.ellipse(W * 0.3, H * 0.6, W * 0.14, H * 0.1, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(W * 0.72, H * 0.75, W * 0.12, H * 0.08, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // big chalk circle round the span
  ctx.strokeStyle = 'rgba(244, 241, 230, 0.32)';
  ctx.lineWidth = 3 * S;
  ctx.setLineDash([16 * S, 11 * S]);
  ctx.beginPath();
  ctx.ellipse(sx, H * 0.66, W * 0.33, H * 0.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(244, 241, 230, 0.14)';
  ctx.setLineDash([5 * S, 9 * S]);
  ctx.beginPath();
  ctx.ellipse(sx, H * 0.66, W * 0.335, H * 0.21, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // the call ring the gate (and everyone) clicks — kept clear of the jumper's apex
  const ringY = H * 0.32;
  ctx.strokeStyle = 'rgba(244, 241, 230, 0.5)';
  ctx.lineWidth = 2.6 * S;
  ctx.setLineDash([9 * S, 7 * S]);
  ctx.beginPath();
  ctx.arc(sx, ringY, 44 * S, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${12 * S}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.letterSpacing = `${2.4 * S}px`;
  ctx.fillStyle = 'rgba(244, 241, 230, 0.75)';
  ctx.fillText('CALL', sx, ringY);
  ctx.letterSpacing = '0px';

  // click feedback pulse
  const fe = t - callFlash.t;
  if (fe >= 0 && fe < 0.5) {
    const k = fe / 0.5;
    ctx.globalAlpha = 0.55 * (1 - k);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4 * S;
    ctx.beginPath();
    ctx.arc(callFlash.x, callFlash.y, (20 + 110 * k) * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // chalk tally of counted swings
  ctx.textAlign = 'center';
  ctx.font = `600 ${13 * S}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.letterSpacing = `${2 * S}px`;
  ctx.fillStyle = 'rgba(244, 241, 230, 0.8)';
  ctx.fillText(`COUNT ${String(passes % 100).padStart(2, '0')}`, sx, H * 0.155);
  ctx.letterSpacing = '0px';
  const marks = passes % 30;
  ctx.strokeStyle = 'rgba(244, 241, 230, 0.6)';
  ctx.lineWidth = 2.8 * S;
  ctx.lineCap = 'round';
  const tallyY = H * 0.185;
  for (let i = 0; i < marks; i++) {
    const group = Math.floor(i / 5);
    const inGroup = i % 5;
    const gx = sx - ((Math.min(marks, 30) / 5) * 44 * S) / 2 + group * 44 * S;
    if (inGroup === 4) {
      const tilt = ((i * 37) % 5 - 2) * 0.01;
      ctx.save();
      ctx.translate(gx + 14 * S, tallyY + 8 * S);
      ctx.rotate(Math.PI / 4 + tilt);
      ctx.beginPath();
      ctx.moveTo(0, -14 * S);
      ctx.lineTo(0, 14 * S);
      ctx.stroke();
      ctx.restore();
    } else {
      const tilt = ((i * 37) % 5 - 2) * 0.02;
      ctx.save();
      ctx.translate(gx + inGroup * 8 * S, tallyY + 8 * S);
      ctx.rotate(tilt);
      ctx.beginPath();
      ctx.moveTo(0, -14 * S);
      ctx.lineTo(0, 14 * S);
      ctx.stroke();
      ctx.restore();
    }
  }

  // corner ticks
  ctx.strokeStyle = 'rgba(244, 241, 230, 0.25)';
  ctx.lineWidth = 2 * S;
  const cOff = 34 * S;
  for (const [fx, fy, dx2, dy2] of [[cOff, H - cOff, 1, -1], [W - cOff, H - cOff, -1, -1], [cOff, H * 0.32, 1, 1], [W - cOff, H * 0.32, -1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 16 * S * dx2, fy);
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy + 16 * S * dy2);
    ctx.stroke();
  }

  ctx.fillStyle = vignetteGrad;
  ctx.fillRect(0, 0, W, H);
}

function drawOutText(t, since) {
  if (since < 0.2 || since > 1.4) return;
  const a = since < 1 ? 1 : 1 - (since - 1) / 0.4;
  ctx.save();
  ctx.translate(sx + 72 * S, groundY - 205 * S);
  ctx.rotate(-0.12);
  ctx.globalAlpha = a;
  ctx.font = `italic 600 ${24 * S}px Lora, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9d2';
  ctx.fillText('OUT!', 0, 0);
  ctx.strokeStyle = 'rgba(255, 233, 210, 0.8)';
  ctx.lineWidth = 2 * S;
  ctx.beginPath();
  ctx.moveTo(-26 * S, 10 * S);
  ctx.lineTo(-10 * S, 6 * S);
  ctx.lineTo(4 * S, 11 * S);
  ctx.lineTo(22 * S, 7 * S);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

// --- choreography -----------------------------------------------------------------------------

function render(t) {
  passes = Math.max(0, Math.floor((t - phase0) / T) + 1);

  drawCourt(t);

  // pick the jumper's state
  let jx = xWait;
  let lift = Math.abs(Math.sin(t * 3)) * 4 * S;
  let pose = { kind: 'wait', run: 0 };
  let ropeMode = 'swing';
  let ankle = { x: sx, y: groundY - 26 * S };
  let sinceCatch = 0;
  let outSince = -1;

  if (sched) {
    const sc = sched;
    if (t < sc.c + 0.06) {
      // still at the wall
    } else if (t < sc.arrival) {
      const u = ease(clamp((t - sc.c - 0.06) / RUN_TIME, 0, 1));
      jx = xWait + (sx - xWait) * u;
      lift = Math.abs(Math.sin((t - sc.c) * 16)) * 5 * S;
      pose = { kind: 'run', run: (t - sc.c) * 2 };
    } else if (t < sc.takeoff1) {
      jx = sx;
      lift = 0;
      pose = { kind: 'wait', run: 0 };
    } else if (t < sc.land1) {
      const u = clamp((t - sc.takeoff1) / AIR_TIME, 0, 1);
      jx = sx;
      lift = JUMP_HEIGHT * S * 4 * u * (1 - u);
      pose = { kind: 'tuck', height: lift };
    } else if (t < sc.takeoff2) {
      jx = sx;
      lift = 0;
      pose = { kind: 'wait', run: 0 };
    } else if (t < sc.catchT) {
      const u = clamp((t - sc.takeoff2) / 0.4, 0, 1);
      jx = sx;
      lift = MISS_HEIGHT * S * 4 * u * (1 - u);
      pose = { kind: 'late', height: lift };
    } else if (t < sc.holdEnd) {
      sinceCatch = t - sc.catchT;
      jx = sx + Math.min(1, sinceCatch / 0.25) * 10 * S;
      const hop = sinceCatch < 0.45 ? 0 : Math.abs(Math.sin((t - sc.catchT) * 9)) * 7 * S;
      lift = hop;
      pose = sinceCatch < 0.45 ? { kind: 'stumble' } : { kind: 'hop' };
      ropeMode = 'caught';
      ankle = { x: jx + 12 * S, y: groundY - lift - 22 * S };
      outSince = sinceCatch;
    } else if (t < sc.backAt) {
      sinceCatch = t - sc.catchT;
      if (t < sc.holdEnd + 0.4) {
        // uncoil: swing has resumed
        jx = sx + 10 * S;
        lift = 0;
        pose = { kind: 'stumble' };
      } else {
        const u = ease(clamp((t - sc.holdEnd - 0.4) / 1.15, 0, 1));
        jx = sx + (xWait - sx) * u;
        lift = Math.abs(Math.sin((t - sc.holdEnd) * 12)) * 4 * S;
        pose = { kind: 'walk', run: (t - sc.holdEnd) * 2 };
      }
      ankle = { x: jx, y: groundY - 22 * S };
    } else {
      sched = null;
    }
  }

  // turner hands: swinging, or pulled low and inward while the rope is caught
  let hands;
  if (ropeMode === 'caught') {
    hands = {
      p0: { x: xL + 60 * S, y: groundY - 60 * S },
      p2: { x: xR - 60 * S, y: groundY - 60 * S },
    };
  } else {
    const rp = swingRopePoints(t);
    hands = { p0: rp.p0, p2: rp.p2 };
  }

  drawTurner(xR, hands.p2, 1, t, ropeMode === 'caught');
  drawJumper(jx, lift, pose, t);
  drawTurner(xL, hands.p0, -1, t, ropeMode === 'caught');

  // the rope itself
  if (ropeMode === 'caught') {
    const cr = caughtRopePoints(t, ankle, sinceCatch);
    strokeRope(cr.pts, t);
    // the coil wrapping the ankle
    const loops = clamp(Math.floor(sinceCatch / 0.16) + 1, 1, 3);
    for (let i = 0; i < loops; i++) {
      const r2 = (5 + i * 4) * S;
      const a0 = t * 6 + i * 2.1;
      ctx.strokeStyle = i % 2 ? ROPE_DARK : ROPE_RED;
      ctx.lineWidth = 4 * S;
      ctx.beginPath();
      ctx.ellipse(ankle.x, ankle.y, r2, r2 * 0.8, a0 % Math.PI, 0, Math.PI * 2);
      ctx.stroke();
    }
    // the free end drooping from the coil
    ctx.strokeStyle = ROPE_RED;
    ctx.lineWidth = 4.5 * S;
    ctx.beginPath();
    ctx.moveTo(ankle.x + 8 * S, ankle.y + 6 * S);
    ctx.quadraticCurveTo(ankle.x + 26 * S, ankle.y + 30 * S, ankle.x + 14 * S, groundY - 2 * S);
    ctx.stroke();
    drawOutText(t, outSince);
    if (t >= sched.holdEnd && t < sched.holdEnd + 0.3) {
      const k = (t - sched.holdEnd) / 0.3;
      ctx.globalAlpha = 0.6 * (1 - k);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4 * S;
      ctx.beginPath();
      ctx.arc(ankle.x, ankle.y, (10 + 60 * k) * S, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else {
    const rp = swingRopePoints(t);
    strokeRope(rp.pts, t);
  }
}

// --- main loop --------------------------------------------------------------------------------

layout();
window.addEventListener('resize', layout);
render(nowS());

(function frame() {
  const t = nowS();
  if (sched && t >= sched.holdEnd && !sched.reanchored) {
    // the swing resumes from a bottom pass the moment the rope springs free
    phase0 = sched.holdEnd;
    sched.reanchored = true;
  }
  render(t);
  requestAnimationFrame(frame);
})();
