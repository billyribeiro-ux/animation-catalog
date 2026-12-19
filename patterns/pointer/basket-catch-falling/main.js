/**
 * Basket catch, falling.
 *
 * Apples let go from a canopy along the top of the frame and fall with gravity. A wicker
 * basket chases the pointer on a spring and tips into its own motion, so a rush tilts the
 * rim into a funnel; apples over the mouth are caught and roll inside, misses bruise and
 * splat on the orchard floor. The caught/missed counters are read off what is drawn.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_EVERY = 0.36;  // seconds between apples letting go
const X_SEQ = [215, 780, 385, 815, 350, 420, 355, 300, 700, 620, 260, 430]; // drop columns, px at 1280
const FALL_G = 2400;       // px/s^2 of gravity
const FOLLOW = 8;          // how hard the basket chases the pointer
const TILT_GAIN = 0.0011;  // basket radians per px/s of pointer motion
const TILT_SMOOTH = 3.2;   // how long the tilt keeps tipping after the rush
const CATCH_HALF = 112;    // mouth half-width, px at 720 tall
const CATCH_ANIM = 0.45;   // seconds an apple rolls from rim to its slot
const SPLAT_LIFE = 2.6;    // seconds a bruised splat holds
const APPLE_R = 15;        // apple radius, px at 720 tall
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const caughtEl = document.querySelector('[data-caught]');
const missedEl = document.querySelector('[data-missed]');
const stage = document.querySelector('[data-stage]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2, H = 2, S = 1, groundY = 2, canopyH = 2, snapped = false;
let skyGrad, groundGrad, canopy = null;
const tufts = [];

const pointer = { x: 0, y: 0 };
const basket = { x: 0, y: 0 };
let pvx = 0, tilt = 0, caughtCount = 0, missed = 0;
let nextSpawn = 0.35, seqI = 0, lastMoveT = -1, lastMX = 0, lastMY = 0;
let caughtText = '-1', missedText = '-1';
const apples = [], caught = [], splats = [];

function buildCanopy() {
  canopy = document.createElement('canvas');
  canopy.width = Math.round(W * DPR);
  canopy.height = Math.round(canopyH * DPR);
  const c = canopy.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  let seed = 21;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  c.strokeStyle = '#4a3626';
  c.lineCap = 'round';
  for (const [x0, x1, drop] of [[-30, W * 0.44, 0.6], [W + 30, W * 0.58, 0.55], [W * 0.3, W * 0.75, 0.4]]) {
    c.lineWidth = 13;
    c.beginPath();
    c.moveTo(x0, -10);
    c.quadraticCurveTo((x0 + x1) / 2, canopyH * drop * 0.5, x1, canopyH * drop);
    c.stroke();
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo((x0 + x1) / 2, canopyH * drop * 0.4);
    c.quadraticCurveTo((x0 + x1) / 2 + 80, canopyH * drop * 0.7, (x0 + x1) / 2 + 150, canopyH * drop * 0.9);
    c.stroke();
  }
  const greens = ['#556b39', '#67874a', '#7d9c58', '#4a6231', '#8fae66'];
  for (const fx of [0.08, 0.26, 0.46, 0.64, 0.84, 0.97]) {
    const cx = fx * W;
    const cy = canopyH * (0.16 + rnd() * 0.4);
    for (let i = 0; i < 26; i++) {
      c.save();
      c.translate(cx + (rnd() - 0.5) * 220, cy + (rnd() - 0.5) * 90);
      c.rotate(rnd() * Math.PI);
      c.fillStyle = greens[Math.floor(rnd() * greens.length)];
      c.beginPath();
      c.ellipse(0, 0, 8 + rnd() * 9, 4 + rnd() * 4, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    if (fx > 0.2 && fx < 0.9 && rnd() > 0.4) {
      const ax = cx + (rnd() - 0.5) * 120;
      const ay = cy + 34;
      c.fillStyle = '#b8372a';
      c.beginPath();
      c.arc(ax, ay, 7, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#4a3118';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(ax, ay - 6);
      c.lineTo(ax + 3, ay - 13);
      c.stroke();
    }
  }
}

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.max(0.8, Math.min(1.3, H / 720));
  groundY = Math.round(H * 0.88);
  canopyH = Math.round(H * 0.24);
  if (!snapped) {
    pointer.x = W / 2;
    pointer.y = H * 0.5;
    basket.x = pointer.x;
    basket.y = pointer.y;
    snapped = true;
  }
  skyGrad = ctx.createLinearGradient(0, 0, 0, H);
  skyGrad.addColorStop(0, '#f6f0e0');
  skyGrad.addColorStop(1, '#efe6cf');
  groundGrad = ctx.createLinearGradient(0, groundY, 0, H);
  groundGrad.addColorStop(0, '#77875c');
  groundGrad.addColorStop(1, '#5e6d49');
  let seed = 33;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  tufts.length = 0;
  for (let i = 0; i < 22; i++) tufts.push({ x: rnd() * W, y: groundY + 8 + rnd() * (H - groundY - 14), w: 8 + rnd() * 14 });
  buildCanopy();
}
layout();
window.addEventListener('resize', layout);

function onMove(e) {
  if (lastMoveT >= 0) {
    const dtMs = Math.max(4, e.timeStamp - lastMoveT);
    const speed = (Math.hypot(e.clientX - lastMX, e.clientY - lastMY) / dtMs) * 1000;
    pvx += (speed * Math.sign(e.clientX - lastMX || 1) - pvx) * 0.5;
  }
  lastMoveT = e.timeStamp;
  lastMX = e.clientX;
  lastMY = e.clientY;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
}
stage.addEventListener('pointermove', onMove);
stage.addEventListener('pointerdown', onMove);

function drawApple(x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#b8372a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(r * 0.25, r * 0.3, r * 0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(96, 20, 16, 0.28)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.34, r * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 216, 180, 0.5)';
  ctx.fill();
  ctx.strokeStyle = '#4a3118';
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.9);
  ctx.quadraticCurveTo(r * 0.15, -r * 1.4, r * 0.45, -r * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(r * 0.75, -r * 1.3, r * 0.5, r * 0.22, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = '#5d7a3c';
  ctx.fill();
  ctx.restore();
}

let prev = 0;
function frame(ts) {
  const t = ts / 1000;
  const dt = Math.min(0.1, Math.max(0.001, (t - prev) || 0.016));
  prev = t;

  const k = 1 - Math.exp(-dt * FOLLOW);
  basket.x += (pointer.x - basket.x) * k;
  basket.y += (pointer.y - basket.y) * k;
  pvx *= Math.exp(-dt * 4.5);
  const tiltTarget = Math.max(-0.38, Math.min(0.38, pvx * TILT_GAIN));
  tilt += (tiltTarget - tilt) * Math.min(1, dt * TILT_SMOOTH);

  if (t >= nextSpawn) {
    apples.push({
      x: X_SEQ[seqI % X_SEQ.length] * (W / 1280) + (Math.random() * 12 - 6),
      y: canopyH * (0.35 + Math.random() * 0.3),
      vy: 40 + Math.random() * 70,
      wob: Math.random() * 6.28,
    });
    seqI++;
    nextSpawn = t + SPAWN_EVERY;
  }
  const rimPlane = basket.y - 58 * S;
  for (let i = apples.length - 1; i >= 0; i--) {
    const a = apples[i];
    a.vy += FALL_G * dt;
    const prevY = a.y;
    a.y += a.vy * dt;
    if (a.vy > 0 && prevY < rimPlane && a.y >= rimPlane && Math.abs(a.x - basket.x) < CATCH_HALF * S) {
      caught.push({ slot: Math.min(caughtCount, 7), fx: a.x - basket.x, fy: a.y - basket.y, t0: t });
      caughtCount++;
      apples.splice(i, 1);
      continue;
    }
    if (a.y >= groundY - 6) {
      splats.push({ x: a.x, born: t });
      missed++;
      apples.splice(i, 1);
      if (splats.length > 8) splats.shift();
    }
  }
  for (let i = splats.length - 1; i >= 0; i--) if (t - splats[i].born > SPLAT_LIFE) splats.splice(i, 1);

  // ---- draw ----
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(canopy, 0, 0, W, canopyH);

  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = 'rgba(58, 72, 40, 0.5)';
  ctx.fillRect(0, groundY, W, 2);
  ctx.strokeStyle = 'rgba(46, 60, 32, 0.4)';
  ctx.lineWidth = 2;
  for (const f of tufts) {
    ctx.beginPath();
    ctx.moveTo(f.x - f.w / 2, f.y);
    ctx.quadraticCurveTo(f.x - f.w * 0.2, f.y - f.w * 0.7, f.x, f.y);
    ctx.quadraticCurveTo(f.x + f.w * 0.2, f.y - f.w * 0.7, f.x + f.w / 2, f.y);
    ctx.stroke();
  }

  for (const s of splats) {
    const age = t - s.born;
    const a = age < 1.1 ? 0.95 : Math.max(0, 0.95 * (1 - (age - 1.1) / (SPLAT_LIFE - 1.1)));
    ctx.save();
    ctx.translate(s.x, groundY + 4);
    ctx.globalAlpha = a;
    ctx.scale(S, S);
    ctx.fillStyle = '#7c2f33';
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-19, 2, 10, 4, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, 1, 12, 4.5, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(110, 36, 40, 0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const dx = -28 + i * 14;
      ctx.beginPath();
      ctx.moveTo(dx * 0.3, -1);
      ctx.lineTo(dx, -2 + (i % 2) * 4);
      ctx.stroke();
    }
    ctx.fillStyle = '#3c1a1c';
    ctx.beginPath(); ctx.arc(-6, -2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, 1, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  for (const a of apples) drawApple(a.x, a.y, APPLE_R * S, Math.sin(t * 3 + a.wob) * 0.15);

  ctx.beginPath();
  ctx.ellipse(basket.x, groundY + 5, 150 * S, 15 * S, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(45, 36, 18, 0.16)';
  ctx.fill();

  ctx.save();
  ctx.translate(basket.x, basket.y);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.moveTo(-118 * S, -58 * S);
  ctx.quadraticCurveTo(-108 * S, 20 * S, -84 * S, 62 * S);
  ctx.lineTo(84 * S, 62 * S);
  ctx.quadraticCurveTo(108 * S, 20 * S, 118 * S, -58 * S);
  ctx.closePath();
  ctx.fillStyle = '#b78e4e';
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse(0, -68 * S + i * 17 * S, 118 * S, 26 * S, 0, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.lineWidth = 8 * S;
    ctx.strokeStyle = i % 2 ? '#966f39' : '#cfa15c';
    ctx.stroke();
  }
  ctx.strokeStyle = '#7d5a2c';
  ctx.lineWidth = 3 * S;
  for (let i = 0; i < 6; i++) {
    const x = -95 * S + i * 38 * S;
    ctx.beginPath();
    ctx.moveTo(x, -56 * S);
    ctx.quadraticCurveTo(x * 0.9, 0, x * 0.8, 58 * S);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(0, -56 * S, 106 * S, 20 * S, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#43301a';
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -56 * S, 104 * S, 19 * S, 0, 0, Math.PI * 2);
  ctx.clip();
  for (const c of caught) {
    const col = c.slot % 4;
    const row = Math.floor(c.slot / 4);
    const sx = (col - 1.5) * 30 * S;
    const sy = -46 * S + row * 20 * S;
    const p = Math.max(0, Math.min(1, (t - c.t0) / CATCH_ANIM));
    const e = p * p * (3 - 2 * p);
    drawApple(c.fx + (sx - c.fx) * e, c.fy + (sy - c.fy) * e, APPLE_R * S * (1 + Math.sin(p * Math.PI) * 0.12), 0);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(0, -58 * S, 122 * S, 24 * S, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#8a6331';
  ctx.lineWidth = 10 * S;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -59 * S, 117 * S, 21 * S, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.strokeStyle = 'rgba(216, 174, 102, 0.85)';
  ctx.lineWidth = 2.5 * S;
  ctx.stroke();
  ctx.restore();

  if (caughtText !== String(caughtCount)) { caughtText = String(caughtCount); caughtEl.textContent = caughtText; }
  if (missedText !== String(missed)) { missedText = String(missed); missedEl.textContent = missedText; }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
