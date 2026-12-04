/**
 * Vinyl turntable seen from above.
 *
 * The platter spins at a true 33 1/3 rpm (the pre-rendered groove texture is static, so the
 * motion is carried by the rotating label, dust specks and the rim strobe dots). The tonearm
 * is a small state machine: it swings in from its rest, lowers onto the lead-in groove,
 * tracks slowly toward the label, then lifts and returns to re-cue. Arm geometry is solved
 * from a fixed pivot-to-stylus length against the groove radius.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RPM = 33.333; // platter speed — true 33 1/3
const CUE_SWING = 2.1; // seconds for the arm to swing in from its rest
const CUE_DROP = 0.9; // seconds for the stylus to lower onto the groove
const TRACK_SECONDS = 420; // seconds for the arm to cross the playing area once
const STROBE_HZ = 3; // alternation rate of the rim strobe dots
const SPECKS = 30; // dust specks riding the record
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const armOut = document.querySelector('[data-arm]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const OMEGA = (RPM * TAU) / 60;

let W = 1, H = 1, u = 1;
let deckX = 0, deckY = 0, platterR = 0, labelR = 0;
let pivX = 0, pivY = 0, armL = 0;
let aOut = 0, aIn = 0, aRest = 0;
let platterTex = null, texHalf = 0;
let plinth = { x: 0, y: 0, w: 0, h: 0 };
const specks = [];

let armState = 'cue-in';
let stateT0 = 0;
let liftFrom = 0;

const smooth = (q) => q * q * (3 - 2 * q);

function armAngleForRadius(r) {
  const dx = deckX - pivX;
  const dy = deckY - pivY;
  const d = Math.hypot(dx, dy);
  const base = Math.atan2(dy, dx);
  const cosPhi = (d * d + armL * armL - r * r) / (2 * d * armL);
  const phi = Math.acos(Math.min(1, Math.max(-1, cosPhi)));
  return base + phi;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  const minWH = Math.min(W, H);
  deckX = W * 0.62;
  deckY = H * 0.54;
  platterR = Math.min(minWH * 0.335, 265);
  labelR = platterR * 0.3;
  plinth.w = platterR * 2.95;
  plinth.h = platterR * 2.42;
  plinth.x = deckX - platterR * 1.22;
  plinth.y = deckY - platterR * 1.18;
  pivX = deckX + platterR * 1.18;
  pivY = deckY - platterR * 0.85;
  armL = Math.hypot(deckX - pivX, deckY - pivY) * 1.15;
  aOut = armAngleForRadius(platterR * 0.92);
  aIn = armAngleForRadius(platterR * 0.44);
  aRest = aOut + 0.24;
  buildPlatterTexture();
  if (specks.length === 0) {
    let seed = 5;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < SPECKS; i++) {
      specks.push({
        rr: labelR + 16 + rnd() * (platterR - labelR - 30),
        a0: rnd() * TAU,
        light: rnd() < 0.5,
        s: 0.9 + rnd() * 1.1,
      });
    }
  }
}

function buildPlatterTexture() {
  texHalf = platterR + 6;
  const c = document.createElement('canvas');
  c.width = Math.ceil(texHalf * 2 * DPR);
  c.height = Math.ceil(texHalf * 2 * DPR);
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#131318';
  g.beginPath();
  g.arc(texHalf, texHalf, platterR, 0, TAU);
  g.fill();
  // grooves
  g.lineWidth = 1;
  for (let r = labelR + 4; r < platterR - 2; r += 1.5) {
    const n = 0.5 + 0.5 * Math.sin(r * 0.9) * Math.sin(r * 0.037 + 2);
    g.strokeStyle = 'rgba(255, 255, 255, ' + (0.028 + 0.05 * n).toFixed(3) + ')';
    g.beginPath();
    g.arc(texHalf, texHalf, r, 0, TAU);
    g.stroke();
  }
  // track gaps + lead-in / lead-out
  g.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  g.lineWidth = 2;
  for (const f of [0.78, 0.62, 0.5]) {
    g.beginPath();
    g.arc(texHalf, texHalf, platterR * f, 0, TAU);
    g.stroke();
  }
  g.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  g.beginPath();
  g.arc(texHalf, texHalf, platterR - 10, 0, TAU);
  g.stroke();
  g.beginPath();
  g.arc(texHalf, texHalf, platterR * 0.46, 0, TAU);
  g.stroke();
  // sheen wedges
  g.save();
  g.beginPath();
  g.arc(texHalf, texHalf, platterR, 0, TAU);
  g.clip();
  g.translate(texHalf, texHalf);
  g.rotate(-0.55);
  const sheen = g.createLinearGradient(-platterR, 0, platterR, 0);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = sheen;
  g.fillRect(-platterR, -platterR * 0.5, platterR * 2, platterR);
  g.rotate(1.9);
  g.fillStyle = sheen;
  g.fillRect(-platterR, -platterR * 0.35, platterR * 2, platterR * 0.7);
  g.restore();
  // rim
  g.strokeStyle = '#2a2a33';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(texHalf, texHalf, platterR - 1, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(texHalf, texHalf, platterR - 2, -2.4, -0.7);
  g.stroke();
  platterTex = c;
}

function setState(s, t, label) {
  armState = s;
  stateT0 = t;
  if (armOut) armOut.textContent = label;
}

function updateArm(t) {
  const e = t - stateT0;
  if (armState === 'cue-in') {
    if (e >= CUE_SWING) setState('drop', t, 'lowering');
    return aRest + (aOut - aRest) * smooth(Math.min(1, e / CUE_SWING));
  }
  if (armState === 'drop') {
    if (e >= CUE_DROP) setState('play', t, 'playing');
    const q = Math.min(1, e / CUE_DROP);
    return aOut;
    // elevation handled separately below
  }
  if (armState === 'play') {
    if (e >= TRACK_SECONDS) {
      liftFrom = aIn;
      setState('lift', t, 'lifting');
    }
    return aOut + (aIn - aOut) * Math.min(1, e / TRACK_SECONDS);
  }
  if (armState === 'lift') {
    if (e >= 0.5) setState('return', t, 'returning');
    return liftFrom;
  }
  if (armState === 'return') {
    if (e >= 1.2) setState('pause', t, 'at rest');
    return liftFrom + (aRest - liftFrom) * smooth(Math.min(1, e / 1.2));
  }
  if (e >= 1) setState('cue-in', t, 'cuing in');
  return aRest;
}

function armElevation(t) {
  if (armState === 'cue-in') return 1;
  if (armState === 'drop') {
    const q = Math.min(1, (t - stateT0) / CUE_DROP);
    return 1 - q + 0.12 * Math.sin(q * Math.PI) * (1 - q);
  }
  if (armState === 'lift') return Math.min(1, (t - stateT0) / 0.5);
  if (armState === 'return' || armState === 'pause') return 1;
  return 0;
}

function render(t) {
  const discAngle = OMEGA * t;
  const armA = updateArm(t);
  const elev = armElevation(t);

  // room
  ctx.fillStyle = '#0e0f12';
  ctx.fillRect(0, 0, W, H);
  const room = ctx.createRadialGradient(deckX, deckY, 0, deckX, deckY, Math.max(W, H) * 0.75);
  room.addColorStop(0, 'rgba(216, 150, 90, 0.06)');
  room.addColorStop(1, 'rgba(216, 150, 90, 0)');
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, W, H);

  // plinth
  ctx.fillStyle = '#2e241c';
  ctx.beginPath();
  ctx.roundRect(plinth.x, plinth.y, plinth.w, plinth.h, 16 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    const gy = plinth.y + plinth.h * ((i + 0.5) / 9);
    ctx.beginPath();
    ctx.moveTo(plinth.x + 10 * u, gy);
    ctx.bezierCurveTo(
      plinth.x + plinth.w * 0.3, gy + 3,
      plinth.x + plinth.w * 0.62, gy - 3,
      plinth.x + plinth.w - 10 * u, gy
    );
    ctx.stroke();
  }
  // brand plate + power lamp
  ctx.fillStyle = '#1d1610';
  ctx.beginPath();
  ctx.roundRect(plinth.x + 20 * u, plinth.y + plinth.h - 42 * u, 76 * u, 24 * u, 5 * u);
  ctx.fill();
  ctx.fillStyle = '#c9a86a';
  ctx.font = '500 ' + Math.round(10 * u) + 'px "Mona Sans Var"';
  ctx.textAlign = 'center';
  ctx.fillText('ML-33', plinth.x + 58 * u, plinth.y + plinth.h - 26 * u);
  const playing = armState === 'play';
  ctx.fillStyle = playing ? '#ff6b4a' : '#5a4a3a';
  ctx.globalAlpha = playing ? 0.55 + 0.45 * Math.sin(t * 4) : 1;
  ctx.beginPath();
  ctx.arc(plinth.x + 110 * u, plinth.y + plinth.h - 30 * u, 4 * u, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  // platter
  ctx.fillStyle = '#0a0a0d';
  ctx.beginPath();
  ctx.arc(deckX, deckY, platterR + 5, 0, TAU);
  ctx.fill();
  if (platterTex) ctx.drawImage(platterTex, deckX - texHalf, deckY - texHalf, texHalf * 2, texHalf * 2);

  // dust specks rotating with the record
  for (let i = 0; i < specks.length; i++) {
    const sp = specks[i];
    const a = sp.a0 + discAngle;
    ctx.fillStyle = sp.light ? 'rgba(207, 211, 218, 0.4)' : 'rgba(5, 5, 8, 0.5)';
    ctx.beginPath();
    ctx.arc(deckX + Math.cos(a) * sp.rr, deckY + Math.sin(a) * sp.rr, sp.s * u, 0, TAU);
    ctx.fill();
  }

  // label, rotating with the platter
  ctx.save();
  ctx.translate(deckX, deckY);
  ctx.rotate(discAngle);
  ctx.fillStyle = '#e7dcc3';
  ctx.beginPath();
  ctx.arc(0, 0, labelR, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#b8452e';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.arc(0, 0, labelR * 0.88, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#2b241c';
  ctx.textAlign = 'center';
  ctx.font = '700 ' + Math.round(13 * u) + 'px "Mona Sans Var"';
  ctx.fillText('MERIDIAN', 0, -7 * u);
  ctx.fillStyle = '#6b5a3d';
  ctx.font = '400 ' + Math.round(8 * u) + 'px "Mona Sans Var"';
  ctx.fillText('33 1/3 RPM · STEREO', 0, 7 * u);
  ctx.fillText('SIDE A — LONG PLAY', 0, 19 * u);
  ctx.fillStyle = '#b8452e';
  ctx.beginPath();
  ctx.arc(0, -labelR * 0.55, 2.5 * u, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, labelR * 0.55, 2.5 * u, 0, TAU);
  ctx.fill();
  ctx.restore();
  // spindle
  ctx.fillStyle = '#cfd4dc';
  ctx.beginPath();
  ctx.arc(deckX, deckY, 4.5 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#6a7078';
  ctx.beginPath();
  ctx.arc(deckX, deckY, 1.8 * u, 0, TAU);
  ctx.fill();

  // strobe dots on the rim
  const strobeOn = Math.floor(t * STROBE_HZ * 2) % 2 === 0;
  for (let i = 0; i < 28; i++) {
    const a = discAngle + (i * TAU) / 28;
    const on = i % 2 === 0 ? strobeOn : !strobeOn;
    ctx.fillStyle = on ? 'rgba(216, 219, 223, 0.85)' : 'rgba(216, 219, 223, 0.12)';
    ctx.beginPath();
    ctx.arc(deckX + Math.cos(a) * (platterR - 6), deckY + Math.sin(a) * (platterR - 6), 2 * u, 0, TAU);
    ctx.fill();
  }

  // tonearm: shadow pass, then the arm itself lifted by the cue elevation
  const sy = -elev * 7 * u;
  const elbowA = armA + 0.1;
  const elbowX = pivX + Math.cos(elbowA) * armL * 0.55;
  const elbowY = pivY + Math.sin(elbowA) * armL * 0.55;
  const tipX = pivX + Math.cos(armA) * armL;
  const tipY = pivY + Math.sin(armA) * armL;

  ctx.save();
  ctx.globalAlpha = 0.18 * (1 - elev * 0.7);
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 7 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pivX, pivY + 5 * u);
  ctx.lineTo(elbowX, elbowY + 5 * u);
  ctx.lineTo(tipX, tipY + 5 * u);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(0, sy);
  // counterweight
  const cwA = armA + Math.PI;
  const cwX = pivX + Math.cos(cwA) * 34 * u;
  const cwY = pivY + Math.sin(cwA) * 34 * u;
  ctx.strokeStyle = '#43464d';
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.moveTo(pivX, pivY);
  ctx.lineTo(cwX, cwY);
  ctx.stroke();
  ctx.fillStyle = '#4a4438';
  ctx.beginPath();
  ctx.arc(cwX, cwY, 10 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#57503f';
  ctx.beginPath();
  ctx.arc(cwX, cwY, 5 * u, 0, TAU);
  ctx.fill();
  // arm tube (two segments with a bend)
  ctx.strokeStyle = '#43464d';
  ctx.lineWidth = 8 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pivX, pivY);
  ctx.lineTo(elbowX, elbowY);
  ctx.stroke();
  ctx.strokeStyle = '#959aa4';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(pivX, pivY);
  ctx.lineTo(elbowX, elbowY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  // headshell + cartridge
  const hsA = Math.atan2(tipY - elbowY, tipX - elbowX);
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(hsA);
  ctx.fillStyle = '#b7bcc6';
  ctx.beginPath();
  ctx.roundRect(-11 * u, -5 * u, 22 * u, 10 * u, 3 * u);
  ctx.fill();
  ctx.fillStyle = '#2c2f36';
  ctx.beginPath();
  ctx.roundRect(-2 * u, -4 * u, 12 * u, 8 * u, 2 * u);
  ctx.fill();
  ctx.fillStyle = '#e8b04a';
  ctx.beginPath();
  ctx.arc(9 * u, 5 * u, 1.8 * u, 0, TAU);
  ctx.fill();
  ctx.restore();
  // pivot base
  ctx.fillStyle = '#37312a';
  ctx.beginPath();
  ctx.arc(pivX, pivY, 15 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#57503f';
  ctx.beginPath();
  ctx.arc(pivX, pivY, 8 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1d1a15';
  ctx.beginPath();
  ctx.arc(pivX, pivY, 3 * u, 0, TAU);
  ctx.fill();
  ctx.restore();
  // arm rest post near the parked stylus
  const restX = pivX + Math.cos(aRest) * (armL + 14 * u);
  const restY = pivY + Math.sin(aRest) * (armL + 14 * u);
  ctx.fillStyle = '#3a332b';
  ctx.beginPath();
  ctx.arc(restX, restY, 5 * u, 0, TAU);
  ctx.fill();
}

let last = -1;

function frame(nowMs) {
  const t = nowMs / 1000;
  if (last < 0) last = t;
  last = t;
  render(t);
  requestAnimationFrame(frame);
}

function start() {
  layout();
  setState('cue-in', 0, 'cuing in');
  render(0.001);
  requestAnimationFrame(frame);
}

Promise.race([
  Promise.all([
    document.fonts.load('700 14px "Mona Sans Var"'),
    document.fonts.load('500 10px "Mona Sans Var"'),
  ]).catch(() => {}),
  new Promise((res) => setTimeout(res, 750)),
]).then(start);

window.addEventListener('resize', layout);
