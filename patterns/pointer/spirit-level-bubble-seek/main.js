/**
 * Spirit level bubble seek.
 *
 * The cursor carries a machined spirit level while a ruled horizon dial tilts with the hand.
 * The bubble is an underdamped mass on a spring chasing a goal that itself trails the tilt:
 * it lags the tilt, sloshes past centre a few times, then settles. Past SPLIT_AT degrees of
 * combined tilt it shears against the meniscus and splits in two until the hand comes back.
 * The instrument's own tilt trails the ruled horizon on a slower spring, and every state
 * integrates in fixed sub-steps so slow frames stay true.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 18;      // degrees of roll at the viewport edge
const MAX_PITCH = 12;     // degrees of pitch at the viewport edge
const SPLIT_AT = 4.8;     // degrees of combined tilt where the bubble shears
const SPLIT_RANGE = 1.1;  // degrees over which the shear completes
const SLOSH_GAIN = 7.0;   // px the bubble seeks per degree of tilt
const BUBBLE_FREQ = 3.8;  // rad/s natural frequency of the bubble's slosh
const BUBBLE_DAMP = 0.18; // damping of the slosh; low values slosh longer
const BUBBLE_LAG_FREQ = 2;   // rad/s the bubble's goal itself trails the tilt
const BUBBLE_LAG_DAMP = 0.95;
const BODYROLL_FREQ = 2.6;   // rad/s the instrument's own tilt trails the ruled horizon
const BODYROLL_DAMP = 0.85;
const SLOSH_FLING = 0.45;    // bubble velocity per px of hand travel, so a sweep sloshes it
const BODY_FREQ = 12;     // rad/s the instrument follows the cursor
const BODY_DAMP = 0.85;
const LEVEL_DROP = 100;   // px the level hangs below the cursor, so it never covers copy
const DIAL_FREQ = 9;      // rad/s the ruled horizon follows the tilt
const DIAL_DAMP = 0.8;
const DIAL_GAIN = 2.4;    // degrees the horizon rolls per degree of tilt
const PITCH_SHIFT = 22;   // px the horizon shifts per degree of pitch
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const stateEl = document.querySelector('[data-state]');

const state = {
  clock: 0,
  lastT: 0,
  moved: false,
  tx: 0,
  ty: 0,
  lastReadout: '',
  lastState: '',
};

const view = {};
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const bodyX = { x: 0, v: 0 };
const bodyY = { x: 0, v: 0 };
const roll = { x: 0, v: 0 };
const pitch = { x: 0, v: 0 };
const bodyRoll = { x: 0, v: 0 };
const bub = { x: 0, v: 0 };
const bubLag = { x: 0, v: 0 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rad = (d) => (d * Math.PI) / 180;

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const u = clamp(Math.min(w / 1280, h / 720), 0.6, 1.3);
  view.w = w;
  view.h = h;
  view.u = u;
  view.levelW = 620 * u;
  view.levelH = 176 * u;
  view.vialW = 340 * u;
  view.vialH = 74 * u;
  view.drop = LEVEL_DROP * u;
  if (!state.moved) {
    state.tx = w / 2;
    state.ty = h * 0.52;
    bodyX.x = state.tx;
    bodyY.x = state.ty + view.drop;
  }
  view.bg = ctx.createLinearGradient(0, 0, 0, h);
  view.bg.addColorStop(0, '#f2ecdf');
  view.bg.addColorStop(1, '#e6ddc9');
}

// A fixed sub-step damped spring, so slow frames still integrate truly.
function seek(sp, target, w, z, dt) {
  let n = Math.ceil(dt / 0.016);
  n = clamp(n, 1, 8);
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const a = -w * w * (sp.x - target) - 2 * z * w * sp.v;
    sp.v += a * h;
    sp.x += sp.v * h;
  }
}

// --- drawing ----------------------------------------------------------------------------------

function drawDial() {
  const cx = view.w / 2;
  const cy = view.h * 0.52 + pitch.x * PITCH_SHIFT * view.u;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll.x * DIAL_GAIN * rad(1));
  const rings = [150, 215, 280, 345];
  for (let i = 0; i < rings.length; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, rings[i] * view.u, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(107,86,54,${0.3 - i * 0.055})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  for (let d = 0; d < 360; d += 5) {
    const major = d % 30 === 0;
    const r0 = (major ? 344 : 352) * view.u;
    const r1 = 360 * view.u;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rad(d)) * r0, Math.sin(rad(d)) * r0);
    ctx.lineTo(Math.cos(rad(d)) * r1, Math.sin(rad(d)) * r1);
    ctx.strokeStyle = `rgba(107,86,54,${major ? 0.5 : 0.28})`;
    ctx.lineWidth = major ? 2 : 1;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(107,86,54,0.55)';
  ctx.font = `500 ${Math.round(12 * view.u)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const turn = roll.x * DIAL_GAIN * rad(1);
  for (let d = 0; d < 360; d += 30) {
    const lx = Math.cos(rad(d)) * 384 * view.u;
    const ly = Math.sin(rad(d)) * 384 * view.u;
    // A label is drawn only where it fits whole: the dial is taller than the frame, and one
    // drawn across the top or bottom edge shows as a numeral cut in half.
    const sy = cy + lx * Math.sin(turn) + ly * Math.cos(turn);
    if (sy < 16 * view.u || sy > view.h - 16 * view.u) continue;
    ctx.fillText(String(d), lx, ly);
  }
  for (const band of [
    [0, 0.55, 2],
    [-130, 0.14, 1.2],
    [130, 0.14, 1.2],
  ]) {
    const [off, al, lw] = band;
    ctx.beginPath();
    ctx.moveTo(-view.w, off * view.u);
    ctx.lineTo(view.w, off * view.u);
    ctx.strokeStyle = `rgba(60,48,28,${al})`;
    ctx.lineWidth = lw;
    ctx.stroke();
    if (off === 0) {
      ctx.strokeStyle = 'rgba(60,48,28,0.2)';
      ctx.lineWidth = 1;
      for (let x = -view.w; x < view.w; x += 64 * view.u) {
        ctx.beginPath();
        ctx.moveTo(x, 4);
        ctx.lineTo(x - 10 * view.u, 18 * view.u);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// A feathered shield over the copy block: it erases the ruled horizon, the dial arcs and the
// degree labels beneath the text, then repaints the backdrop under the fade, so no line or
// label ever crosses readable letters at any tilt and the shield itself never shows. The fade
// also reaches the four corners of the frame, so a tilted dial mark may never enter there.
function drawCopyShield() {
  const u = view.u;
  const ccx = view.w * 0.06 + 160 * u; // sits over .copy (left 6vw, top 10vh)
  const ccy = view.h * 0.10 + 156 * u;
  const rx = 260 * u;
  const ry = 220 * u;
  const outer = rx + 85 * u;
  ctx.save();
  ctx.translate(ccx, ccy);
  ctx.scale(1, ry / rx);
  const shield = ctx.createRadialGradient(0, 0, rx, 0, 0, outer);
  shield.addColorStop(0, 'rgba(0,0,0,1)');
  shield.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shield;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillRect(-outer, -outer, outer * 2, outer * 2);
  ctx.restore();
  const cr = 320 * u; // corner fades: nothing of the dial may enter at a corner of the frame
  for (const corner of [
    [0, 0],
    [view.w, 0],
    [0, view.h],
    [view.w, view.h],
  ]) {
    ctx.save();
    ctx.translate(corner[0], corner[1]);
    const fade = ctx.createRadialGradient(0, 0, cr * 0.4, 0, 0, cr);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fade;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillRect(-cr, -cr, cr * 2, cr * 2);
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = view.bg;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.restore();
}

function bubbleCapsule(x, y, w, h, a) {
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = '#f4ffd4';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x - w * 0.18, y - h * 0.16, w * 0.22, h * 0.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBubbles(split) {
  const half = view.vialW / 2 - 44 * view.u;
  const o = clamp(bub.x, -half, half);
  const dir = Math.sign(o || 1);
  const mw = 66 * view.u * (1 - 0.42 * split);
  const mh = 30 * view.u * (1 - 0.22 * split);
  const mx = o - dir * 26 * view.u * split;
  const sx = -dir * (half + 6 * view.u);
  const sw = (22 + 20 * split) * view.u;
  const sh = (15 + 9 * split) * view.u;
  if (split > 0.02 && split < 0.98) {
    const neck = (1 - split) * (1 - split);
    const nH = 16 * view.u * neck + 2;
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#f2ffd2';
    ctx.beginPath();
    ctx.roundRect(Math.min(mx, sx), -nH / 2, Math.abs(sx - mx), nH, nH / 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  bubbleCapsule(mx, 0, mw, mh, 1);
  if (split > 0.02) bubbleCapsule(sx, 2 * view.u, sw, sh, split);
}

function drawLevel(t, split) {
  const u = view.u;
  const px = Number.isFinite(bodyX.x) ? bodyX.x : view.w / 2;
  const py = Number.isFinite(bodyY.x) ? bodyY.x : view.h * 0.52;
  const bw = view.levelW;
  const bh = view.levelH;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(bodyRoll.x * 0.5 * rad(1));
  ctx.save();
  ctx.translate(0, 14 * u);
  ctx.beginPath();
  ctx.ellipse(0, bh / 2, bw * 0.42, 16 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,30,16,0.14)';
  ctx.fill();
  ctx.restore();
  const g = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
  g.addColorStop(0, '#4e4130');
  g.addColorStop(0.5, '#372d1f');
  g.addColorStop(1, '#241d13');
  ctx.beginPath();
  ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 30 * u);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#171006';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(210,175,110,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-bw / 2 + 34 * u, -bh / 2 + 8 * u);
  ctx.lineTo(bw / 2 - 34 * u, -bh / 2 + 8 * u);
  ctx.stroke();
  for (const corner of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    ctx.beginPath();
    ctx.arc(corner[0] * (bw / 2 - 26 * u), corner[1] * (bh / 2 - 22 * u), 6 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#1b1409';
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,175,110,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // the vial
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-view.vialW / 2, -view.vialH / 2, view.vialW, view.vialH, view.vialH / 2);
  ctx.clip();
  ctx.fillStyle = '#161d0e';
  ctx.fillRect(-view.vialW / 2, -view.vialH / 2, view.vialW, view.vialH);
  const surf = -view.vialH * 0.16 + Math.sin(t * 3) * 1.5 * u + bub.x * 0.08;
  ctx.save();
  ctx.translate(0, surf);
  ctx.rotate(-bodyRoll.x * 0.9 * rad(1));
  ctx.fillStyle = 'rgba(178,220,54,0.94)';
  ctx.fillRect(-view.vialW, 0, view.vialW * 2, view.vialH);
  ctx.fillStyle = 'rgba(140,178,30,0.9)';
  ctx.fillRect(-view.vialW, 0, view.vialW * 2, 3 * u);
  ctx.restore();
  drawBubbles(split);
  ctx.strokeStyle = 'rgba(240,250,210,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-view.vialW / 2 + 12 * u, -view.vialH / 2 + 8 * u);
  ctx.quadraticCurveTo(0, -view.vialH / 2 + 2 * u, view.vialW / 2 - 12 * u, -view.vialH / 2 + 8 * u);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(-view.vialW / 2, -view.vialH / 2, view.vialW, view.vialH, view.vialH / 2);
  ctx.strokeStyle = 'rgba(226,236,190,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // centre witness lines
  ctx.strokeStyle = '#d9b25c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26 * u, -view.vialH / 2 + 6 * u);
  ctx.lineTo(-26 * u, view.vialH / 2 - 6 * u);
  ctx.moveTo(26 * u, -view.vialH / 2 + 6 * u);
  ctx.lineTo(26 * u, view.vialH / 2 - 6 * u);
  ctx.stroke();
  // decorative end vials
  for (const side of [-1, 1]) {
    const ex = side * (bw / 2 - 58 * u);
    ctx.beginPath();
    ctx.arc(ex, 0, 20 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#161d0e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(226,236,190,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex - 5 * u, 3 * u, 4.5 * u, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(240,250,214,0.65)';
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(210,175,110,0.6)';
  ctx.font = `500 ${Math.round(11 * u)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LEVELRITE №4 · 0.02 mm/m', bw / 2 - 240 * u, bh / 2 - 20 * u);
  // sweeping gleam on the body
  const gs = Math.sin(t * 0.9) * bw * 0.4;
  const ga = Math.max(0, 1 - Math.abs(gs) / (bw * 0.22)) * 0.1;
  if (ga > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 30 * u);
    ctx.clip();
    ctx.globalAlpha = ga;
    ctx.fillStyle = '#fff6dd';
    ctx.fillRect(gs - 46 * u, -bh / 2, 92 * u, bh);
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  ctx.restore();
}

const fmtDeg = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1).padStart(4, '0')}°`;

function setChip(mag, split) {
  const r = `ROLL ${fmtDeg(roll.x)} · PITCH ${fmtDeg(pitch.x)}`;
  const s = split > 0.3 ? 'SHEARED AT THE MENISCUS' : Math.abs(bub.x) < 6 * view.u && mag < 2 ? 'TRUE LEVEL' : 'SEEKING…';
  if (r !== state.lastReadout) {
    readoutEl.textContent = r;
    state.lastReadout = r;
  }
  if (s !== state.lastState) {
    stateEl.textContent = s;
    state.lastState = s;
  }
}

function frame(nowMs) {
  const t = nowMs / 1000; // the one clock: milliseconds in, seconds out
  const dt = clamp(t - state.lastT, 0.001, 0.05);
  state.lastT = t;
  state.clock = t;
  seek(bodyX, state.tx, BODY_FREQ, BODY_DAMP, dt);
  seek(bodyY, state.ty + view.drop, BODY_FREQ, BODY_DAMP, dt);
  const nx = clamp((state.tx - view.w / 2) / (view.w / 2), -1, 1);
  const ny = clamp((state.ty - view.h / 2) / (view.h / 2), -1, 1);
  const len = Math.hypot(nx, ny);
  const sc = len > 1 ? 1 / len : 1;
  const rollT = -nx * sc * MAX_TILT;
  const pitchT = ny * sc * MAX_PITCH;
  seek(roll, rollT, DIAL_FREQ, DIAL_DAMP, dt);
  seek(pitch, pitchT, DIAL_FREQ, DIAL_DAMP, dt);
  seek(bodyRoll, rollT, BODYROLL_FREQ, BODYROLL_DAMP, dt);
  const mag = Math.hypot(roll.x, pitch.x);
  const split = clamp((mag - SPLIT_AT) / SPLIT_RANGE, 0, 1);
  const oTarget = -Math.sign(roll.x || 1) * Math.min(130 * view.u, mag * SLOSH_GAIN * view.u);
  seek(bubLag, oTarget, BUBBLE_LAG_FREQ, BUBBLE_LAG_DAMP, dt);
  seek(bub, bubLag.x + 3 * view.u * Math.sin(t * 1.1), BUBBLE_FREQ, BUBBLE_DAMP, dt);
  ctx.clearRect(0, 0, view.w, view.h);
  ctx.fillStyle = view.bg;
  ctx.fillRect(0, 0, view.w, view.h);
  drawDial();
  drawCopyShield();
  drawLevel(t, split);
  setChip(mag, split);
  requestAnimationFrame(frame);
}

let lastPX = null;
window.addEventListener('pointermove', (ev) => {
  state.moved = true;
  if (lastPX !== null) bub.v += (ev.clientX - lastPX) * SLOSH_FLING;
  lastPX = ev.clientX;
  state.tx = ev.clientX;
  state.ty = ev.clientY;
});
window.addEventListener('resize', layout);
document.fonts.load('500 12px "Inter Var"').then(() => {});
layout();
requestAnimationFrame(frame);
