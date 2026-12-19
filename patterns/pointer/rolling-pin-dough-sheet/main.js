/**
 * Rolling pin over fondant. The pin rides the pointer across a sheet of fondant laid on a
 * pastry bench: a patient pass tempers the sheet to an even translucence and lays a sheen;
 * a rushed pass tears cracked edges and opens thin spots where the bench shows through.
 * When enough of the sheet reads thin, the cutters stamp shapes that lift away.
 *
 * Rolling is painted into an alpha map of the sheet with distance-based stamps (so the
 * result is identical at any frame rate), and the sheet is composited over the bench so
 * thin spots read as true translucence.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PIN_LENGTH = 320;      // barrel length at a 1280x720 reference
const PIN_WIDTH = 52;        // barrel diameter
const HANDLE_LEN = 46;       // handle stub past each end
const FOLLOW_STIFFNESS = 9;  // how tightly the pin chases the pointer (1/s)
const ROLL_STEP = 5;         // px between stamps along a pass
const SLOW_REMOVAL = 0.014;  // fondant thinned per stamp on a patient pass
const FAST_REMOVAL = 0.032;  // fondant thinned per stamp on a rushed pass
const CRACK_SPEED = 1000;    // px/s over which a pass counts as rushed
const SHEEN_ALPHA = 0.03;    // sheen strength laid by a patient pass
const CUT_COVERAGE = 0.2;    // thinned share of the sheet the cutters require
const CUT_TRAVEL = 800;      // rolling distance the cutters require
const SAMPLE_EVERY = 0.4;    // seconds between thinness samples
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const band = document.querySelector('.band');
const thinEl = document.querySelector('[data-thin]');
const stateEl = document.querySelector('[data-state]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let W = 1, H = 1, U = 1;
let bgC, doughC, sheenC, crackC, doughX, sheenX, crackX;
let brushErase, brushSheen, brushShadow;
const SW = 160, SH = 100;
let sampleC = null, maskData = null, sampleData = null;
const dough = { x0: 0, y0: 0, x1: 0, y1: 0, rot: -0.055, cx: 0, cy: 0, w: 0, h: 0 };
const park = { x: 0, y: 0 };
const pointer = { x: 0, y: 0, has: false };
const pin = { x: 0, y: 0, ang: -0.6 };
let travel = 0, coverage = 0, stamped = false;
let shapes = [], flashes = [], puffs = [];
let sampleTimer = 0, rollSincePuff = 0;
let hotUntil = -1, nowS = 0, last = null;
let speedSm = 0;
let lastThinTxt = '', lastStateTxt = '';

function toLocal(x, y) {
  const dx = x - dough.cx, dy = y - dough.cy;
  const c = Math.cos(dough.rot), s = Math.sin(dough.rot);
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}
function overDough(x, y) {
  const p = toLocal(x, y);
  return Math.abs(p.x) < dough.w / 2 + 14 && Math.abs(p.y) < dough.h / 2 + 14;
}
function nearDoughEdge(x, y) {
  const p = toLocal(x, y);
  return Math.min(dough.w / 2 - Math.abs(p.x), dough.h / 2 - Math.abs(p.y)) < 46 * U;
}

// A capsule with soft top/bottom edges, used both to erase fondant and to lay sheen.
function capsule(w, h, soft) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(soft / c.height, 'rgba(255,255,255,1)');
  g.addColorStop(1 - soft / c.height, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.beginPath();
  x.roundRect(0, 0, c.width, c.height, Math.min(c.height / 2, 16));
  x.fill();
  const g2 = x.createLinearGradient(0, 0, c.width, 0);
  g2.addColorStop(0, 'rgba(0,0,0,1)');
  g2.addColorStop(9 / c.width, 'rgba(0,0,0,0)');
  g2.addColorStop(1 - 9 / c.width, 'rgba(0,0,0,0)');
  g2.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out';
  x.fillStyle = g2;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

function ellipseSprite(w, h, color) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  const x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2);
  x.scale(c.width / 2, c.height / 2);
  const g = x.createRadialGradient(0, 0, 0.1, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(30,15,4,0)');
  x.fillStyle = g;
  x.beginPath();
  x.arc(0, 0, 1, 0, Math.PI * 2);
  x.fill();
  return c;
}

function paintWood(x) {
  x.fillStyle = '#96683a';
  x.fillRect(0, 0, W, H);
  const pw = 148 * U;
  for (let px = 0, i = 0; px < W; px += pw, i++) {
    const t = ((i * 97) % 7) / 7;
    if (t < 0.4) x.fillStyle = `rgba(255,224,180,${0.05 + t * 0.1})`;
    else x.fillStyle = `rgba(56,30,10,${0.05 + (t - 0.4) * 0.12})`;
    x.fillRect(px, 0, pw, H);
    x.fillStyle = 'rgba(56,30,10,0.28)';
    x.fillRect(px, 0, 2, H);
    x.fillStyle = 'rgba(255,230,190,0.10)';
    x.fillRect(px + 2, 0, 1, H);
  }
  x.strokeStyle = 'rgba(255,232,196,0.07)';
  x.lineWidth = 1.4;
  for (let i = 0; i < 44; i++) {
    const gy = rand(0, H), gx = rand(0, W);
    x.beginPath();
    x.moveTo(gx, gy);
    x.bezierCurveTo(gx + rand(60, 200), gy + rand(-8, 8), gx + rand(220, 420), gy + rand(-10, 10), gx + rand(440, 700), gy + rand(-6, 6));
    x.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const fx = rand(0, W), fy = rand(0, H);
    if (fx > dough.x0 - 24 && fx < dough.x1 + 24 && fy > dough.y0 - 24 && fy < dough.y1 + 24 && Math.random() < 0.78) continue;
    x.fillStyle = `rgba(250,244,228,${rand(0.18, 0.5)})`;
    x.beginPath();
    x.arc(fx, fy, rand(1, 2.6) * U, 0, Math.PI * 2);
    x.fill();
  }
  const vg = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  vg.addColorStop(0, 'rgba(40,20,4,0)');
  vg.addColorStop(1, 'rgba(40,20,4,0.22)');
  x.fillStyle = vg;
  x.fillRect(0, 0, W, H);
}

function paintDoughBase() {
  const x = doughX;
  x.clearRect(0, 0, W, H);
  x.save();
  x.translate(dough.cx, dough.cy);
  x.rotate(dough.rot);
  const w = dough.w, h = dough.h, r = 54 * U;
  for (let i = 3; i >= 1; i--) {
    x.beginPath();
    x.roundRect(-w / 2 - i * 4, -h / 2 - i * 4 + 7, w + i * 8, h + i * 8, r + i * 4);
    x.fillStyle = 'rgba(48,24,6,0.07)';
    x.fill();
  }
  x.beginPath();
  x.roundRect(-w / 2, -h / 2, w, h, r);
  x.fillStyle = 'rgba(247,239,221,0.96)';
  x.fill();
  x.beginPath();
  x.roundRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20, Math.max(4, r - 12));
  x.strokeStyle = 'rgba(196,170,124,0.3)';
  x.lineWidth = 3;
  x.stroke();
  for (let i = 0; i < 240; i++) {
    x.fillStyle = `rgba(150,120,70,${rand(0.02, 0.06)})`;
    x.beginPath();
    x.arc(rand(-w / 2 + 14, w / 2 - 14), rand(-h / 2 + 14, h / 2 - 14), rand(0.8, 2) * U, 0, Math.PI * 2);
    x.fill();
  }
  x.restore();
}

function buildMask() {
  const m = document.createElement('canvas');
  m.width = SW;
  m.height = SH;
  const x = m.getContext('2d');
  x.save();
  x.scale(SW / W, SH / H);
  x.translate(dough.cx, dough.cy);
  x.rotate(dough.rot);
  x.beginPath();
  x.roundRect(-dough.w / 2, -dough.h / 2, dough.w, dough.h, 54 * U);
  x.fillStyle = '#fff';
  x.fill();
  x.restore();
  maskData = x.getImageData(0, 0, SW, SH).data;
}

function stamp(x, y, moveAng, removal, slow) {
  const axis = moveAng + Math.PI / 2;
  const bw = PIN_LENGTH * U, bh = PIN_WIDTH * U;
  doughX.save();
  doughX.globalAlpha = removal;
  doughX.globalCompositeOperation = 'destination-out';
  doughX.translate(x, y);
  doughX.rotate(axis);
  doughX.drawImage(brushErase, -bw / 2, -bh / 2, bw, bh);
  doughX.restore();
  if (slow) {
    sheenX.save();
    sheenX.globalAlpha = SHEEN_ALPHA;
    sheenX.translate(x, y);
    sheenX.rotate(axis);
    sheenX.drawImage(brushSheen, -bw * 0.47, -13 * U, bw * 0.94, 26 * U);
    sheenX.restore();
  } else if (Math.random() < 0.7) {
    crackTick(x, y, axis, moveAng);
  }
}

function crackTick(x, y, axis, moveAng) {
  const off = (PIN_LENGTH / 2 - 14) * U * (Math.random() < 0.5 ? 1 : -1);
  const px = x + Math.cos(axis) * off;
  const py = y + Math.sin(axis) * off;
  let len = rand(7, 16) * U;
  if (nearDoughEdge(x, y)) len = rand(18, 32) * U;
  const ang = moveAng + (Math.random() < 0.5 ? 1 : -1) * rand(1.1, 1.9);
  crackX.strokeStyle = 'rgba(84,48,18,0.55)';
  crackX.lineWidth = 1.7;
  crackX.beginPath();
  crackX.moveTo(px, py);
  crackX.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
  crackX.stroke();
}

function thinSpot(x, y, a) {
  doughX.save();
  doughX.globalAlpha = a;
  doughX.globalCompositeOperation = 'destination-out';
  doughX.translate(x, y);
  doughX.rotate(-0.6);
  doughX.drawImage(brushErase, -(PIN_LENGTH * U) / 2, -(PIN_WIDTH * U) / 2, PIN_LENGTH * U, PIN_WIDTH * U);
  doughX.restore();
}

function preroll() {
  const a = { x: dough.x0 + dough.w * 0.1, y: dough.y1 - dough.h * 0.13 };
  const b = { x: dough.x0 + dough.w * 0.35, y: dough.y1 - dough.h * 0.37 };
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.ceil(d / ROLL_STEP);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    stamp(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, ang, SLOW_REMOVAL * 2.1, true);
  }
  thinSpot(dough.x0 + dough.w * 0.2, dough.y1 - dough.h * 0.24, 0.5);
  thinSpot(dough.x0 + dough.w * 0.31, dough.y1 - dough.h * 0.47, 0.42);
}

function shapePath(x, kind, cx0, cy0, r) {
  x.beginPath();
  if (kind === 'circle') {
    x.arc(cx0, cy0, r, 0, Math.PI * 2);
  } else if (kind === 'star') {
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx0 + Math.cos(a) * rr;
      const py = cy0 + Math.sin(a) * rr;
      if (i) x.lineTo(px, py);
      else x.moveTo(px, py);
    }
    x.closePath();
  } else {
    x.moveTo(cx0, cy0 + r * 0.72);
    x.bezierCurveTo(cx0 - r * 1.05, cy0 + r * 0.05, cx0 - r * 0.6, cy0 - r * 0.85, cx0, cy0 - r * 0.28);
    x.bezierCurveTo(cx0 + r * 0.6, cy0 - r * 0.85, cx0 + r * 1.05, cy0 + r * 0.05, cx0, cy0 + r * 0.72);
    x.closePath();
  }
}

function sample() {
  const x = sampleC.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, SW, SH);
  x.drawImage(doughC, 0, 0, SW, SH);
  sampleData = x.getImageData(0, 0, SW, SH).data;
  let thin = 0, total = 0;
  for (let i = 0; i < SW * SH; i++) {
    if (maskData[i * 4 + 3] > 40) {
      total++;
      if (sampleData[i * 4 + 3] < 215) thin++;
    }
  }
  coverage = total ? thin / total : 0;
  const pct = String(Math.round(coverage * 100));
  if (pct !== lastThinTxt) {
    lastThinTxt = pct;
    thinEl.textContent = pct;
  }
}

function tryStampCutters() {
  if (stamped) return;
  if (travel < CUT_TRAVEL || coverage < CUT_COVERAGE) return;
  const want = [
    { kind: 'circle', r: 46 },
    { kind: 'star', r: 54 },
    { kind: 'heart', r: 48 },
  ];
  const picked = [];
  for (let attempt = 0; attempt < 1400 && picked.length < 3; attempt++) {
    const lx = rand(-dough.w / 2 + 100 * U, dough.w / 2 - 100 * U);
    const ly = rand(-dough.h / 2 + 90 * U, dough.h / 2 - 90 * U);
    const c = Math.cos(dough.rot), s = Math.sin(dough.rot);
    const sx = dough.cx + lx * c - ly * s;
    const sy = dough.cy + lx * s + ly * c;
    const si = Math.floor((sx / W) * SW) + Math.floor((sy / H) * SH) * SW;
    if (!sampleData || sampleData[si * 4 + 3] < 190) continue;
    if (Math.hypot(sx - pin.x, sy - pin.y) < 190 * U) continue;
    if (picked.some((p) => Math.hypot(sx - p.x, sy - p.y) < 220 * U)) continue;
    const w = want[picked.length];
    picked.push({ kind: w.kind, r: w.r * U, x: sx, y: sy });
  }
  if (picked.length < 3) return;
  stamped = true;
  shapes = picked;
  picked.forEach((p) => {
    doughX.save();
    doughX.globalCompositeOperation = 'destination-out';
    doughX.globalAlpha = 1;
    shapePath(doughX, p.kind, p.x, p.y, p.r);
    doughX.fill();
    doughX.restore();
    crackX.save();
    crackX.strokeStyle = 'rgba(84,48,18,0.7)';
    crackX.lineWidth = 2.2;
    shapePath(crackX, p.kind, p.x, p.y, p.r);
    crackX.stroke();
    crackX.strokeStyle = 'rgba(84,48,18,0.35)';
    crackX.lineWidth = 1.4;
    shapePath(crackX, p.kind, p.x, p.y, p.r * 0.82);
    crackX.stroke();
    crackX.restore();
    flashes.push({ kind: p.kind, x: p.x, y: p.y, r: p.r, age: 0 });
  });
}

function drawPin() {
  const L = PIN_LENGTH * U, PWD = PIN_WIDTH * U, HL = HANDLE_LEN * U;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.translate(pin.x + 6, pin.y + 9);
  ctx.drawImage(brushShadow, -L * 0.52, -20 * U, L * 1.04, 40 * U);
  ctx.restore();
  ctx.save();
  ctx.translate(pin.x, pin.y);
  ctx.rotate(pin.ang);
  ctx.fillStyle = '#7d5228';
  ctx.beginPath();
  ctx.roundRect(-L / 2 - HL, -8 * U, HL, 16 * U, 8 * U);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(L / 2, -8 * U, HL, 16 * U, 8 * U);
  ctx.fill();
  ctx.fillStyle = '#5e3c1c';
  ctx.beginPath();
  ctx.arc(-L / 2 - HL + 6 * U, 0, 6.5 * U, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(L / 2 + HL - 6 * U, 0, 6.5 * U, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -PWD / 2, 0, PWD / 2);
  g.addColorStop(0, '#e6b97f');
  g.addColorStop(0.45, '#cf9a58');
  g.addColorStop(1, '#a5713a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-L / 2, -PWD / 2, L, PWD, PWD / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(96,58,20,0.2)';
  ctx.lineWidth = 1.3;
  [-0.22, 0.08, 0.3].forEach((f) => {
    ctx.beginPath();
    ctx.moveTo(-L / 2 + 10 * U, PWD * f);
    ctx.lineTo(L / 2 - 10 * U, PWD * f + 2 * U);
    ctx.stroke();
  });
  ctx.strokeStyle = 'rgba(255,244,220,0.4)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-L / 2 + 12 * U, -PWD * 0.26);
  ctx.lineTo(L / 2 - 12 * U, -PWD * 0.26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(96,58,20,0.4)';
  ctx.lineWidth = 2;
  [-1, 1].forEach((sg) => {
    ctx.beginPath();
    ctx.moveTo(sg * (L / 2 - 9 * U), -PWD / 2 + 1);
    ctx.lineTo(sg * (L / 2 - 9 * U), PWD / 2 - 1);
    ctx.stroke();
  });
  ctx.fillStyle = '#6b4423';
  ctx.beginPath();
  ctx.arc(-L / 2 + 15 * U, 0, 4 * U, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(L / 2 - 15 * U, 0, 4 * U, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bgC, 0, 0, W, H);
  ctx.drawImage(doughC, 0, 0, W, H);
  ctx.drawImage(sheenC, 0, 0, W, H);
  ctx.drawImage(crackC, 0, 0, W, H);
  flashes.forEach((f) => {
    const g = 1 - f.age / 0.7;
    ctx.strokeStyle = `rgba(178,58,42,${0.6 * g})`;
    ctx.lineWidth = 2.5;
    shapePath(ctx, f.kind, f.x, f.y, f.r * (1 + f.age * 0.7));
    ctx.stroke();
  });
  puffs.forEach((p) => {
    const a = 0.4 * (1 - p.age / p.life);
    ctx.fillStyle = `rgba(250,244,228,${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1 + p.age * 1.6), 0, Math.PI * 2);
    ctx.fill();
  });
  drawPin();
}

function frame(ts) {
  requestAnimationFrame(frame);
  const t = ts / 1000;
  const dt = last === null ? 0.016 : Math.min(0.1, Math.max(0.001, t - last));
  last = t;
  nowS = t;
  const tx = pointer.has ? pointer.x : park.x;
  const ty = pointer.has ? pointer.y : park.y;
  const k = 1 - Math.exp(-dt * FOLLOW_STIFFNESS);
  const nx = pin.x + (tx - pin.x) * k;
  const ny = pin.y + (ty - pin.y) * k;
  const moveAng = Math.atan2(ny - pin.y, nx - pin.x);
  const speed = Math.hypot(nx - pin.x, ny - pin.y) / dt;
  speedSm += (speed - speedSm) * Math.min(1, dt * 6);
  const rushed = speedSm > CRACK_SPEED;
  if (rushed) hotUntil = nowS + 0.9;
  if (speed > 60) {
    const want = moveAng + Math.PI / 2;
    let d = ((want - pin.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    pin.ang += d * Math.min(1, dt * 7);
  }
  const dist = Math.hypot(nx - pin.x, ny - pin.y);
  if (pointer.has && dist > 0.8) {
    const steps = Math.max(1, Math.ceil(dist / (ROLL_STEP * U)));
    let rolled = 0;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const sx = pin.x + (nx - pin.x) * f;
      const sy = pin.y + (ny - pin.y) * f;
      if (!overDough(sx, sy)) continue;
      stamp(sx, sy, moveAng, rushed ? FAST_REMOVAL * rand(0.7, 1.35) : SLOW_REMOVAL, !rushed);
      rolled += dist / steps;
    }
    travel += rolled;
    rollSincePuff += rolled;
    if (rollSincePuff > 60) {
      rollSincePuff = 0;
      puffs.push({
        x: nx - Math.cos(moveAng) * PIN_LENGTH * U * 0.4 + rand(-16, 16),
        y: ny - Math.sin(moveAng) * PIN_LENGTH * U * 0.4 + rand(-16, 16),
        vx: rand(-6, 6),
        vy: rand(-34, -16),
        r: rand(1.6, 3.2) * U,
        life: rand(0.7, 1),
        age: 0,
      });
    }
  }
  pin.x = nx;
  pin.y = ny;
  sampleTimer += dt;
  if (sampleTimer > SAMPLE_EVERY) {
    sampleTimer = 0;
    sample();
    tryStampCutters();
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.age > p.life) puffs.splice(i, 1);
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    flashes[i].age += dt;
    if (flashes[i].age > 0.7) flashes.splice(i, 1);
  }
  draw();
  const torn = nowS < hotUntil;
  const txt = torn ? 'torn — slow down' : stamped ? 'cut & lifted' : 'even roll';
  if (txt !== lastStateTxt) {
    lastStateTxt = txt;
    stateEl.textContent = txt;
    stateEl.classList.toggle('warn', torn);
  }
}

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(320, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = clamp(Math.min(W / 1280, H / 720), 0.55, 1.5);
  const bandBottom = band.getBoundingClientRect().bottom;
  dough.x0 = Math.max(40, W * 0.045);
  dough.x1 = W - Math.max(22, W * 0.02);
  dough.y1 = H - Math.max(24, H * 0.045);
  dough.y0 = Math.min(bandBottom + 36, dough.y1 - 240);
  dough.cx = (dough.x0 + dough.x1) / 2;
  dough.cy = (dough.y0 + dough.y1) / 2;
  dough.w = dough.x1 - dough.x0;
  dough.h = dough.y1 - dough.y0;
  park.x = dough.x0 + dough.w * 0.72;
  park.y = dough.y0 + dough.h * 0.76;
  pin.x = park.x;
  pin.y = park.y;
  pointer.x = park.x;
  pointer.y = park.y;
  pointer.has = false;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    const x = c.getContext('2d');
    x.setTransform(DPR, 0, 0, DPR, 0, 0);
    return c;
  };
  bgC = mk();
  doughC = mk();
  sheenC = mk();
  crackC = mk();
  doughX = doughC.getContext('2d');
  sheenX = sheenC.getContext('2d');
  crackX = crackC.getContext('2d');
  paintWood(bgC.getContext('2d'));
  paintDoughBase();
  brushErase = capsule(PIN_LENGTH * U, PIN_WIDTH * U, 6 * U);
  brushSheen = capsule(PIN_LENGTH * U * 0.94, 26 * U, 9 * U);
  brushShadow = ellipseSprite(PIN_LENGTH * U * 1.04, 40 * U, 'rgba(30,15,4,0.5)');
  if (!sampleC) {
    sampleC = document.createElement('canvas');
    sampleC.width = SW;
    sampleC.height = SH;
  }
  buildMask();
  travel = 0;
  coverage = 0;
  stamped = false;
  shapes = [];
  flashes = [];
  puffs = [];
  preroll();
  sample();
}

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.has = true;
}, { passive: true });

new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
