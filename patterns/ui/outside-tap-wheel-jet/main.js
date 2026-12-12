/**
 * Outside tap burst — a garden-morning scene drawn as a pure function of the clock.
 * The verdigris wheel gives way in three stiff jerks, the pipe shudders once with water
 * hammer and sputters, then a fat jet arcs into the galvanized bucket and it slowly fills.
 */

// --- Tunables ----------------------------------------------------------------------------
const T_FIRST_JERK = 0.15; // s before the wheel makes its first jerk
const JERK_GAP = 0.34;     // s between the starts of the three jerks
const JERK_DUR = 0.22;     // s one jerk takes
const JERK_DEG = 100;      // degrees the wheel gains per jerk
const T_HAMMER = 1.05;     // s when the water-hammer shudder begins
const HAMMER_AMP = 22;     // px of the shudder at its peak
const HAMMER_DECAY = 2.2;  // 1/s decay of the shudder
const HAMMER_WOBBLE = 7.9; // rad/s of the shudder
const T_JET = 1.62;        // s when the jet breaks clean from the spout
const JET_FILL = 0.55;     // s the jet takes to fatten
const FILL_RATE = 0.30;    // bucket fraction filled per second
// ------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (p) => 1 - (1 - p) ** 3;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const dotEl = document.querySelector('[data-dot]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let t0 = -1;
let last = 0;
let chipKey = '';

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

const pipeX = () => W * 0.655;
const bodyCY = () => H * 0.335;
const tipP = () => ({ x: W * 0.755, y: H * 0.47 });
const wheelC = () => ({ x: W * 0.655, y: H * 0.245 });
const wheelR = () => Math.min(W, H) * 0.078;
const groundY = () => H * 0.88;
const bucket = () => ({ x0: W * 0.7, x1: W * 0.806, top: H * 0.665 });

function wheelAngle(t) {
  let a = 0;
  for (let k = 0; k < 3; k++) {
    a += JERK_DEG * easeOutCubic(clamp01((t - (T_FIRST_JERK + k * JERK_GAP)) / JERK_DUR));
  }
  return a;
}

function hammerX(t) {
  if (t < T_HAMMER) return 0;
  const dt = t - T_HAMMER;
  return HAMMER_AMP * Math.exp(-HAMMER_DECAY * dt) * Math.sin(HAMMER_WOBBLE * dt);
}

function drawWall() {
  ctx.fillStyle = '#cbb493';
  ctx.fillRect(0, 0, W, H);
  const bh = Math.round(H * 0.055);
  const bw = Math.round(bh * 2.6);
  for (let r = 0; r * bh < H; r++) {
    const off = (r % 2) * bw * 0.5;
    for (let x = -bw; x < W + bw; x += bw) {
      const j = (r * 13 + Math.round(x / bw) * 7) % 5;
      ctx.fillStyle = ['#b5805c', '#aa744f', '#bd8a64', '#a26c48', '#b77e58'][j];
      ctx.fillRect(x + off + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }
  const lg = ctx.createLinearGradient(0, 0, W * 0.9, H);
  lg.addColorStop(0, 'rgba(255,214,150,0.40)');
  lg.addColorStop(0.55, 'rgba(255,205,140,0.10)');
  lg.addColorStop(1, 'rgba(70,40,60,0.20)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, W, H);
}

function drawGround() {
  const gy = groundY();
  ctx.fillStyle = '#c9b391';
  ctx.fillRect(0, gy, W, H - gy);
  ctx.fillStyle = 'rgba(90,60,40,0.30)';
  for (let x = 0; x < W; x += Math.round(W * 0.13)) ctx.fillRect(x, gy, 3, H - gy);
  ctx.fillRect(0, gy + (H - gy) * 0.52, W, 3);
  ctx.fillStyle = 'rgba(60,30,20,0.28)';
  ctx.fillRect(0, gy, W, 6);
}

function drawWheel(t) {
  const c = wheelC();
  const r = wheelR();
  const a = (wheelAngle(t) * Math.PI) / 180;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(a);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4f8a7b';
  ctx.lineWidth = r * 0.17;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190,228,212,0.7)';
  ctx.lineWidth = r * 0.06;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.97, -2.4, -0.7);
  ctx.stroke();
  ctx.strokeStyle = '#5d9a89';
  ctx.lineWidth = r * 0.13;
  for (let k = 0; k < 5; k++) {
    const ang = (k * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r * 0.18, Math.sin(ang) * r * 0.18);
    ctx.lineTo(Math.cos(ang) * r * 0.82, Math.sin(ang) * r * 0.82);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#c9a04e';
  ctx.beginPath();
  ctx.arc(c.x, c.y, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8f6a2a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#7a5a26';
  ctx.beginPath();
  ctx.arc(c.x, c.y, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
}

function drawTap(t) {
  const hx = hammerX(t);
  const px = pipeX();
  const cy = bodyCY();
  const tip = tipP();
  ctx.save();
  ctx.translate(hx, 0);
  ctx.fillStyle = 'rgba(70,35,25,0.20)';
  ctx.beginPath();
  ctx.ellipse(px + 84, cy + 40, 58, 150, 0, 0, Math.PI * 2);
  ctx.fill();
  let g = ctx.createLinearGradient(px - 14, 0, px + 14, 0);
  g.addColorStop(0, '#8f6a2a');
  g.addColorStop(0.4, '#d9b45f');
  g.addColorStop(1, '#7a5a26');
  ctx.fillStyle = g;
  ctx.fillRect(px - 14, H * 0.135, 28, cy - H * 0.135 + 8);
  for (const by of [H * 0.185, H * 0.27]) {
    ctx.fillStyle = '#5c4a22';
    ctx.beginPath();
    ctx.roundRect(px - 22, by, 44, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#d9c9a8';
    ctx.beginPath();
    ctx.arc(px - 17, by + 4.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + 17, by + 4.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  g = ctx.createLinearGradient(0, cy - 30, 0, cy + 30);
  g.addColorStop(0, '#e2c47a');
  g.addColorStop(0.45, '#c39a48');
  g.addColorStop(1, '#8f6a2a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(px - 62, cy - 30, 124, 60, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,62,20,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#a8863c';
  ctx.fillRect(px - 9, wheelC().y, 18, cy - 30 - wheelC().y + 10);
  ctx.strokeStyle = '#a8803a';
  ctx.lineWidth = 21;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px + 54, cy - 10);
  ctx.bezierCurveTo(px + 96, cy - 12, tip.x - 6, cy + 16, tip.x, tip.y - 26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(238,206,130,0.75)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(px + 54, cy - 16);
  ctx.bezierCurveTo(px + 94, cy - 18, tip.x - 12, cy + 12, tip.x - 6, tip.y - 28);
  ctx.stroke();
  ctx.fillStyle = '#8f6a2a';
  ctx.beginPath();
  ctx.roundRect(tip.x - 10, tip.y - 30, 20, 30, 5);
  ctx.fill();
  drawWheel(t);
  ctx.restore();
}

function bucketPath(insetTop) {
  const b = bucket();
  const gy = groundY();
  ctx.beginPath();
  ctx.moveTo(b.x0, b.top + insetTop);
  ctx.lineTo(b.x1, b.top + insetTop);
  ctx.lineTo(b.x1 - (b.x1 - b.x0) * 0.1, gy);
  ctx.lineTo(b.x0 + (b.x1 - b.x0) * 0.1, gy);
  ctx.closePath();
}

function waterLevel(t) {
  return clamp01((t - T_JET - 0.2) * FILL_RATE) * 0.62;
}

function drawBucketBack(t) {
  const b = bucket();
  const gy = groundY();
  ctx.fillStyle = '#39414a';
  bucketPath(4);
  ctx.fill();
  const lvl = waterLevel(t);
  if (lvl > 0.01) {
    ctx.save();
    bucketPath(4);
    ctx.clip();
    const wy = gy - (gy - b.top) * lvl;
    ctx.fillStyle = '#5b7fa6';
    ctx.fillRect(b.x0, wy, b.x1 - b.x0, gy - wy);
    ctx.strokeStyle = 'rgba(220,238,250,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = b.x0; x <= b.x1; x += 8) {
      const y = wy + Math.sin(x * 0.05 + t * 6) * 1.6;
      if (x === b.x0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawBucketFront() {
  const b = bucket();
  const gy = groundY();
  ctx.fillStyle = 'rgba(50,28,18,0.30)';
  ctx.beginPath();
  ctx.ellipse((b.x0 + b.x1) / 2 + 8, gy + 4, (b.x1 - b.x0) * 0.62, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(b.x0, 0, b.x1, 0);
  g.addColorStop(0, '#b6c2c6');
  g.addColorStop(0.45, '#93a2a8');
  g.addColorStop(1, '#6f7e85');
  ctx.fillStyle = g;
  bucketPath(9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52,62,68,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(52,62,68,0.35)';
  ctx.lineWidth = 3;
  for (const f of [0.3, 0.62]) {
    const y = b.top + (gy - b.top) * f;
    const ins = ((gy - y) / (gy - b.top)) * (b.x1 - b.x0) * 0.1;
    ctx.beginPath();
    ctx.moveTo(b.x0 + ins + 4, y);
    ctx.lineTo(b.x1 - ins - 4, y);
    ctx.stroke();
  }
  const lg = ctx.createLinearGradient(0, b.top - 4, 0, b.top + 12);
  lg.addColorStop(0, '#c4ced2');
  lg.addColorStop(1, '#7c8b92');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.roundRect(b.x0 - 5, b.top - 4, b.x1 - b.x0 + 10, 15, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52,62,68,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#5c666b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(b.x1 + 4, b.top + 26, 40, -Math.PI * 0.5, Math.PI * 0.45);
  ctx.stroke();
}

function drawJet(t) {
  const s = clamp01((t - T_JET) / JET_FILL);
  if (s <= 0) return;
  const tip = tipP();
  const sx = tip.x;
  const sy = tip.y - 2;
  const lx = W * 0.752;
  const ly = H * 0.845;
  const N = 26;
  const yAt = (q) => sy + (ly - sy) * (q * q * 0.8 + q * 0.2);
  const xAt = (q) => sx + (lx - sx) * q;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const q = i / N;
    const w = (13 + 5 * q) * (0.35 + 0.65 * s);
    const p = [xAt(q) - w / 2, yAt(q)];
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  for (let i = N; i >= 0; i--) {
    const q = i / N;
    const w = (13 + 5 * q) * (0.35 + 0.65 * s);
    ctx.lineTo(xAt(q) + w / 2, yAt(q));
  }
  ctx.closePath();
  ctx.fillStyle = `rgba(206,231,246,${0.62 + 0.25 * s})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(244,252,255,${0.9 * s})`;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  for (let i = 0; i <= N; i++) {
    const q = i / N;
    ctx.lineTo(xAt(q), yAt(q));
  }
  ctx.stroke();
}

const GOUTS = [1.12, 1.38];
function drawSputter(t) {
  const tip = tipP();
  for (const g0 of GOUTS) {
    const u = (t - g0) / 0.3;
    if (u <= 0 || u >= 1) continue;
    const len = 112 * easeOutCubic(u);
    const al = 1 - Math.max(0, (u - 0.6) / 0.4);
    ctx.fillStyle = `rgba(206,231,246,${0.8 * al})`;
    ctx.beginPath();
    ctx.moveTo(tip.x - 14, tip.y - 4);
    ctx.lineTo(tip.x + 14, tip.y - 4);
    ctx.lineTo(tip.x + 8 + Math.sin(u * 5) * 5, tip.y + len);
    ctx.lineTo(tip.x - 8 + Math.sin(u * 5) * 5, tip.y + len);
    ctx.closePath();
    ctx.fill();
  }
  for (let k = 0; k < 4; k++) {
    const tk = T_HAMMER + 0.05 * k;
    const u = (t - tk) / 0.4;
    if (u <= 0 || u >= 1) continue;
    ctx.fillStyle = 'rgba(206,231,246,0.9)';
    ctx.beginPath();
    ctx.arc(tip.x - 8 + k * 6, tip.y + u * u * 150, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

const drops = [];
let spawnAcc = 0;
function stepSplash(dt, t) {
  const s = clamp01((t - T_JET) / JET_FILL);
  spawnAcc += dt * 80 * s;
  const b = bucket();
  while (spawnAcc >= 1 && drops.length < 90) {
    spawnAcc -= 1;
    drops.push({
      x: W * 0.752 + (Math.random() - 0.5) * 12,
      y: H * 0.845,
      vx: (Math.random() - 0.5) * 150,
      vy: -70 - Math.random() * 190,
      life: 0.4 + Math.random() * 0.3,
      age: 0,
    });
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt;
    d.vy += 980 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.age > d.life || d.y > groundY() - 6 || d.x < b.x0 - 30 || d.x > b.x1 + 30) {
      drops.splice(i, 1);
    }
  }
}

function drawSplash(t) {
  const s = clamp01((t - T_JET) / JET_FILL);
  if (s <= 0) return;
  ctx.save();
  bucketPath(9);
  ctx.clip();
  ctx.strokeStyle = `rgba(224,242,252,${0.5 * s})`;
  ctx.lineWidth = 2;
  for (const [r, a0, a1] of [[10, -2.6, -0.5], [17, -2.4, -0.7]]) {
    ctx.beginPath();
    ctx.arc(W * 0.752, H * 0.845, r, a0, a1);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(224,242,252,0.92)';
  for (const d of drops) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function stageInfo(t) {
  if (t < T_FIRST_JERK) return ['SHUT', '#8a8577'];
  if (t < T_HAMMER) {
    const n = Math.min(3, Math.floor((t - T_FIRST_JERK) / JERK_GAP) + 1);
    return [`TURNING · JERK ${n} OF 3`, '#b8862e'];
  }
  if (t < T_JET) return ['WATER HAMMER', '#b8451a'];
  return ['RUNNING', '#3e7d46'];
}

function updateChip(t) {
  const info = stageInfo(t);
  const key = info[0] + info[1];
  if (key === chipKey) return;
  chipKey = key;
  stateEl.textContent = info[0];
  dotEl.style.background = info[1];
}

function frame(now) {
  if (t0 < 0) {
    t0 = now;
    last = now;
  }
  const t = (now - t0) / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  stepSplash(dt, t);
  ctx.clearRect(0, 0, W, H);
  drawWall();
  drawGround();
  drawTap(t);
  drawBucketBack(t);
  drawJet(t);
  drawSputter(t);
  drawBucketFront();
  drawSplash(t);
  updateChip(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
document.fonts.ready.then(() => {
  layout();
  requestAnimationFrame(frame);
});
