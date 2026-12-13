/**
 * ROV umbilical dive. The submersible banks toward the pointer through green water while
 * the support ship above pays out her umbilical, which hangs in a gentle catenary that
 * pulls taut on the deep runs. Thrusters churn a bubble trail while she works; the scene
 * (water, light shafts, marine snow, wreck, kelp, ship) is pre-rendered once.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_TAU = 0.55; // seconds — how quickly the submersible chases the pointer
const WATERLINE = 0.1; // share of the viewport height that is sky
const MAX_DEPTH_M = 36; // seabed depth for the readout
const TETHER_SCALE_M = 44; // metres of umbilical at full frame height
const BUBBLE_LIFE = 1.6; // seconds a bubble survives
const ACCENT = '#ffd27a';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const roDepth = document.querySelector('[data-ro-depth]');
const roTether = document.querySelector('[data-ro-tether]');
const roThrust = document.querySelector('[data-ro-thrust]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const setText = (el, v) => {
  if (el && el.__v !== v) {
    el.__v = v;
    el.textContent = v;
  }
};

let W = 2;
let H = 2;
let wl = 2;
let bg = null;
const g = { craneX: 0, craneY: 0, winchX: 0, winchY: 0 };
const rov = { x: 0, y: 0, ang: 0 };
const bubbles = [];
let spawnAcc = 0;
let winchAng = 0;
let prevDist = 0;
let pointerSeen = false;
let px = 0;
let py = 0;
let inited = false;
let last = performance.now();

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  wl = H * WATERLINE;
  g.craneX = W * 0.345;
  g.craneY = wl - 44;
  g.winchX = W * 0.252;
  g.winchY = wl - 38;
  if (!inited) {
    rov.x = W * 0.31;
    rov.y = wl + 74;
    inited = true;
  }
  rov.x = clamp(rov.x, 110, W - 110);
  rov.y = clamp(rov.y, wl + 74, H - 80);
}

function drawWreck(b) {
  const keelY1 = H * 0.965;
  const keelY2 = H * 0.83;
  const ribs = 9;
  b.lineCap = 'round';
  b.strokeStyle = 'rgba(8,46,40,0.95)';
  for (let i = 0; i < ribs; i++) {
    const t = i / (ribs - 1);
    const x = W * (0.1 + t * 0.32);
    const y = keelY1 + (keelY2 - keelY1) * t;
    const hgt = 62 + Math.sin(t * Math.PI) * 44;
    b.lineWidth = 6 + t * 3;
    b.beginPath();
    b.moveTo(x, y);
    b.quadraticCurveTo(x + 16, y - hgt * 0.6, x + 6, y - hgt);
    b.stroke();
  }
  b.lineWidth = 9;
  b.beginPath();
  b.moveTo(W * 0.09, keelY1 + 6);
  b.lineTo(W * 0.44, keelY2 - 4);
  b.stroke();
  b.strokeStyle = 'rgba(70,160,130,0.35)';
  b.lineWidth = 2;
  b.beginPath();
  b.moveTo(W * 0.09, keelY1 + 1);
  b.lineTo(W * 0.44, keelY2 - 9);
  b.stroke();
  b.strokeStyle = 'rgba(8,46,40,0.95)';
  b.lineWidth = 7;
  b.beginPath();
  b.moveTo(W * 0.155, H * 0.9);
  b.lineTo(W * 0.115, H * 0.72);
  b.stroke();
  b.beginPath();
  b.moveTo(W * 0.115, H * 0.72);
  b.lineTo(W * 0.16, H * 0.68);
  b.stroke();
}

function drawKelp(b) {
  b.lineCap = 'round';
  b.strokeStyle = '#0a2d26';
  [[0.9, 0.56], [0.94, 0.64], [0.975, 0.5]].forEach(([fx, fy]) => {
    b.lineWidth = 6;
    b.beginPath();
    b.moveTo(W * fx, H + 10);
    b.bezierCurveTo(W * fx - 30, H * 0.86, W * fx + 26, H * 0.74, W * fx - 8, H * fy);
    b.stroke();
    b.lineWidth = 2.5;
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const bx = W * fx - 30 * (1 - t) * (1 - t) * 3 + 26 * 3 * (1 - t) * t * t;
      const by = H + 10 + (H * fy - H - 10) * (3 * (1 - t) * t * t + t * t * t);
      b.beginPath();
      b.moveTo(bx, by);
      b.quadraticCurveTo(bx + 22, by - 8, bx + 34, by - 2);
      b.stroke();
    }
  });
}

function drawShip(b) {
  const x0 = W * 0.06;
  const x1 = W * 0.3;
  const deck = wl - 30;
  b.fillStyle = '#0c211c';
  b.beginPath();
  b.moveTo(x0, wl + 4);
  b.lineTo(x0 + 10, deck);
  b.lineTo(x1 - 34, deck);
  b.lineTo(x1, wl - 4);
  b.lineTo(x1, wl + 6);
  b.closePath();
  b.fill();
  b.fillRect(x0 + 34, deck - 26, 64, 26);
  b.strokeStyle = '#0c211c';
  b.lineWidth = 3;
  b.beginPath();
  b.moveTo(x0 + 66, deck - 26);
  b.lineTo(x0 + 66, deck - 52);
  b.stroke();
  b.lineWidth = 5;
  b.beginPath();
  b.moveTo(W * 0.24, deck);
  b.lineTo(W * 0.268, deck - 34);
  b.lineTo(g.craneX, g.craneY);
  b.stroke();
  b.lineWidth = 2;
  b.beginPath();
  b.moveTo(W * 0.24, deck);
  b.lineTo(W * 0.268, deck - 10);
  b.stroke();
  b.fillStyle = 'rgba(214,240,225,0.65)';
  b.font = '600 11px ui-monospace, Menlo, monospace';
  b.fillText('SV ARDIC', x0 + 118, wl - 10);
}

function buildBg() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  const sky = b.createLinearGradient(0, 0, 0, wl);
  sky.addColorStop(0, '#dde7d6');
  sky.addColorStop(1, '#c2d4c4');
  b.fillStyle = sky;
  b.fillRect(0, 0, W, wl);

  const sea = b.createLinearGradient(0, wl, 0, H);
  sea.addColorStop(0, '#1b6157');
  sea.addColorStop(0.45, '#0d403a');
  sea.addColorStop(1, '#03211f');
  b.fillStyle = sea;
  b.fillRect(0, wl, W, H - wl);

  b.save();
  b.globalAlpha = 0.07;
  b.fillStyle = '#b9ecd2';
  [[0.16, 210], [0.36, 150], [0.52, 250]].forEach(([fx, fw]) => {
    b.beginPath();
    b.moveTo(W * fx, wl);
    b.lineTo(W * fx + fw, wl);
    b.lineTo(W * fx + fw * 2.2 + 120, H);
    b.lineTo(W * fx - 60, H);
    b.closePath();
    b.fill();
  });
  b.restore();

  let sd = 5;
  const srand = () => {
    sd = (sd * 16807) % 2147483647;
    return sd / 2147483647;
  };
  for (let i = 0; i < 170; i++) {
    b.fillStyle = `rgba(214,240,225,${0.05 + srand() * 0.14})`;
    b.beginPath();
    b.arc(srand() * W, wl + 20 + srand() * (H - wl - 30), 0.6 + srand() * 1.8, 0, Math.PI * 2);
    b.fill();
  }

  const silt = b.createLinearGradient(0, H - 90, 0, H);
  silt.addColorStop(0, 'rgba(12,52,45,0)');
  silt.addColorStop(1, 'rgba(6,36,32,0.9)');
  b.fillStyle = silt;
  b.fillRect(0, H - 90, W, 90);

  drawWreck(b);
  drawKelp(b);
  drawShip(b);

  b.fillStyle = 'rgba(220,245,228,0.5)';
  b.fillRect(0, wl - 1.5, W, 2.5);
  for (let x = 0; x < W; x += 46) {
    b.fillStyle = 'rgba(220,245,228,0.28)';
    b.fillRect(x + ((x / 46) % 2) * 12, wl + 5, 26, 1.6);
  }
}

function drawUmbilical() {
  const c = Math.cos(rov.ang);
  const sn = Math.sin(rov.ang);
  const ax = g.craneX;
  const ay = g.craneY;
  const bx = rov.x + -46 * c - -36 * sn;
  const by = rov.y + -46 * sn + -36 * c;
  const dist = Math.hypot(bx - ax, by - ay);
  const sag = Math.min(96, 26 + dist * 0.14);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  const n = 22;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    ctx.lineTo(ax + (bx - ax) * t, ay + (by - ay) * t + Math.sin(Math.PI * t) * sag);
  }
  ctx.strokeStyle = '#cfc9b8';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(10,30,26,0.5)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  return dist;
}

function drawWinch() {
  ctx.save();
  ctx.translate(g.winchX, g.winchY);
  ctx.rotate(winchAng);
  ctx.fillStyle = '#12251f';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3f6156';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(8, 0);
  ctx.moveTo(0, -8);
  ctx.lineTo(0, 8);
  ctx.stroke();
  ctx.restore();
}

function drawRov() {
  ctx.save();
  ctx.translate(rov.x, rov.y);
  ctx.rotate(rov.ang);
  const cone = ctx.createLinearGradient(105, -6, 330, -6);
  cone.addColorStop(0, 'rgba(205,240,220,0.16)');
  cone.addColorStop(1, 'rgba(205,240,220,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(96, -12);
  ctx.lineTo(330, -52);
  ctx.lineTo(330, 44);
  ctx.lineTo(96, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#141b18';
  ctx.fillRect(-70, 34, 8, 22);
  ctx.fillRect(48, 34, 8, 22);
  ctx.fillRect(-78, 54, 142, 5);
  ctx.fillStyle = '#1d2420';
  ctx.fillRect(-118, -26, 18, 40);
  ctx.fillStyle = '#e6b23a';
  ctx.beginPath();
  ctx.roundRect(-104, -32, 208, 52, 14);
  ctx.fill();
  ctx.fillStyle = '#182019';
  ctx.beginPath();
  ctx.roundRect(-104, 6, 208, 22, [4, 4, 12, 12]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,10,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-40, -32);
  ctx.lineTo(-40, 6);
  ctx.moveTo(30, -32);
  ctx.lineTo(30, 6);
  ctx.stroke();
  ctx.fillStyle = '#9fd6ca';
  ctx.beginPath();
  ctx.arc(104, -6, 26, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.fillStyle = '#122821';
  ctx.beginPath();
  ctx.arc(108, -6, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#232a24';
  ctx.fillRect(86, -34, 20, 10);
  ctx.fillStyle = '#20261f';
  ctx.beginPath();
  ctx.roundRect(-84, 24, 36, 20, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(40, 24, 36, 20, 6);
  ctx.fill();
  ctx.strokeStyle = '#46523f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-92, 34);
  ctx.lineTo(-84, 34);
  ctx.moveTo(76, 34);
  ctx.lineTo(84, 34);
  ctx.stroke();
  ctx.fillStyle = '#28312a';
  ctx.beginPath();
  ctx.arc(-6, -40, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff6a4a';
  ctx.beginPath();
  ctx.arc(-6, -40, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cfc9b8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(-46, -36, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const p = bubbles[i];
    p.age += dt;
    p.vy = Math.max(-110, p.vy - 70 * dt);
    p.vx *= 1 - 1.4 * dt;
    p.x += p.vx * dt + Math.sin(p.age * p.wob + p.ph) * 10 * dt;
    p.y += p.vy * dt;
    if (p.age > p.life || p.y < wl + 8) {
      bubbles.splice(i, 1);
      continue;
    }
    const a = (1 - p.age / p.life) * 0.75;
    ctx.strokeStyle = `rgba(215,255,240,${a})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(215,255,240,${a * 0.16})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(240,255,248,${a * 0.9})`;
    ctx.beginPath();
    ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function spawnBubble(vx, vy) {
  if (bubbles.length >= 220) return;
  const c = Math.cos(rov.ang);
  const sn = Math.sin(rov.ang);
  const lx = -100;
  const ly = 30;
  bubbles.push({
    x: rov.x + lx * c - ly * sn,
    y: rov.y + lx * sn + ly * c,
    vx: vx * 0.15 + (Math.random() - 0.5) * 26,
    vy: vy * 0.15 - 20 - Math.random() * 30,
    r: 1.8 + Math.random() * 3.4,
    age: 0,
    life: BUBBLE_LIFE * (0.7 + Math.random() * 0.6),
    wob: 3 + Math.random() * 5,
    ph: Math.random() * 6.28,
  });
}

function readouts(dist, speed) {
  const depth = clamp((rov.y - wl) / Math.max(1, H - wl), 0, 1) * MAX_DEPTH_M;
  setText(roDepth, `${depth.toFixed(1)} m`);
  setText(roTether, `${((dist / H) * TETHER_SCALE_M).toFixed(1)} m`);
  setText(roThrust, `${Math.round(clamp(speed / 2.4, 0, 100))} %`);
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const tx = pointerSeen ? clamp(px, 110, W - 110) : W * 0.31;
  const ty = pointerSeen ? clamp(py, wl + 74, H - 80) : wl + 74;
  const ox = rov.x;
  const oy = rov.y;
  const k = 1 - Math.exp(-dt / FOLLOW_TAU);
  rov.x += (tx - rov.x) * k;
  rov.y += (ty - rov.y) * k;
  const vx = (rov.x - ox) / dt;
  const vy = (rov.y - oy) / dt;
  const speed = Math.hypot(vx, vy);
  const tilt = clamp(Math.atan2(vy, Math.max(140, Math.abs(vx))) * 0.9, -0.4, 0.4);
  rov.ang += (tilt - rov.ang) * (1 - Math.exp(-dt / 0.3));
  if (speed > 30) spawnAcc += dt * Math.min(85, speed * 0.4);
  while (spawnAcc >= 1) {
    spawnAcc -= 1;
    spawnBubble(vx, vy);
  }

  ctx.drawImage(bg, 0, 0, W, H);
  drawWinch();
  const dist = drawUmbilical();
  winchAng += (dist - prevDist) / 12;
  prevDist = dist;
  drawBubbles(dt);
  drawRov();

  if (pointerSeen) {
    ctx.strokeStyle = 'rgba(255,210,122,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - 24, py);
    ctx.lineTo(px - 10, py);
    ctx.moveTo(px + 10, py);
    ctx.lineTo(px + 24, py);
    ctx.moveTo(px, py - 24);
    ctx.lineTo(px, py - 10);
    ctx.moveTo(px, py + 10);
    ctx.lineTo(px, py + 24);
    ctx.stroke();
  }

  readouts(dist, speed);
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (e) => {
  px = e.clientX;
  py = e.clientY;
  pointerSeen = true;
});

window.addEventListener('resize', () => {
  layout();
  buildBg();
});

layout();
buildBg();
ctx.drawImage(bg, 0, 0, W, H);
requestAnimationFrame(frame);
