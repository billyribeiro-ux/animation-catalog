/**
 * Broom sweep. The broom follows the pointer; its bristles stir the crumbs into a real heap
 * that travels ahead of the head and erase the dust film where they pass. Hold the broom
 * still and the draft it raises carries the heap into the waiting dustpan, which tips the
 * whole lot away once the floor is clear.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VW = 1280, VH = 720;
const FLOOR_TOP = 148;                 // wall meets baseboard
const CRUMB_N = 78;
const FLOW_R = 215;                    // reach of the bristle flow
const HEAP_AHEAD = 70;                 // the heap rides this far ahead of the head
const BROOM_LAG = 9;                   // how fast the broom chases the pointer
const DRAFT_IDLE = 0.15;               // seconds of stillness before the draft rises
const DRAFT_RAMP = 0.2, DRAFT_ACC = 8000, DAMP = 4.5, DRAFT_DECAY = 0.8;
const PAN = { x: 640, mouthY: 502, bottom: 606 };
const SWALLOW_W = 96, SWALLOW_H = 30;
const TIP_T = 0.95;                    // seconds the dustpan takes to tip
const PARK = { x: 1050, y: 620 };
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipFloor = document.querySelector('[data-floor]');
const chipPanned = document.querySelector('[data-panned]');
const chipState = document.querySelector('[data-state]');

let scale = 1, ox = 0, oy = 0, dpr = 1;
function resize() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  scale = Math.min(w / VW, h / VH);
  ox = (w - VW * scale) / 2;
  oy = (h - VH * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

const toVirtual = (e) => ({ x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale });
let pointer = null;
window.addEventListener('pointermove', (e) => { pointer = toVirtual(e); });

// ---- static backdrop: wall, baseboard, planks -------------------------------------------------
const bgC = document.createElement('canvas');
bgC.width = VW; bgC.height = VH;
(function buildBG() {
  const b = bgC.getContext('2d');
  const grad = b.createLinearGradient(0, 0, 0, FLOOR_TOP);
  grad.addColorStop(0, '#ece4d2');
  grad.addColorStop(1, '#e2d8c2');
  b.fillStyle = grad;
  b.fillRect(0, 0, VW, FLOOR_TOP);
  b.fillStyle = '#cdbfa2';
  b.fillRect(0, FLOOR_TOP, VW, 26);
  b.fillStyle = 'rgba(58,46,32,0.22)';
  b.fillRect(0, FLOOR_TOP, VW, 3);
  const plankTones = ['#b6885a', '#ac7e4f', '#c09263', '#b28355'];
  for (let y = FLOOR_TOP + 26, row = 0; y < VH; y += 64, row++) {
    b.fillStyle = plankTones[row % 4];
    b.fillRect(0, y, VW, Math.min(64, VH - y));
    b.fillStyle = 'rgba(90,60,30,0.28)';
    b.fillRect(0, y, VW, 2);
    const joints = 5 + (row % 3);
    for (let j = 0; j < joints; j++) {
      const jx = ((j + row * 0.37) % joints) * (VW / joints) + row * 53;
      b.fillRect(jx, y, 2, 64);
    }
    b.strokeStyle = 'rgba(90,60,30,0.10)';
    b.lineWidth = 1.5;
    for (let g = 0; g < 4; g++) {
      const gy = y + 12 + g * 13;
      b.beginPath();
      b.moveTo(0, gy);
      b.bezierCurveTo(VW * 0.3, gy + 4, VW * 0.6, gy - 4, VW, gy + 2);
      b.stroke();
    }
  }
  const vig = b.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VH * 0.95);
  vig.addColorStop(0, 'rgba(60,40,20,0)');
  vig.addColorStop(1, 'rgba(60,40,20,0.20)');
  b.fillStyle = vig;
  b.fillRect(0, 0, VW, VH);
})();

// ---- dust film and swept-hole mask ------------------------------------------------------------
const dustC = document.createElement('canvas');
dustC.width = 640; dustC.height = 360;
(function buildDust() {
  const d = dustC.getContext('2d');
  for (let i = 0; i < 150; i++) {
    const x = Math.random() * 640;
    const y = (FLOOR_TOP + 30) / 2 + Math.random() * ((VH - FLOOR_TOP - 40) / 2);
    const r = 5 + Math.random() * 12;
    const flour = Math.random() < 0.3;
    d.fillStyle = flour ? 'rgba(245,238,222,0.14)' : 'rgba(96,64,32,0.15)';
    d.beginPath();
    d.ellipse(x, y, r, r * (0.5 + Math.random() * 0.5), Math.random() * TAU, 0, TAU);
    d.fill();
  }
  for (let i = 0; i < 240; i++) {
    d.fillStyle = 'rgba(70,45,20,0.20)';
    d.fillRect(Math.random() * 640, (FLOOR_TOP + 30) / 2 + Math.random() * ((VH - FLOOR_TOP - 40) / 2), 1.6, 1.6);
  }
})();
const sweptC = document.createElement('canvas');
sweptC.width = 640; sweptC.height = 360;
const sctx = sweptC.getContext('2d');
const holeC = document.createElement('canvas');
holeC.width = 640; holeC.height = 360;
const hctx = holeC.getContext('2d');

function stampSweep(x, y) {
  const g = sctx.createRadialGradient(x / 2, y / 2, 4, x / 2, y / 2, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.95)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.globalCompositeOperation = 'destination-out';
  sctx.fillStyle = g;
  sctx.beginPath();
  sctx.arc(x / 2, y / 2, 32, 0, TAU);
  sctx.fill();
  sctx.globalCompositeOperation = 'source-over';
}

// ---- crumbs -----------------------------------------------------------------------------------
const crumbs = [];
const PAN_ZONE = { x0: 520, x1: 760, y0: 460, y1: 640 };
let guard = 0;
while (crumbs.length < CRUMB_N && guard++ < 2000) {
  const x = 150 + Math.random() * 780;
  const y = 195 + Math.random() * 460;
  if (x > PAN_ZONE.x0 && x < PAN_ZONE.x1 && y > PAN_ZONE.y0 && y < PAN_ZONE.y1) continue;
  if (Math.hypot(x - PARK.x, y - PARK.y) < 90) continue;
  const dark = Math.random() < 0.72;
  const r = 3 + Math.random() * 4.5;
  const pts = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    pts.push([Math.cos(a) * r * (0.7 + Math.random() * 0.6), Math.sin(a) * r * (0.7 + Math.random() * 0.6)]);
  }
  crumbs.push({ x, y, vx: 0, vy: 0, dark, pts });
}

// ---- actors -----------------------------------------------------------------------------------
const broom = { x: PARK.x, y: PARK.y };
let active = false;
let vx = 0, vy = 0, speed = 0;
let idleT = 10;
let lastDraft = 0;
let parkAngle = -0.85;
const motes = [];
const panList = [];
let panCount = 0;
let tipping = false, tipped = false, tipStart = 0;
let panned = 0;

function update(dt, nowMs) {
  const px = broom.x, py = broom.y;
  if (pointer) active = true;
  if (active && pointer) {
    const k = Math.min(1, BROOM_LAG * dt);
    broom.x += (pointer.x - broom.x) * k;
    broom.y += (pointer.y - broom.y) * k;
  }
  vx = (broom.x - px) / dt;
  vy = (broom.y - py) / dt;
  speed = Math.hypot(vx, vy);
  idleT = speed < 25 ? idleT + dt : 0;
  const idleRamp = active ? clamp((idleT - DRAFT_IDLE) / DRAFT_RAMP, 0, 1) : 0;
  const draftK = Math.max(idleRamp, lastDraft - DRAFT_DECAY * dt);
  lastDraft = draftK;

  if (active && speed > 60) {
    stampSweep(broom.x, broom.y);
    if (speed > 220 && Math.hypot(broom.x - px, broom.y - py) > 40) stampSweep((broom.x + px) / 2, (broom.y + py) / 2);
  }
  if (active && speed > 260 && motes.length < 60) {
    for (let i = 0; i < 2; i++) {
      motes.push({
        x: broom.x + (Math.random() - 0.5) * 60,
        y: broom.y + (Math.random() - 0.5) * 24,
        vx: vx * 0.25 + (Math.random() - 0.5) * 60,
        vy: vy * 0.25 - 50 - Math.random() * 50,
        life: 1.1, max: 1.1,
      });
    }
  }

  const heap = speed > 40 ? { x: broom.x + (vx / speed) * HEAP_AHEAD, y: broom.y + (vy / speed) * HEAP_AHEAD } : null;

  for (const c of crumbs) {
    const damp = 1 - Math.min(1, DAMP * dt);
    c.vx *= damp; c.vy *= damp;
    if (heap) {
      const d = Math.hypot(c.x - broom.x, c.y - broom.y);
      if (d < FLOW_R) {
        const pull = 1 - d / FLOW_R;
        c.vx += (heap.x - c.x) * 11 * pull * dt;
        c.vy += (heap.y - c.y) * 11 * pull * dt;
      }
    }
    if (draftK > 0) {
      const dx = PAN.x - c.x, dy = PAN.mouthY - c.y;
      const dl = Math.hypot(dx, dy) || 1;
      c.vx += (dx / dl) * DRAFT_ACC * draftK * dt;
      c.vy += (dy / dl) * DRAFT_ACC * draftK * dt;
    }
    const sp = Math.hypot(c.vx, c.vy);
    if (sp > 1500) { c.vx *= 1500 / sp; c.vy *= 1500 / sp; }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.x = clamp(c.x, 70, 1210);
    c.y = clamp(c.y, 186, 700);
  }

  // loose separation so gathered crumbs read as a heap, not a point
  for (let i = 0; i < crumbs.length; i++) {
    for (let j = i + 1; j < crumbs.length; j++) {
      const a = crumbs[i], b = crumbs[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 9) {
        const push = (9 - d) / 2;
        a.x -= (dx / d) * push; a.y -= (dy / d) * push;
        b.x += (dx / d) * push; b.y += (dy / d) * push;
      }
    }
  }

  // crumbs at the mouth slide inside
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const c = crumbs[i];
    if (Math.abs(c.x - PAN.x) < SWALLOW_W && Math.abs(c.y - PAN.mouthY) < SWALLOW_H) {
      panList.push({
        x: c.x, y: c.y,
        tx: PAN.x + (Math.random() - 0.5) * 70,
        ty: PAN.mouthY + 34 + Math.random() * 46,
        t0: nowMs,
      });
      crumbs.splice(i, 1);
    }
  }
  for (let i = panList.length - 1; i >= 0; i--) {
    if (nowMs - panList[i].t0 > 300) { panCount++; panList.splice(i, 1); }
  }

  if (!tipping && !tipped && crumbs.length === 0 && panList.length === 0 && panCount >= 6) {
    tipping = true;
    tipStart = nowMs;
    panned += panCount;
  }
  if (tipping && nowMs - tipStart > TIP_T * 1000) {
    tipping = false;
    tipped = true;
    panCount = 0;
  }

  for (let i = motes.length - 1; i >= 0; i--) {
    const m = motes[i];
    m.life -= dt;
    if (m.life <= 0) { motes.splice(i, 1); continue; }
    m.vy -= 24 * dt;
    m.vx *= 1 - Math.min(1, 2 * dt);
    m.x += m.vx * dt;
    m.y += m.vy * dt;
  }

  return draftK;
}

// ---- drawing ----------------------------------------------------------------------------------
function drawPan(moundScale) {
  ctx.save();
  ctx.translate(PAN.x, PAN.mouthY);
  ctx.beginPath();
  ctx.moveTo(-100, 0);
  ctx.lineTo(100, 0);
  ctx.lineTo(76, PAN.bottom - PAN.mouthY);
  ctx.lineTo(-76, PAN.bottom - PAN.mouthY);
  ctx.closePath();
  ctx.fillStyle = '#7d868f';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#565e66';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-88, 5);
  ctx.lineTo(88, 5);
  ctx.lineTo(66, 42);
  ctx.lineTo(-66, 42);
  ctx.closePath();
  ctx.fillStyle = '#3e434a';
  ctx.fill();
  ctx.strokeStyle = '#c6ced6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-100, 0);
  ctx.lineTo(100, 0);
  ctx.stroke();
  ctx.fillStyle = '#565e66';
  ctx.fillRect(-70, PAN.bottom - PAN.mouthY - 6, 16, 6);
  ctx.fillRect(54, PAN.bottom - PAN.mouthY - 6, 16, 6);
  ctx.beginPath();
  ctx.moveTo(100, 44);
  ctx.quadraticCurveTo(150, 30, 166, -26);
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#565e66';
  ctx.stroke();
  if (panCount > 0 && moundScale > 0.02) {
    const n = Math.min(26, panCount);
    for (let i = 0; i < n; i++) {
      const a = (i / 26) * TAU;
      const rx = 50 * moundScale, ry = 14 * moundScale;
      ctx.fillStyle = i % 3 ? '#4a2f18' : '#5f3d1e';
      ctx.fillRect(Math.cos(a) * rx - 3, PAN.bottom - PAN.mouthY - 22 + Math.sin(a) * ry, 6, 5);
    }
  }
  ctx.restore();
}

function drawBroom() {
  const tilt = clamp(vx * 0.0005, -0.15, 0.15);
  const angle = active ? 0.72 + tilt : parkAngle;
  ctx.save();
  ctx.translate(broom.x, broom.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse(0, 6, 70, 13, 0, 0, TAU);
  ctx.fillStyle = 'rgba(40,24,10,0.25)';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-7, -318, 14, 252, 7);
  ctx.fillStyle = '#8a5a34';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -300);
  ctx.lineTo(0, -90);
  ctx.stroke();
  ctx.fillStyle = '#c9973f';
  ctx.fillRect(-11, -70, 22, 18);
  ctx.beginPath();
  ctx.moveTo(-16, -52);
  ctx.lineTo(16, -52);
  ctx.lineTo(75, -4);
  ctx.lineTo(-75, -4);
  ctx.closePath();
  ctx.fillStyle = '#d2a86a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,100,50,0.55)';
  ctx.lineWidth = 2;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 13, -48);
    ctx.lineTo(i * 13.6, -8);
    ctx.stroke();
  }
  ctx.fillStyle = '#c49a5e';
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 13.6 - 5, -4);
    ctx.lineTo(i * 13.6, 4 + (i % 2) * 3);
    ctx.lineTo(i * 13.6 + 5, -4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCrumbShape(c) {
  if (c.dark) {
    ctx.fillStyle = '#4a2f18';
    ctx.beginPath();
    ctx.moveTo(c.x + c.pts[0][0], c.y + c.pts[0][1]);
    for (let i = 1; i < c.pts.length; i++) ctx.lineTo(c.x + c.pts[i][0], c.y + c.pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(210,170,120,0.5)';
    ctx.fillRect(c.x - 1, c.y - c.pts[0][1] * 0.5, 2, 2);
  } else {
    ctx.fillStyle = '#f4ead6';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 3.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(138,98,56,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function draw(nowMs, draftK) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#e8e0cd';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  ctx.drawImage(bgC, 0, 0, VW, VH);

  hctx.clearRect(0, 0, 640, 360);
  hctx.drawImage(dustC, 0, 0);
  hctx.globalCompositeOperation = 'destination-out';
  hctx.drawImage(sweptC, 0, 0);
  hctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(holeC, 0, 0, VW, VH);

  // draft lines while the stillness pulls the heap home
  if (draftK > 0.02) {
    ctx.strokeStyle = `rgba(90,60,30,${0.28 * draftK})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 9]);
    ctx.lineDashOffset = -nowMs / 14;
    for (let i = 0; i < 3; i++) {
      const sx = 700 + i * 130, sy = 260 + i * 120;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + PAN.x) / 2, sy + 60, PAN.x + 20, PAN.mouthY - 12);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  const tipP = tipping ? clamp((nowMs - tipStart) / (TIP_T * 1000), 0, 1) : 0;
  const tipAng = tipping ? Math.sin(Math.PI * tipP) * 1.25 : 0;

  ctx.save();
  if (tipping) {
    ctx.translate(PAN.x + 92, PAN.bottom);
    ctx.rotate(tipAng);
    ctx.translate(-(PAN.x + 92), -PAN.bottom);
  }
  drawPan(tipping ? 1 - tipP : 1);
  ctx.restore();

  // crumbs pouring out while the pan tips
  if (tipping && tipAng > 0.35) {
    for (let i = 0; i < 12; i++) {
      const q = (i + 1) / 12;
      const px = PAN.x + 80 + q * 170 + Math.sin(q * 9 + nowMs / 180) * 9;
      const py = PAN.mouthY + 20 + q * q * 170;
      if (py > 706) continue;
      ctx.globalAlpha = (1 - q) * 0.9 * Math.min(1, tipAng);
      ctx.fillStyle = i % 3 ? '#4a2f18' : '#6b4a24';
      ctx.beginPath();
      ctx.arc(px, py, 3 + (i % 3), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  for (const c of crumbs) drawCrumbShape(c);
  ctx.fillStyle = '#4a2f18';
  for (const c of panList) {
    const q = clamp((nowMs - c.t0) / 300, 0, 1);
    ctx.globalAlpha = 0.9;
    ctx.fillRect(c.x + (c.tx - c.x) * q - 3, c.y + (c.ty - c.y) * q - 3, 6, 5);
  }
  ctx.globalAlpha = 1;

  for (const m of motes) {
    ctx.globalAlpha = (m.life / m.max) * 0.55;
    ctx.fillStyle = '#6b4d2c';
    ctx.beginPath();
    ctx.arc(m.x, m.y, 2.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(240,230,210,0.6)';
    ctx.fillRect(m.x - 1, m.y - 1, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;

  drawBroom();
}

// ---- loop -------------------------------------------------------------------------------------
let last = performance.now();
let lastFloor = '', lastPanned = '', lastState = '';
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const draftK = update(dt, now);
  draw(now, draftK);

  const fl = String(crumbs.length);
  const pa = String(panned);
  const st = !active ? 'WAITING' : tipping ? 'TIPPING' : tipped ? 'CLEAN'
    : draftK > 0.02 ? 'DRAFT' : speed > 40 ? 'SWEEPING' : 'GATHERING';
  if (fl !== lastFloor) { chipFloor.textContent = fl; lastFloor = fl; }
  if (pa !== lastPanned) { chipPanned.textContent = pa; lastPanned = pa; }
  if (st !== lastState) { chipState.textContent = st; lastState = st; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
