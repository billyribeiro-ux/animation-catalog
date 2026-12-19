/**
 * Whisk & meringue. The whisk rides the pointer and works in circles: glossy liquid
 * ripples into soft peaks and stiffens to peaks that hold their fold. Rest the pointer
 * and the whisk lifts away — under-whipped peaks droop, stiff ones stand. The bowl's
 * swirl and drag marks read the work.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_R = 22;        // px radius of the whisking circles
const ORBIT_HZ = 3.1;      // whisking circles per second
const CHASE = 8;           // how fast the whisk catches the pointer (per second)
const STIFF_OFFSET = 0.2;  // seconds of work before stiffness starts to build
const STIFF_WORK = 1.5;    // seconds of work from first ripple to full stiffness
const VOLUME_WORK = 2.0;   // seconds of work until the bowl looks full
const REST_IDLE = 1.2;     // seconds of pointer rest before the whisk lifts
const REST_EASE = 1.6;     // how quickly the whisk settles into its rest
const MOUND_SITES = [
  // (u, v) on the meringue surface, in surface-ellipse units
  [0.10, -0.70], [-0.56, 0.55], [0.48, 0.25], [-0.14, -0.28], [0.02, 0.40],
];
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipPct = document.querySelector('[data-pct]');
const chipWord = document.querySelector('[data-word]');
const chipMode = document.querySelector('[data-mode]');

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const mounds = MOUND_SITES.map(([u, v], i) => ({ u, v, stir: 0, seed: i * 9 + 3 }));
const marks = [];
const ripples = [];

const pointer = { x: -1, y: -1, seen: false, idle: 0 };
const tip = { u: 0.05, v: 0.1 };
const whiskTip = { x: 0, y: 0 };
let phase = 0;
let work = 0;
let restAmt = 0;
let chipCache = '';

let W = 1, H = 1, DPR = 1;
let Rx = 350, Ry = 130, bx = 0, by = 0;
let srx = 240, sry = 70, scy = 0;
let bgGrad, poolGrad, copperGrad, interiorGrad, domeGrad, surfGrad;
const planish = [];
{
  const r = seeded(808);
  for (let i = 0; i < 110; i++) planish.push([r(), 0.1 + r() * 0.85, r()]);
}
const wireBlobs = [];
{
  const r = seeded(55);
  for (let i = 0; i < 4; i++) wireBlobs.push([0.3 + r() * 0.55, (r() - 0.5) * 1.6, 4 + r() * 4, r()]);
}

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const stiffness = () => clamp01((work - STIFF_OFFSET) / STIFF_WORK);

function clampSurf(u, v, lim) {
  const n = Math.hypot(u, v);
  return n > lim ? [u * (lim / n), v * (lim / n)] : [u, v];
}

function layout() {
  W = Math.max(360, window.innerWidth);
  H = Math.max(360, window.innerHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  Rx = Math.max(220, Math.min(W * 0.275, 420));
  Ry = Math.max(100, Math.min(H * 0.185, 190));
  bx = W * 0.45;
  by = H * 0.62;
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#152827');
  bgGrad.addColorStop(0.65, '#0f201f');
  bgGrad.addColorStop(1, '#0a1615');
  poolGrad = ctx.createRadialGradient(bx, by, Rx * 0.2, bx, by, Rx * 2.2);
  poolGrad.addColorStop(0, 'rgba(214, 232, 222, 0.10)');
  poolGrad.addColorStop(1, 'rgba(214, 232, 222, 0)');
  copperGrad = ctx.createLinearGradient(bx - Rx, 0, bx + Rx, 0);
  copperGrad.addColorStop(0, '#7d441d');
  copperGrad.addColorStop(0.3, '#c47a3e');
  copperGrad.addColorStop(0.55, '#a2622f');
  copperGrad.addColorStop(1, '#6e3a16');
  interiorGrad = ctx.createLinearGradient(0, by - Ry, 0, by + Ry);
  interiorGrad.addColorStop(0, '#431f0b');
  interiorGrad.addColorStop(1, '#6b3919');
  domeGrad = ctx.createLinearGradient(0, by - Ry * 1.4, 0, by + Ry);
  domeGrad.addColorStop(0, '#faf5ec');
  domeGrad.addColorStop(1, '#e3d7bf');
  surfGrad = ctx.createLinearGradient(0, by - Ry, 0, by + Ry * 0.4);
  surfGrad.addColorStop(0, '#f9f4ea');
  surfGrad.addColorStop(1, '#ece2cc');
  draw(performance.now() / 1000);
}

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.seen = true;
  pointer.idle = 0;
});

function update(dt) {
  const idle = pointer.seen ? (pointer.idle += dt) : 0;
  const rate = pointer.seen ? (idle > REST_IDLE ? Math.max(0, 1 - (idle - REST_IDLE) / 0.7) : 1) : 0;
  const restTarget = pointer.seen && idle > REST_IDLE ? 1 : 0;
  restAmt += (restTarget - restAmt) * (1 - Math.exp(-dt * (restTarget ? REST_EASE : 6)));
  work += dt * rate;
  const s = stiffness();
  const vol = Math.min(1, work / VOLUME_WORK);
  srx = 236 + 66 * vol;
  sry = 70 + 27 * vol;
  scy = by + 26 - 30 * vol;

  if (pointer.seen) {
    const [tu, tv] = clampSurf((pointer.x - bx) / srx, (pointer.y - scy) / sry, 0.92);
    const k = 1 - Math.exp(-dt * CHASE);
    tip.u += (tu - tip.u) * k;
    tip.v += (tv - tip.v) * k;
    phase += dt * Math.PI * 2 * ORBIT_HZ * Math.max(0.15, rate);
    let ou = tip.u + Math.cos(phase) * (ORBIT_R / srx);
    let ov = tip.v + Math.sin(phase) * (ORBIT_R / sry) * 0.55;
    [ou, ov] = clampSurf(ou, ov, 0.99);
    whiskTip.x = bx + ou * srx;
    whiskTip.y = scy + ov * sry;
    whiskTip.ou = ou;
    whiskTip.ov = ov;
    for (const m of mounds) {
      if (Math.hypot(ou - m.u, (ov - m.v) * 1.8) < 0.36) m.stir = 1;
    }
    if (rate > 0.3 && restAmt < 0.6) {
      marks.push({ u: ou, v: ov, a: 0.5 });
      if (marks.length > 30) marks.shift();
      if (Math.random() < dt * 3.2 && ripples.length < 6) ripples.push({ u: ou, v: ov, age: 0 });
    }
  } else {
    whiskTip.x = bx;
    whiskTip.y = scy;
  }

  for (const m of mounds) m.stir = Math.max(0, m.stir - dt / 1.2);
  for (const mk of marks) mk.a -= dt * 0.5;
  while (marks.length && marks[0].a <= 0) marks.shift();
  for (let i = ripples.length - 1; i >= 0; i--) {
    ripples[i].age += dt;
    if (ripples[i].age > 0.9) ripples.splice(i, 1);
  }
  updateChip(s, rate);
}

function updateChip(s, rate) {
  const pct = Math.round(s * 100);
  const word = s < 0.25 ? 'gloss' : s < 0.6 ? 'soft peaks' : s < 0.85 ? 'stiffening' : 'stiff';
  const mode = pointer.seen
    ? restAmt > 0.5
      ? s > 0.85 ? 'rest · holding' : 'rest · drooping'
      : rate > 0.2 ? 'whisking' : 'resting'
    : 'resting';
  const text = String(Math.min(999, pct)).padStart(3, '0');
  if (chipPct.textContent !== text) chipPct.textContent = text;
  if (word !== chipWord.textContent) chipWord.textContent = word;
  if (mode !== chipMode.textContent) chipMode.textContent = mode;
}

function drawMound(m, s, time) {
  const x = bx + m.u * srx;
  const y = scy + m.v * sry;
  const stir = Math.min(1, m.stir * 1.25);
  const restF = 1 - restAmt * (1 - (0.58 + 0.42 * s));
  const h = (16 + 64 * Math.pow(s, 1.4)) * (0.85 + 0.15 * stir) * restF;
  if (h < 3) {
    ctx.fillStyle = 'rgba(150, 128, 96, 0.10)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 16 + 20 * s, 5 + 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const w = (30 + 30 * s) * (1 + 0.4 * stir);
  const droop = restAmt * Math.max(0, 0.62 - s) * 60;
  const tipY = y - h + droop;
  const lean = (m.u > 0 ? 1 : -1) * (2 + 6 * (1 - s)) + Math.sin(time * 1.3 + m.u * 9) * 2 * stir;

  ctx.fillStyle = 'rgba(150, 128, 96, 0.12)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, w * 1.15, w * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f9f4eb';
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.bezierCurveTo(x - w * 0.9, y - h * 0.55, x - w * 0.25 + lean * 0.4, tipY + h * 0.1, x + lean * 0.6, tipY);
  ctx.bezierCurveTo(x + w * 0.35 + lean * 0.4, tipY + h * 0.15, x + w * 0.9, y - h * 0.5, x + w, y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(203, 187, 158, 0.30)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.15, y);
  ctx.bezierCurveTo(x + w * 0.35 + lean * 0.4, tipY + h * 0.15, x + w * 0.9, y - h * 0.5, x + w, y);
  ctx.closePath();
  ctx.fill();

  if (s > 0.45) {
    const f = Math.min(1, (s - 0.45) / 0.4);
    ctx.fillStyle = '#f9f4eb';
    ctx.beginPath();
    ctx.moveTo(x + lean * 0.6, tipY);
    ctx.quadraticCurveTo(x + lean * 0.6 + 16 * f, tipY - 2, x + lean * 0.6 + 20 * f, tipY + 7 * f + droop * 0.4);
    ctx.quadraticCurveTo(x + lean * 0.6 + 6 * f, tipY + 5 * f, x + lean * 0.6, tipY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(170, 150, 118, ${0.5 * f})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + lean * 0.6 + 2, tipY + 3);
    ctx.quadraticCurveTo(x + lean * 0.6 + 12 * f, tipY + 4 * f + droop * 0.3, x + lean * 0.6 + 19 * f, tipY + 8 * f + droop * 0.4);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(170, 150, 118, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.bezierCurveTo(x - w * 0.9, y - h * 0.55, x - w * 0.25 + lean * 0.4, tipY + h * 0.1, x + lean * 0.6, tipY);
  ctx.bezierCurveTo(x + w * 0.35 + lean * 0.4, tipY + h * 0.15, x + w * 0.9, y - h * 0.5, x + w, y);
  ctx.stroke();
}

function drawWhisk(time, rate) {
  const parkX = bx + Rx * 0.58;
  const parkY = by - Ry - 64;
  const e = smooth(restAmt);
  const tx = lerp(whiskTip.x, parkX, e);
  const ty = lerp(whiskTip.y, parkY, e);
  const ang = lerp(-0.98, -0.66, e);
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const px = -dy, py = dx;
  const LH = H * 0.17;
  const LB = H * 0.245;
  const jx = tx + dx * LB;
  const jy = ty + dy * LB;
  const hx = jx + dx * LH;
  const hy = jy + dy * LH;

  // motion arcs while it spins
  if (rate > 0.35 && restAmt < 0.5) {
    ctx.strokeStyle = 'rgba(240, 244, 240, 0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const rr = 40 + i * 20 + Math.sin(time * 9 + i) * 6;
      ctx.beginPath();
      ctx.ellipse(tx, ty, rr, rr * 0.5, 0, phase * 0.4 + i * 2, phase * 0.4 + i * 2 + 2.4);
      ctx.stroke();
    }
  }

  // handle
  ctx.strokeStyle = '#453f39';
  ctx.lineCap = 'round';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(jx, jy);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190, 185, 178, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(jx + px * 2, jy + py * 2);
  ctx.lineTo(hx + px * 2, hy + py * 2);
  ctx.stroke();
  ctx.fillStyle = '#2f2a26';
  ctx.beginPath();
  ctx.arc(hx, hy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#35302c';
  ctx.beginPath();
  ctx.arc(jx, jy, 6, 0, Math.PI * 2);
  ctx.fill();

  // wires: four bows from the collar to the tip, their width breathing with the spin
  ctx.strokeStyle = '#cfcac2';
  ctx.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    const f = Math.abs(Math.cos(phase * 0.9 + k * 1.05));
    const c = (18 + k * 9) * (0.5 + 0.5 * f);
    ctx.beginPath();
    ctx.moveTo(jx, jy);
    ctx.quadraticCurveTo(jx + px * c + dx * LB * 0.45, jy + py * c + dy * LB * 0.45, tx, ty);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(jx, jy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = '#cfcac2';
  ctx.beginPath();
  ctx.arc(tx, ty, 4, 0, Math.PI * 2);
  ctx.fill();

  // meringue carried on the wires when the whisk rests
  if (restAmt > 0.25) {
    for (const [t, off, r, tone] of wireBlobs) {
      const mx = lerp(jx, tx, t) + px * off * 12;
      const my = lerp(jy, ty, t) + py * off * 12;
      ctx.fillStyle = `rgba(250, 245, 236, ${Math.min(1, restAmt * 1.3) * (0.75 + tone * 0.25)})`;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function draw(time, rate) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = poolGrad;
  ctx.fillRect(0, 0, W, H);

  const s = stiffness();
  const vol = Math.min(1, work / VOLUME_WORK);
  const wallBaseY = by + Ry * 1.14;

  // bowl shadow and foot
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(bx, wallBaseY + 34, Rx * 0.82, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // copper body
  ctx.fillStyle = copperGrad;
  ctx.beginPath();
  ctx.moveTo(bx - Rx * 0.99, by);
  ctx.bezierCurveTo(bx - Rx * 0.96, by + Ry * 0.9, bx - Rx * 0.62, wallBaseY - 14, bx - Rx * 0.55, wallBaseY);
  ctx.lineTo(bx + Rx * 0.55, wallBaseY);
  ctx.bezierCurveTo(bx + Rx * 0.62, wallBaseY - 14, bx + Rx * 0.96, by + Ry * 0.9, bx + Rx * 0.99, by);
  ctx.ellipse(bx, by, Rx * 0.99, Ry * 0.99, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  // planishing dimples on the wall
  for (const [a, b, tone] of planish) {
    const x = bx + (a - 0.5) * 2 * Rx * 0.86;
    const yTop = by + Ry * Math.sqrt(Math.max(0, 1 - Math.pow((x - bx) / (Rx * 0.98), 2)));
    const y = lerp(yTop + 8, wallBaseY - 10, b);
    ctx.fillStyle = tone > 0.5 ? 'rgba(255, 214, 160, 0.14)' : 'rgba(66, 30, 8, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y, 3.4, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#4a2510';
  ctx.beginPath();
  ctx.ellipse(bx, wallBaseY, Rx * 0.55, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // rim plane and interior
  ctx.fillStyle = '#b26a36';
  ctx.beginPath();
  ctx.ellipse(bx, by, Rx, Ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = interiorGrad;
  ctx.beginPath();
  ctx.ellipse(bx, by + Ry * 0.02, Rx * 0.94, Ry * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 214, 160, 0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(bx, by, Rx, Ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // meringue climbing the back wall as the bowl fills
  if (vol > 0.03) {
    ctx.strokeStyle = `rgba(248, 243, 234, ${0.5 + vol * 0.4})`;
    ctx.lineWidth = 5 + 16 * vol;
    ctx.beginPath();
    ctx.ellipse(bx, by + Ry * 0.03, Rx * 0.9, Ry * 0.85, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }

  // the meringue mass and its surface
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.ellipse(bx, scy + sry * 0.4, srx * 1.06, sry * 1.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = surfGrad;
  ctx.beginPath();
  ctx.ellipse(bx, scy, srx, sry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 170, 140, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(bx, scy, srx, sry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // gloss, ripples and drag marks live on the surface
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(bx, scy, srx * 0.99, sry * 0.97, 0, 0, Math.PI * 2);
  ctx.clip();
  if (s < 0.55) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.30 * (1 - s / 0.55)})`;
    ctx.beginPath();
    ctx.ellipse(bx + Math.sin(time * 0.5) * srx * 0.15, scy - sry * 0.25, srx * 0.55, sry * 0.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of ripples) {
    const a = (1 - r.age / 0.9) * 0.26;
    ctx.strokeStyle = `rgba(203, 191, 168, ${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(bx + r.u * srx, scy + r.v * sry, 8 + r.age * 130, (8 + r.age * 130) * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const mk of marks) {
    ctx.strokeStyle = `rgba(179, 161, 132, ${mk.a * 0.2})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(bx + mk.u * srx, scy + mk.v * sry, 9, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // peaks
  for (const m of mounds) drawMound(m, s, time);

  drawWhisk(time, rate);
}

new ResizeObserver(layout).observe(document.body);
layout();

let last = performance.now();
function frame(now) {
  const raw = (now - last) / 1000;
  last = now;
  const steps = Math.max(1, Math.min(8, Math.ceil(raw / 0.033)));
  const dt = raw / steps;
  for (let i = 0; i < steps; i++) update(dt);
  // the whisk's current effort, derived from the pointer's idleness
  const rate = pointer.seen
    ? Math.max(0, 1 - Math.max(0, pointer.idle - REST_IDLE) / 0.7)
    : 0;
  draw(now / 1000, rate);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
