/**
 * Cuckoo clock. A chalet clock on a dark plank wall runs a compressed hour on a loop: the
 * pendulum swings, the hands tick their way round and the pinecone weights sink. At the top
 * of the hour the carved doors spring open, the bird pops out with an overshoot, flaps,
 * leans into three calls, then retreats and the doors close until the next hour.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 13; // seconds for one compressed hour
const DOORS_OPEN = 1.1; // loop time the doors start opening
const DOORS_DUR = 0.55; // seconds the doors take
const BIRD_OUT = DOORS_OPEN + 0.55; // loop time the bird starts emerging
const BIRD_DUR = 0.55; // seconds the bird takes to pop out
const BIRD_IN = 8.6; // loop time the bird starts retreating
const CALLS = [2.1, 3.6, 5.1]; // loop times of the three calls
const CALL_DUR = 0.5; // seconds each call lasts
const PENDULUM_PERIOD = 1.7; // seconds per full pendulum swing
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const statusEl = document.querySelector('[data-status]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let cx = 0;
let rTop = 0;
let glow = null;
let woodGrad = null;
let faceGrad = null;
let wallGrad = null;
let lastStatus = '';

const easeOutBack = (p) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};

function sprite(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  draw(c.getContext('2d'), c.width, c.height);
  return c;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const totalH = 470; // roof + body + pendulum in units
  unit = Math.max(0.5, Math.min(1.3, Math.min((height * 0.74) / totalH, (width * 0.4) / 360)));
  cx = width * 0.63;
  rTop = height * 0.47 - (totalH * unit) / 2;
  wallGrad = ctx.createLinearGradient(0, 0, 0, height);
  wallGrad.addColorStop(0, '#181310');
  wallGrad.addColorStop(1, '#100c09');
  woodGrad = ctx.createLinearGradient(cx - 150 * unit, 0, cx + 150 * unit, 0);
  woodGrad.addColorStop(0, '#4a3421');
  woodGrad.addColorStop(0.5, '#5e4429');
  woodGrad.addColorStop(1, '#42301e');
  faceGrad = ctx.createRadialGradient(cx, rTop + 150 * unit, 8, cx, rTop + 150 * unit, 64 * unit);
  faceGrad.addColorStop(0, '#f4ecd8');
  faceGrad.addColorStop(1, '#d9cbae');
  glow = sprite(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255, 190, 110, 0.32)');
    g.addColorStop(1, 'rgba(255, 190, 110, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
}

function drawWall(t) {
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 23 * unit; x < width; x += 46 * unit) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  ctx.stroke();
  ctx.globalAlpha = 0.9 + 0.1 * Math.sin(t * 1.3);
  ctx.drawImage(glow, cx - 340 * unit, rTop - 40 * unit, 680 * unit, 680 * unit);
  ctx.globalAlpha = 1;
}

function drawRoof(t) {
  const u = unit;
  const half = 168 * u;
  const base = rTop + 88 * u;
  // eaves
  ctx.fillStyle = '#332415';
  ctx.beginPath();
  ctx.moveTo(cx - half, base);
  ctx.lineTo(cx + half, base);
  ctx.lineTo(cx + half - 14 * u, base + 14 * u);
  ctx.lineTo(cx - half + 14 * u, base + 14 * u);
  ctx.closePath();
  ctx.fill();
  // shingled slope
  ctx.fillStyle = '#3d2c1a';
  ctx.beginPath();
  ctx.moveTo(cx, rTop);
  ctx.lineTo(cx + half, base);
  ctx.lineTo(cx - half, base);
  ctx.closePath();
  ctx.fill();
  // scalloped shingle rows
  ctx.strokeStyle = 'rgba(20, 12, 6, 0.5)';
  ctx.lineWidth = 1.4 * u;
  for (let row = 1; row <= 3; row++) {
    const y = rTop + (base - rTop) * (row / 3.4);
    const spread = (half + 8 * u) * ((y - rTop) / (base - rTop));
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) {
      const x1 = cx + (i - 0.5) * (spread / 3);
      const x2 = cx + i * (spread / 3);
      ctx.moveTo(x1, y);
      ctx.quadraticCurveTo((x1 + x2) / 2, y + 7 * u, x2, y);
    }
    ctx.stroke();
  }
  // ridge finial
  ctx.fillStyle = '#6b4d2c';
  ctx.beginPath();
  ctx.roundRect(cx - 4 * u, rTop - 16 * u, 8 * u, 18 * u, 3 * u);
  ctx.fill();
}

function drawBody() {
  const u = unit;
  const top = rTop + 100 * u;
  const bottom = rTop + 340 * u;
  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  ctx.roundRect(cx - 150 * u, top, 300 * u, bottom - top, 6 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 12, 6, 0.55)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  // carved trim lines
  ctx.strokeStyle = 'rgba(24, 14, 8, 0.45)';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.moveTo(cx - 150 * u, top + 86 * u);
  ctx.lineTo(cx + 150 * u, top + 86 * u);
  ctx.moveTo(cx - 150 * u, top + 168 * u);
  ctx.lineTo(cx + 150 * u, top + 168 * u);
  ctx.stroke();
  return { top, bottom };
}

function drawDoor(t, openP) {
  const u = unit;
  const top = rTop + 106 * u;
  const w = 64 * u;
  const h = 58 * u;
  const x0 = cx - w / 2;
  // arched opening
  ctx.fillStyle = '#140d07';
  ctx.beginPath();
  ctx.moveTo(x0, top + h);
  ctx.lineTo(x0, top + 16 * u);
  ctx.arc(cx, top + 16 * u, w / 2, Math.PI, 0);
  ctx.lineTo(x0 + w, top + h);
  ctx.closePath();
  ctx.fill();
  if (openP < 0.98) {
    // hinged panel, foreshortened as it swings
    const dw = w * (1 - 0.85 * openP);
    ctx.fillStyle = '#59422a';
    ctx.beginPath();
    ctx.moveTo(x0, top + h);
    ctx.lineTo(x0, top + 16 * u);
    ctx.arc(cx, top + 16 * u, dw / 2, Math.PI, 0);
    ctx.lineTo(x0 + dw, top + h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(24, 14, 8, 0.6)';
    ctx.lineWidth = 1.6 * u;
    ctx.stroke();
    if (openP < 0.4) {
      // carved heart, visible only while the panel is mostly closed
      ctx.fillStyle = 'rgba(30, 18, 10, 0.7)';
      const hx = x0 + dw / 2;
      const hy = top + 34 * u;
      ctx.beginPath();
      ctx.arc(hx - 4 * u, hy - 2 * u, 5 * u, Math.PI, 0);
      ctx.arc(hx + 4 * u, hy - 2 * u, 5 * u, Math.PI, 0);
      ctx.lineTo(hx, hy + 10 * u);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawFace(t, minuteAngle, hourAngle) {
  const u = unit;
  const fy = rTop + 150 * u;
  const r = 58 * u;
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(cx, fy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a1c10';
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  ctx.strokeStyle = '#a9854a';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(cx, fy, r + 3.5 * u, 0, Math.PI * 2);
  ctx.stroke();
  // ticks
  ctx.strokeStyle = '#2a1c10';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const major = i % 5 === 0;
    const r1 = r - (major ? 12 * u : 6 * u);
    ctx.lineWidth = (major ? 2.2 : 1) * u;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * r1, fy - Math.cos(a) * r1);
    ctx.lineTo(cx + Math.sin(a) * (r - 2 * u), fy - Math.cos(a) * (r - 2 * u));
    ctx.stroke();
  }
  // numerals
  ctx.fillStyle = '#2a1c10';
  ctx.font = '600 ' + Math.round(15 * u) + 'px "Lora Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const nums = [[12, 0], [3, 90], [6, 180], [9, 270]];
  for (const [n, deg] of nums) {
    const a = (deg * Math.PI) / 180;
    ctx.fillText(String(n), cx + Math.sin(a) * r * 0.68, fy - Math.cos(a) * r * 0.68);
  }
  // hands
  ctx.strokeStyle = '#1d130a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.4 * u;
  ctx.beginPath();
  ctx.moveTo(cx, fy);
  ctx.lineTo(cx + Math.sin(hourAngle) * r * 0.5, fy - Math.cos(hourAngle) * r * 0.5);
  ctx.stroke();
  ctx.lineWidth = 2.4 * u;
  ctx.beginPath();
  ctx.moveTo(cx, fy);
  ctx.lineTo(cx + Math.sin(minuteAngle) * r * 0.74, fy - Math.cos(minuteAngle) * r * 0.74);
  ctx.stroke();
  ctx.fillStyle = '#a9854a';
  ctx.beginPath();
  ctx.arc(cx, fy, 4.5 * u, 0, Math.PI * 2);
  ctx.fill();
}

function drawBird(t, out) {
  if (out <= 0.01) return;
  const u = unit;
  const doorY = rTop + 106 * u + 30 * u;
  const bob = Math.sin(t * 3.1) * 2.4 * u;
  const rock = Math.sin(t * 2.2) * 0.07 * out;
  ctx.save();
  ctx.translate(cx + 2 * u * out, doorY + 6 * u * out + bob);
  ctx.rotate(rock);
  ctx.scale(0.6 + 0.4 * out, 0.6 + 0.4 * out);
  ctx.globalAlpha = out;
  // tail fan
  ctx.fillStyle = '#4a3018';
  ctx.beginPath();
  ctx.moveTo(-10 * u, 4 * u);
  ctx.lineTo(-30 * u, -4 * u);
  ctx.lineTo(-28 * u, 6 * u);
  ctx.lineTo(-26 * u, 14 * u);
  ctx.closePath();
  ctx.fill();
  // body
  ctx.fillStyle = '#6b4a2e';
  ctx.beginPath();
  ctx.ellipse(0, 4 * u, 17 * u, 13 * u, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6240'; // breast
  ctx.beginPath();
  ctx.ellipse(3 * u, 8 * u, 10 * u, 7 * u, -0.1, 0, Math.PI * 2);
  ctx.fill();
  // head
  ctx.fillStyle = '#6b4a2e';
  ctx.beginPath();
  ctx.arc(12 * u, -8 * u, 9 * u, 0, Math.PI * 2);
  ctx.fill();
  // crest
  ctx.fillStyle = '#4a3018';
  ctx.beginPath();
  ctx.moveTo(6 * u, -15 * u);
  ctx.lineTo(12 * u, -22 * u);
  ctx.lineTo(16 * u, -14 * u);
  ctx.closePath();
  ctx.fill();
  // eye
  ctx.fillStyle = '#f2e6cf';
  ctx.beginPath();
  ctx.arc(15 * u, -10 * u, 3.2 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d130a';
  ctx.beginPath();
  ctx.arc(16 * u, -10 * u, 1.7 * u, 0, Math.PI * 2);
  ctx.fill();
  // beak, opening on each call
  let call = 0;
  for (const c of CALLS) {
    const local = t - c;
    if (local >= 0 && local < CALL_DUR) call = Math.max(call, Math.sin((Math.PI * local) / CALL_DUR));
  }
  ctx.fillStyle = '#e2b23c';
  ctx.save();
  ctx.translate(20 * u, -7 * u);
  ctx.rotate(-call * 0.38);
  ctx.beginPath();
  ctx.moveTo(-1 * u, -2 * u);
  ctx.lineTo(11 * u, -1 * u);
  ctx.lineTo(-1 * u, 1.5 * u);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(20 * u, -6 * u);
  ctx.rotate(call * 0.3);
  ctx.beginPath();
  ctx.moveTo(-1 * u, 0);
  ctx.lineTo(9 * u, 2.6 * u);
  ctx.lineTo(-1 * u, 3 * u);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // call puffs
  if (call > 0.05) {
    ctx.strokeStyle = 'rgba(240, 228, 200, ' + (0.7 * call).toFixed(3) + ')';
    ctx.lineWidth = 1.6 * u;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.arc(26 * u + i * 7 * u, -6 * u, 5 * u + i * 3 * u, -0.7, 0.7);
      ctx.stroke();
    }
  }
  // wing, flapping around the shoulder
  const flap = Math.sin(t * 13) * 0.55;
  ctx.save();
  ctx.translate(-4 * u, -2 * u);
  ctx.rotate(-0.3 + flap);
  ctx.fillStyle = '#59422a';
  ctx.beginPath();
  ctx.ellipse(-8 * u, 0, 13 * u, 6.5 * u, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 18, 10, 0.5)';
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawPendulum(t) {
  const u = unit;
  const pivotY = rTop + 340 * u;
  const len = 108 * u;
  const a = Math.sin((t * Math.PI * 2) / PENDULUM_PERIOD) * 0.32;
  const dx = cx + Math.sin(a) * len;
  const dy = pivotY + Math.cos(a) * len;
  ctx.strokeStyle = '#8a6a38';
  ctx.lineWidth = 2.6 * u;
  ctx.beginPath();
  ctx.moveTo(cx, pivotY);
  ctx.lineTo(dx, dy);
  ctx.stroke();
  ctx.fillStyle = '#a9854a';
  ctx.beginPath();
  ctx.arc(dx, dy, 30 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4d2c';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.arc(dx, dy, 30 * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8a6a38';
  ctx.beginPath();
  ctx.arc(dx, dy, 10 * u, 0, Math.PI * 2);
  ctx.fill();
  return dy + 30 * u;
}

function drawWeights(t) {
  const u = unit;
  const drop = (t / LOOP) * 14 * u;
  for (const side of [-1, 1]) {
    const x = cx + side * 96 * u;
    const top = rTop + 340 * u;
    const y = top + 46 * u + drop;
    ctx.strokeStyle = '#7c5f34';
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, y);
    ctx.stroke();
    // pinecone: stacked arcs
    ctx.fillStyle = '#6b4d2c';
    ctx.beginPath();
    ctx.ellipse(x, y + 20 * u, 12 * u, 24 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 26, 12, 0.55)';
    ctx.lineWidth = 1.4 * u;
    ctx.beginPath();
    for (let row = 0; row < 5; row++) {
      const ry = y + 4 * u + row * 8 * u;
      ctx.moveTo(x - 10 * u + row * u, ry);
      ctx.quadraticCurveTo(x, ry + 5 * u, x + 10 * u - row * u, ry);
    }
    ctx.stroke();
  }
}

function render(t) {
  const lt = t % LOOP;
  drawWall(lt);

  // door phase
  let openP = 0;
  if (lt >= DOORS_OPEN && lt < DOORS_OPEN + DOORS_DUR) openP = (lt - DOORS_OPEN) / DOORS_DUR;
  else if (lt >= DOORS_OPEN + DOORS_DUR && lt < BIRD_IN + DOORS_DUR + 0.05) openP = 1;
  if (lt >= BIRD_IN + DOORS_DUR && lt < BIRD_IN + DOORS_DUR + DOORS_DUR) openP = 1 - (lt - BIRD_IN - DOORS_DUR) / DOORS_DUR;
  else if (lt >= BIRD_IN + DOORS_DUR * 2) openP = 0;
  openP = Math.max(0, Math.min(1, openP));

  // bird emergence with overshoot
  let out = 0;
  if (lt >= BIRD_OUT && lt < BIRD_OUT + BIRD_DUR) out = easeOutBack((lt - BIRD_OUT) / BIRD_DUR);
  else if (lt >= BIRD_OUT + BIRD_DUR && lt < BIRD_IN) out = 1;
  else if (lt >= BIRD_IN && lt < BIRD_IN + 0.6) out = 1 - Math.pow((lt - BIRD_IN) / 0.6, 2);
  out = Math.max(0, Math.min(1, out));

  // hands: minute hand ticks once per LOOP/60
  const minuteIndex = Math.floor((lt / LOOP) * 60);
  const minuteAngle = (minuteIndex / 60) * Math.PI * 2;
  const hourAngle = (minuteIndex / 720) * Math.PI * 2 + 0.55;

  drawRoof(lt);
  drawBody();
  drawFace(lt, minuteAngle, hourAngle);
  drawDoor(lt, openP);
  drawBird(lt, out);
  drawPendulum(lt);
  drawWeights(lt);

  const status = out > 0.5 ? 'cuckoo calls' : openP > 0.2 ? 'doors opening' : 'ticking';
  if (status !== lastStatus) {
    lastStatus = status;
    statusEl.textContent = ' ' + status;
  }
}

function frame(now) {
  const t = now / 1000;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
document.fonts.load('600 16px "Lora Var"').catch(() => {});
requestAnimationFrame(frame);
