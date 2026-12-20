/**
 * Spider monkey brachiation. Three vines hang from the canopy; the monkey
 * pendulums under the vine it holds and, once the cursor rests near another
 * vine, times a load-up swing, releases at the top of the arc and flies a
 * ballistic hop (the initial velocity is solved to land its hands exactly on
 * the next grip) before swinging in under the new vine. The traversal always
 * heads toward the cursor's vine.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VINE_XS = [0.44, 0.55, 0.8]; // fractions of the width, left to right — all clear of the copy column
const ANCHOR_Y = 0.14; // fraction of the height where vines leave the canopy
const VINE_LEN = 232; // px from anchor to grip
const REST = 0.24; // seconds the cursor must rest before the monkey commits
const PREP_BLEND = 0.09; // seconds to swing back to the load-up apex
const PREP_SWING = 0.18; // seconds of the load-and-release swing
const BACK_APEX = 0.42; // rad swung away from the target while loading up
const REL_APEX = 0.4; // rad at the release point
const FLIGHT_T = 0.5; // seconds of the release arc
const G = 1900; // px/s^2 of the flight arc
const AMBIENT_AMP = 0.22; // rad of idle pendulum sway
const OMEGA = 5.46; // rad/s pendulum angular frequency
const COMMIT_COOLDOWN = 0.6; // seconds on a new vine before it goes again
const MONKEY_SCALE = 3;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let bgGrad = null;

function layout() {
  width = Math.max(320, stage.clientWidth);
  height = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#2f5c33');
  bgGrad.addColorStop(0.55, '#28512d');
  bgGrad.addColorStop(1, '#35663f');
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const anchorX = (i) => VINE_XS[i] * width;
const anchorY = () => ANCHOR_Y * height;
const grip = (i, theta) => ({ x: anchorX(i) + Math.sin(theta) * VINE_LEN, y: anchorY() + Math.cos(theta) * VINE_LEN });

// --- state ------------------------------------------------------------------------------------
const S = {
  cursor: null,
  lastMoveT: -9,
  vineIdx: 2,
  mode: 'hang', // hang | prep | fly
  theta: 0,
  prepT0: 0,
  blendFrom: 0,
  dir: -1,
  targetIdx: 1,
  flyT0: 0,
  flyFrom: { x: 0, y: 0 },
  flyV: { x: 0, y: 0 },
  flyTo: { x: 0, y: 0 },
  srcIdx: 2,
  releaseTheta: 0,
  catchT0: -99,
  dirLast: -1,
};

// dappled leaf shadows, fixed at load
const dapples = [];
{
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 18; i++) {
    dapples.push({ fx: 0.06 + rnd() * 0.88, fy: 0.28 + rnd() * 0.66, r: 16 + rnd() * 22, ph: rnd() * 6.28 });
  }
}

// --- canopy, trunks, ground -------------------------------------------------------------------
function drawCanopy() {
  const ay = anchorY();
  const layers = [
    { col: '#7fae5e', y: ay * 0.5, r: 104, drop: 0 },
    { col: '#699a4f', y: ay * 0.8, r: 88, drop: 18 },
    { col: '#567f41', y: ay, r: 74, drop: 36 },
  ];
  for (const L of layers) {
    ctx.fillStyle = L.col;
    ctx.beginPath();
    for (let x = -60; x <= width + 120; x += L.r * 1.35) {
      const wobble = Math.sin(x * 0.013) * L.r * 0.3;
      ctx.moveTo(x + L.r, L.y);
      ctx.arc(x, L.y + wobble, L.r, 0, Math.PI * 2);
    }
    ctx.fill();
    // scalloped lower edge of leaf clusters
    ctx.beginPath();
    for (let x = -60; x <= width + 120; x += L.r * 0.9) {
      ctx.moveTo(x + 26, L.y + L.drop + 26);
      ctx.arc(x, L.y + L.drop, 26, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

function drawTrunks() {
  for (const fx of [0.09, 0.95]) {
    const x = fx * width;
    ctx.fillStyle = '#1d3a27';
    ctx.beginPath();
    ctx.moveTo(x - 26, height);
    ctx.quadraticCurveTo(x - 14, height * 0.5, x - 20, 0);
    ctx.lineTo(x + 22, 0);
    ctx.quadraticCurveTo(x + 18, height * 0.5, x + 30, height);
    ctx.closePath();
    ctx.fill();
  }
}

function drawDapples(t) {
  ctx.fillStyle = 'rgba(226, 240, 170, 0.16)';
  for (const d of dapples) {
    const x = d.fx * width + Math.sin(t * 0.18 + d.ph) * 12;
    const y = d.fy * height + Math.cos(t * 0.13 + d.ph) * 7;
    ctx.beginPath();
    ctx.ellipse(x, y, d.r, d.r * 0.55, 0.5, 0, Math.PI * 2);
    ctx.ellipse(x + d.r * 0.5, y + d.r * 0.3, d.r * 0.55, d.r * 0.34, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScrim() {
  const g = ctx.createLinearGradient(0, 0, width * 0.44, 0);
  g.addColorStop(0, 'rgba(12, 26, 15, 0.78)');
  g.addColorStop(0.6, 'rgba(12, 26, 15, 0.42)');
  g.addColorStop(1, 'rgba(12, 26, 15, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width * 0.44, height);
}

function drawForeground() {
  ctx.fillStyle = '#1c3a24';
  for (const [fx, fy, r] of [[0.9, 0.96, 90], [0.99, 0.62, 70], [0.8, 1.02, 60]]) {
    ctx.beginPath();
    ctx.ellipse(fx * width, fy * height, r, r * 0.6, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- vines ------------------------------------------------------------------------------------
function drawVine(i, theta, t) {
  const ax = anchorX(i);
  const ay = anchorY();
  const g = grip(i, theta);
  ctx.strokeStyle = '#5c452a';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const mx = (ax + g.x) / 2 + Math.sin(t * 0.9 + i) * 4;
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx, (ay + g.y) / 2, g.x, g.y);
  ctx.stroke();
  // leaf pairs along the vine
  ctx.fillStyle = '#4f8a4c';
  for (const p of [0.35, 0.62]) {
    const lx = ax + (g.x - ax) * p;
    const ly = ay + (g.y - ay) * p;
    const lean = theta * 40;
    ctx.beginPath();
    ctx.ellipse(lx - 23, ly + 6, 24, 10, -0.5 + lean * 0.02, 0, Math.PI * 2);
    ctx.ellipse(lx + 23, ly + 12, 24, 10, 0.5 + lean * 0.02, 0, Math.PI * 2);
    ctx.fill();
  }
  // tip tuft
  ctx.fillStyle = '#71aa5c';
  ctx.beginPath();
  ctx.ellipse(g.x, g.y + 7, 16, 26, theta, 0, Math.PI * 2);
  ctx.fill();
}

// --- monkey -----------------------------------------------------------------------------------
function drawMonkeyHang(g, t) {
  const s = MONKEY_SCALE;
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(S.theta);
  ctx.scale(s, s);
  const bob = Math.sin(t * 2.4) * 1.6;
  // tail
  ctx.strokeStyle = '#5f4229';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 78 + bob);
  ctx.bezierCurveTo(26, 84 + bob, 38, 102 + bob, 30, 118 + bob);
  ctx.stroke();
  // legs
  ctx.strokeStyle = '#4f3620';
  ctx.lineWidth = 9;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 8, 74 + bob);
    ctx.quadraticCurveTo(side * 26, 92 + bob, side * 12, 108 + bob);
    ctx.stroke();
  }
  // torso
  ctx.fillStyle = '#5f4229';
  ctx.beginPath();
  ctx.ellipse(0, 52 + bob, 24, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  // tan chest
  ctx.fillStyle = '#a87e52';
  ctx.beginPath();
  ctx.ellipse(0, 56 + bob, 12, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  // head
  ctx.fillStyle = '#5f4229';
  ctx.beginPath();
  ctx.arc(0, 8 + bob, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8b88c';
  ctx.beginPath();
  ctx.ellipse(0, 12 + bob, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(-4, 6 + bob, 2, 0, Math.PI * 2);
  ctx.arc(4, 6 + bob, 2, 0, Math.PI * 2);
  ctx.fill();
  // canopy rim light on the head and shoulder
  ctx.strokeStyle = 'rgba(255, 238, 190, 0.5)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 8 + bob, 14.5, Math.PI * 1.02, Math.PI * 1.66);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 52 + bob, 22.5, 36.5, 0, Math.PI * 1.08, Math.PI * 1.62);
  ctx.stroke();
  // arms reaching up to the grip
  ctx.strokeStyle = '#4f3620';
  ctx.lineWidth = 9;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 12, 30 + bob);
    ctx.quadraticCurveTo(side * 16, 14, side * 5, 0);
    ctx.stroke();
  }
  // hands on the vine
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(-5, 0, 5, 0, Math.PI * 2);
  ctx.arc(5, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMonkeyFly(pos, vel, target, t) {
  const s = MONKEY_SCALE;
  const ang = Math.atan2(vel.y, vel.x) - Math.PI / 2;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  // tail streaming behind
  ctx.strokeStyle = '#5f4229';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 60);
  ctx.bezierCurveTo(-16, 78, 14, 92, -6, 108);
  ctx.stroke();
  // legs trailing
  ctx.strokeStyle = '#4f3620';
  ctx.lineWidth = 9;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 8, 58);
    ctx.quadraticCurveTo(side * 24, 74, side * 6, 88);
    ctx.stroke();
  }
  // torso stretched along the flight
  ctx.fillStyle = '#5f4229';
  ctx.beginPath();
  ctx.ellipse(0, 30, 22, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a87e52';
  ctx.beginPath();
  ctx.ellipse(0, 34, 11, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // head looking at the target grip
  ctx.fillStyle = '#5f4229';
  ctx.beginPath();
  ctx.arc(0, -12, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8b88c';
  ctx.beginPath();
  ctx.ellipse(0, -8, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(-4, -14, 2, 0, Math.PI * 2);
  ctx.arc(4, -14, 2, 0, Math.PI * 2);
  ctx.fill();
  // canopy rim light along the head and back
  ctx.strokeStyle = 'rgba(255, 238, 190, 0.5)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -12, 14.5, Math.PI * 1.02, Math.PI * 1.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 30, 20.5, 34.5, 0, Math.PI * 1.06, Math.PI * 1.7);
  ctx.stroke();
  // arms reaching out toward the next grip
  const reach = Math.atan2(target.y - pos.y, target.x - pos.x) - (ang + Math.PI / 2);
  ctx.strokeStyle = '#4f3620';
  ctx.lineWidth = 9;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 12, -26);
    ctx.quadraticCurveTo(side * 20 + Math.sin(reach) * 10, -44, Math.sin(reach) * 14, -58);
    ctx.stroke();
  }
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(Math.sin(reach) * 14 - 5, -60, 5, 0, Math.PI * 2);
  ctx.arc(Math.sin(reach) * 14 + 5, -60, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- traversal --------------------------------------------------------------------------------
function nearestVine(x) {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < VINE_XS.length; i++) {
    const d = Math.abs(anchorX(i) - x);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

function update(t) {
  // a resting cursor picks the monkey's next vine
  if (S.cursor && S.mode === 'hang' && t - S.lastMoveT > REST && t - S.catchT0 > COMMIT_COOLDOWN) {
    const target = nearestVine(S.cursor.x);
    if (target !== S.vineIdx) {
      S.targetIdx = target;
      S.dir = target < S.vineIdx ? -1 : 1;
      S.blendFrom = S.theta;
      S.prepT0 = t;
      S.mode = 'prep';
    }
  }

  if (S.mode === 'hang') {
    const settle = t - S.catchT0;
    if (settle < 2.2) {
      S.theta = S.dirLast * 0.42 * Math.sin(OMEGA * settle) * Math.exp(-settle / 1.1) + AMBIENT_AMP * Math.sin(t * OMEGA) * (1 - Math.exp(-settle / 0.9));
    } else {
      S.theta = AMBIENT_AMP * Math.sin(t * OMEGA);
    }
  } else if (S.mode === 'prep') {
    const tt = t - S.prepT0;
    const back = -S.dir * BACK_APEX;
    const rel = S.dir * REL_APEX;
    if (tt < PREP_BLEND) {
      S.theta = S.blendFrom + (back - S.blendFrom) * (tt / PREP_BLEND);
    } else if (tt < PREP_BLEND + PREP_SWING) {
      const k = (tt - PREP_BLEND) / PREP_SWING;
      const e = (1 - Math.cos(k * Math.PI)) / 2;
      S.theta = back + (rel - back) * e;
    } else {
      // release: solve the ballistic hop to land the hands on the next grip
      S.releaseTheta = rel;
      const p0 = grip(S.vineIdx, rel);
      const tCatch = t + FLIGHT_T;
      const micro = 0.05 * Math.sin(tCatch * OMEGA + 2);
      const p1 = grip(S.targetIdx, micro);
      S.flyFrom = p0;
      S.flyTo = p1;
      S.flyV.x = (p1.x - p0.x) / FLIGHT_T;
      S.flyV.y = (p1.y - p0.y) / FLIGHT_T - 0.5 * G * FLIGHT_T;
      S.flyT0 = t;
      S.srcIdx = S.vineIdx;
      S.mode = 'fly';
    }
  } else {
    const tf = t - S.flyT0;
    if (tf >= FLIGHT_T) {
      S.vineIdx = S.targetIdx;
      S.catchT0 = t;
      S.dirLast = S.dir;
      S.mode = 'hang';
      S.theta = 0;
    }
  }
}

function monkeyPos(t) {
  if (S.mode === 'fly') {
    const tf = t - S.flyT0;
    return {
      x: S.flyFrom.x + S.flyV.x * tf,
      y: S.flyFrom.y + S.flyV.y * tf + 0.5 * G * tf * tf,
      vx: S.flyV.x,
      vy: S.flyV.y + G * tf,
    };
  }
  const g = grip(S.vineIdx, S.theta);
  return { x: g.x, y: g.y + 10, vx: 0, vy: 0 };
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
  update(t);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);
  drawCanopy();
  drawTrunks();
  drawDapples(t);
  drawScrim();
  // the vine the monkey left springs back damped
  for (let i = 0; i < VINE_XS.length; i++) {
    let th = AMBIENT_AMP * 0.3 * Math.sin(t * OMEGA + i * 1.9);
    if (S.mode === 'fly' && i === S.srcIdx) {
      const tf = t - S.flyT0;
      th = S.releaseTheta * Math.exp(-tf * 1.4) * Math.cos(OMEGA * tf);
    }
    if (S.mode !== 'fly' && i === S.vineIdx) th = S.theta;
    if (S.mode === 'fly' && i === S.targetIdx) th = 0.05 * Math.sin(t * OMEGA + 2);
    drawVine(i, th, t);
  }
  const pos = monkeyPos(t);
  if (S.mode === 'fly') {
    drawMonkeyFly(pos, { x: pos.vx, y: pos.vy }, S.flyTo, t);
  } else {
    const g = grip(S.vineIdx, S.theta);
    drawMonkeyHang({ x: g.x, y: g.y }, t);
  }
  drawForeground();
  const n = S.vineIdx + 1;
  if (S.mode === 'fly') setChip(`Airborne · vine ${S.srcIdx + 1} → vine ${S.targetIdx + 1}`);
  else if (t - S.catchT0 < 1.5) setChip(`On vine ${n} · swinging`);
  else setChip(`On vine ${n} · hanging`);
  requestAnimationFrame(frame);
}

let lastPtrT = -9;
window.addEventListener('pointermove', (e) => {
  S.cursor = { x: e.clientX, y: e.clientY };
  S.lastMoveT = performance.now() / 1000;
  lastPtrT = S.lastMoveT;
});
window.addEventListener('pointerleave', () => {
  S.cursor = null;
});

window.addEventListener('resize', layout);
layout();
frame(performance.now());
