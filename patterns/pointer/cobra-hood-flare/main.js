/**
 * Charmed cobra. The snake sways upright from its basket and leans after the
 * cursor the way it would after a flute. A fast approach that STOPS close to
 * the head flares the hood wide and it holds, hissing, until the threat slows
 * or moves off; a dart that ends far away, or the hand simply slowing, lets it
 * settle back into its sway. The hood level drives the width, the spectacle
 * mark and the breath arcs.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RING = 180; // px around the head inside which a stopped dart flares the hood
const DART_SPEED = 900; // px/s of pointer travel that counts as a dart
const FLARE_RISE = 0.16; // seconds to open the hood fully
const FLARE_HOLD = 0.7; // seconds the flare holds after the dart that caused it
const FLARE_FALL = 0.6; // seconds to settle the hood back down
const SWAY_AMP = 14; // px of idle head sway
const LEAN = 26; // px the head leans toward a resting cursor
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// The scene keeps its own coordinate space and is magnified about the basket when
// drawn, so the snake reads at full size: the basket fills the lower third of the
// frame and the hood rises to about two thirds of its height, right of the copy.
const SCENE_K = 2;
const SCENE_FROM = { x: 0.52, y: 0.79 }; // basket centre, in scene coordinates
const SCENE_TO = { x: 0.66, y: 0.78 }; // where the same point lands on screen
function withScene(draw) {
  ctx.save();
  ctx.translate(width * SCENE_TO.x, height * SCENE_TO.y);
  ctx.scale(SCENE_K, SCENE_K);
  ctx.translate(-width * SCENE_FROM.x, -height * SCENE_FROM.y);
  draw();
  ctx.restore();
}
// the head in scene space mapped to where it is on screen, for pointer checks
function headScreen(p) {
  return {
    x: width * SCENE_TO.x + SCENE_K * (p.x - width * SCENE_FROM.x),
    y: height * SCENE_TO.y + SCENE_K * (p.y - height * SCENE_FROM.y),
  };
}

let width = 1;
let height = 1;
let poolGrad = null;

function layout() {
  width = Math.max(320, stage.clientWidth);
  height = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  poolGrad = ctx.createRadialGradient(width * 0.63, height * 0.52, 20, width * 0.63, height * 0.52, width * 0.5);
  poolGrad.addColorStop(0, 'rgba(238, 178, 102, 0.3)');
  poolGrad.addColorStop(0.55, 'rgba(238, 178, 102, 0.08)');
  poolGrad.addColorStop(1, 'rgba(238, 178, 102, 0)');
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// --- state ------------------------------------------------------------------------------------
const S = {
  cursor: null,
  level: 0, // 0 resting .. 1 flared
  darting: false,
  dartEnd: null,
  holdUntil: -9,
  decayAt: -9,
  triggeredAt: -9,
};

function headBase() {
  return { x: width * 0.475, y: height * 0.6 };
}
function basketPos() {
  return { x: width * 0.52, y: height * 0.79 };
}

let lastPtr = null;
window.addEventListener('pointermove', (e) => {
  const x = e.clientX;
  const y = e.clientY;
  const t = performance.now() / 1000;
  if (lastPtr) {
    const dt = Math.max(0.008, t - lastPtr.t);
    const spd = Math.hypot(x - lastPtr.x, y - lastPtr.y) / dt;
    if (spd > DART_SPEED) {
      S.darting = true;
      S.dartEnd = { x, y };
    }
  }
  lastPtr = { x, y, t };
  lastPtrT = t;
  S.cursor = { x, y };
});
window.addEventListener('pointerleave', () => {
  S.cursor = null;
});

function updateFlare(t) {
  const head = headScreen(headPos(t));
  // a dart that has stopped: flare only if it stopped inside the ring
  if (S.darting && t - lastPtrT > 0.08) {
    S.darting = false;
    if (S.dartEnd && Math.hypot(S.dartEnd.x - head.x, S.dartEnd.y - head.y) < RING) {
      S.holdUntil = t + FLARE_HOLD;
      S.triggeredAt = t;
    } else {
      S.decayAt = t + 0.1;
    }
  }
  if (t < S.holdUntil) {
    S.level = clamp(S.level + (t - (updateFlare.lastT || t)) / FLARE_RISE, 0, 1);
  } else {
    const from = Math.max(S.holdUntil, S.decayAt);
    if (t >= from) {
      S.level = clamp(1 - (t - from) / FLARE_FALL, 0, 1);
    }
  }
  updateFlare.lastT = t;
}

let lastPtrT = -9;

// --- scene drawing ----------------------------------------------------------------------------
function drawBackdrop() {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, '#0d120e');
  g.addColorStop(0.6, '#131a14');
  g.addColorStop(1, '#1a241c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // floor plane
  ctx.fillStyle = '#161e17';
  ctx.fillRect(0, height * 0.58, width, height * 0.42);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.fillRect(0, height * 0.58, width, 1);
  // lamplight pool
  ctx.fillStyle = poolGrad;
  ctx.fillRect(0, 0, width, height);
}

function drawBasket() {
  const { x, y } = basketPos();
  // ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 118, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  // flute leaning on the left of the basket, steep enough to stay beside the
  // hood even when it flares to its widest
  ctx.strokeStyle = '#d9bd92';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 84, y + 4);
  ctx.lineTo(x - 196, y - 150);
  ctx.stroke();
  ctx.fillStyle = '#6f5535';
  for (let i = 1; i <= 5; i++) {
    const fx = x - 84 - i * 18.6;
    const fy = y + 4 - i * 25;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#a97e4e';
  ctx.beginPath();
  ctx.arc(x - 80, y - 2, 18, 0, Math.PI * 2);
  ctx.fill();
  // pot body
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath();
  ctx.moveTo(x - 96, y - 12);
  ctx.bezierCurveTo(x - 88, y + 60, x + 88, y + 60, x + 96, y - 12);
  ctx.closePath();
  ctx.fill();
  // weave bands
  for (let i = 0; i < 5; i++) {
    const by = y - 6 + i * 13;
    const spread = 96 - i * 6;
    ctx.fillStyle = i % 2 === 0 ? '#8f6b40' : '#6f5230';
    ctx.beginPath();
    ctx.moveTo(x - spread, by);
    ctx.lineTo(x + spread, by);
    ctx.lineTo(x + spread - 4, by + 11);
    ctx.lineTo(x - spread + 4, by + 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 28, 14, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(x - spread + 6, by + 5);
    ctx.lineTo(x + spread - 6, by + 5);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // rim and mouth
  ctx.fillStyle = '#9c7748';
  ctx.beginPath();
  ctx.ellipse(x, y - 12, 98, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#120d08';
  ctx.beginPath();
  ctx.ellipse(x, y - 14, 84, 16, 0, 0, Math.PI * 2);
  ctx.fill();
}

function headPos(t) {
  const base = headBase();
  let hx = base.x + Math.sin(t * 1.05) * SWAY_AMP * (1 - S.level * 0.8);
  let hy = base.y + Math.sin(t * 2.1) * 5;
  if (S.cursor) {
    hx += clamp((S.cursor.x - hx) * 0.05, -LEAN, LEAN);
    hy += clamp((S.cursor.y - hy) * 0.05, -LEAN * 0.6, LEAN * 0.6);
  }
  if (S.level > 0.5) {
    hx += Math.sin(t * 34) * 1.4;
  }
  return { x: hx, y: hy };
}

function drawCobra(t) {
  const head = headPos(t);
  const { x: bx, y: by } = basketPos();
  const sway = Math.sin(t * 1.05) * 7 * (1 - S.level * 0.6);

  // body: an S from the basket mouth up to the neck
  ctx.strokeStyle = '#33513a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 52;
  ctx.beginPath();
  ctx.moveTo(bx + 14, by - 20);
  ctx.bezierCurveTo(bx + 46 + sway, by - 90, bx - 30 + sway * 1.6, by - 150, head.x + 6, head.y + 64);
  ctx.stroke();
  // belly stripe
  ctx.strokeStyle = '#e6d7ae';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(bx - 22, by - 24);
  ctx.bezierCurveTo(bx + 8 + sway, by - 92, bx - 44 + sway * 1.6, by - 152, head.x - 12, head.y + 62);
  ctx.stroke();
  // scale bands
  ctx.strokeStyle = 'rgba(16, 26, 18, 0.4)';
  ctx.lineWidth = 5;
  for (let i = 1; i <= 6; i++) {
    const p = i / 7;
    const sx = bx + 14 + (head.x + 6 - bx - 14) * p;
    const sy = by - 20 + (head.y + 64 - by + 20) * p;
    ctx.beginPath();
    ctx.moveTo(sx - 20, sy - 6);
    ctx.lineTo(sx + 18, sy + 4);
    ctx.stroke();
  }

  // hood: one wide shield — rounded top, sides sweeping down to the neck — its
  // width driven by the flare level
  const hw = 32 + S.level * 80;
  const domeR = 32 + S.level * 28;
  const shoulderY = head.y - (10 + S.level * 8);
  ctx.fillStyle = '#3f6b49';
  ctx.strokeStyle = S.level > 0.3 ? 'rgba(210, 224, 184, 0.6)' : '#1a2a1e';
  ctx.lineWidth = S.level > 0.3 ? 3.5 : 3;
  ctx.beginPath();
  ctx.moveTo(head.x - 24, head.y + 66);
  ctx.bezierCurveTo(head.x - hw * 0.98, head.y + 54, head.x - hw, head.y + 16, head.x - hw * 0.9, shoulderY);
  ctx.ellipse(head.x, shoulderY, hw * 0.9, domeR, 0, Math.PI, 0);
  ctx.bezierCurveTo(head.x + hw, head.y + 16, head.x + hw * 0.98, head.y + 54, head.x + 24, head.y + 66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (S.level > 0.12) {
    // spectacle mark on the shield, ringing the face
    ctx.strokeStyle = `rgba(236, 222, 184, ${(0.9 * S.level).toFixed(3)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(head.x, head.y + 14, 17 + S.level * 13, 23 + S.level * 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(236, 222, 184, ${(0.8 * S.level).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(head.x, head.y + 14, 4 + S.level * 2.5, 6 + S.level * 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // hood bars
    ctx.strokeStyle = 'rgba(18, 30, 20, 0.4)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const yy = head.y + 34 + i * 12;
      ctx.beginPath();
      ctx.moveTo(head.x - hw * 0.7 + i * 6, yy);
      ctx.quadraticCurveTo(head.x, yy + 8, head.x + hw * 0.7 - i * 6, yy);
      ctx.stroke();
    }
  }

  // head
  const tilt = clamp((head.x - bx) * 0.002 + (S.cursor ? clamp((S.cursor.x - head.x) * 0.0009, -0.3, 0.3) : 0), -0.3, 0.3);
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(tilt);
  ctx.fillStyle = '#41714c';
  ctx.strokeStyle = '#1a2a1e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e6d7ae';
  ctx.beginPath();
  ctx.ellipse(0, 8, 12, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141f16';
  ctx.beginPath();
  ctx.ellipse(-8.5, -9, 5.2, 6.2, 0, 0, Math.PI * 2);
  ctx.ellipse(8.5, -9, 5.2, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b060';
  ctx.beginPath();
  ctx.arc(-8.5, -9, 2.6, 0, Math.PI * 2);
  ctx.arc(8.5, -9, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 214, 0.9)';
  ctx.beginPath();
  ctx.arc(-7.5, -10.5, 1.1, 0, Math.PI * 2);
  ctx.arc(9.5, -10.5, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // tongue flicks
  const flicking = S.level > 0.4 ? (t * 6) % 1 < 0.5 : (t % 2.1) < 0.14;
  if (flicking) {
    const ext = S.level > 0.4 ? 24 + Math.sin(t * 30) * 4 : 16;
    ctx.strokeStyle = '#c9503c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(head.x + tilt * 10, head.y + 28);
    ctx.lineTo(head.x + tilt * 14, head.y + 28 + ext);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(head.x + tilt * 14, head.y + 28 + ext);
    ctx.lineTo(head.x + tilt * 14 - 5, head.y + 34 + ext);
    ctx.moveTo(head.x + tilt * 14, head.y + 28 + ext);
    ctx.lineTo(head.x + tilt * 14 + 5, head.y + 34 + ext);
    ctx.stroke();
  }

  // hiss breath arcs to the right of the hood, away from the copy
  if (S.level > 0.35) {
    const phase = (t * 1.4) % 1;
    for (let i = 0; i < 3; i++) {
      const adv = ((phase + i * 0.33) % 1) * 18;
      const a = clamp(0.55 * S.level * (1 - ((phase + i * 0.33) % 1)), 0.08, 0.55);
      ctx.strokeStyle = `rgba(232, 217, 176, ${a.toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(head.x + hw + 20 + i * 13 + adv, head.y - 14 + i * 16, 11 + i * 2.5, -0.9, 0.9);
      ctx.stroke();
    }
  }
}

// --- chip -------------------------------------------------------------------------------------
let chipText = '';
function setChip(text) {
  if (text === chipText) return;
  chipText = text;
  chip.textContent = text;
}

// --- frame loop -------------------------------------------------------------------------------
function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - (frame.lastT || t - 0.016)));
  updateFlare(t);
  frame.lastT = t;
  ctx.clearRect(0, 0, width, height);
  drawBackdrop();
  withScene(() => {
    drawBasket();
    drawCobra(t);
  });
  const label = S.level > 0.85 ? 'Hood · Flared' : S.level > 0.15 ? 'Hood · Settling' : 'Hood · Resting';
  setChip(label);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
frame(performance.now());
