/**
 * Log-roll birling. Two loggers sprint on a floating cedar log whose roll you
 * steer with the pointer: pull away from centre and the roll spins up, arms go
 * pinwheeling, and after a sustained strain the logger on the downhill side
 * wobbles, slides off the bark and plops in with a splash. The fallen one bobs
 * beside the log while the winner raises his arms and keeps his feet.
 */

// --- Tunables ---------------------------------------------------------------------------------
const OMEGA_MAX = 4.4;    // rad/s at a full pull (about 42 rpm)
const TAU = 0.22;         // s the roll takes to follow the pointer
const STRAIN_GATE = 0.8;  // share of OMEGA_MAX where balance starts to go
const PINWHEEL_AT = 0.6;  // share of OMEGA_MAX where the arms go pinwheeling
const SUSTAIN = 0.12;     // s of sustained strain before someone loses it
const CARRY = 0.5;        // share of the roll a logger is carried before he corrects
const SLIDE_AT = 0.05;    // s into the fall when the slide starts
const PLOP = 0.2;         // s into the fall when the logger slides under at the waterline
const GRAVITY = 1500;     // px/s^2 for the droplets
const CROWN = 0.85;       // s the splash crown lives
const SEED = 5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('#stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const rpmEl = document.querySelector('[data-rpm]');
const crewEl = document.querySelector('[data-crew]');
const copy = document.querySelector('.copy');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 8;
let H = 8;
let cx = 0;
let cy = 0;
let R = 60;
let pondTop = 0;
let unit = 1;
let compact = false;
let skyGrad = null;
let pondGrad = null;
let dashes = [];
let pines = [];
let reeds = [];
let now = 0;
let seed = SEED;
let waterlineY = 0;

let omega = 0;
let strainT = 0;
const pointerX = { x: null, has: false };
const logAng = { a: 0.4 };
const crew = [
  { arc: -0.24, home: -0.24, shirt: '#c23a2e', stripe: 'rgba(50,8,8,0.32)', beard: '#6e4a2a', gone: false },
  { arc: 0.24, home: 0.24, shirt: '#33507a', stripe: 'rgba(12,22,44,0.34)', beard: '#3a2e26', gone: false },
];
let fall = null;

const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeIn = (t) => t * t;
const SKIN = '#e8b48a';

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  compact = W < 720;
  unit = clamp(Math.min(W / 1280, H / 720), 0.42, 1.25);
  const box = copy.getBoundingClientRect();
  const copyBottom = compact ? Math.min(H * 0.3, box.bottom + 6) : H * 0.585;
  pondTop = copyBottom;
  cx = compact ? W * 0.5 : W * 0.62;
  cy = compact ? copyBottom + (H - copyBottom) * 0.55 : H * 0.6;
  R = compact ? Math.min((H - copyBottom) * 0.3, 180) : Math.min(H * 0.27, 190);
  R = Math.max(40, R);
  skyGrad = ctx.createLinearGradient(0, 0, 0, pondTop);
  skyGrad.addColorStop(0, '#f4efdd');
  skyGrad.addColorStop(1, '#e2e9d2');
  pondGrad = ctx.createLinearGradient(0, pondTop, 0, H);
  pondGrad.addColorStop(0, '#45856a');
  pondGrad.addColorStop(1, '#28513f');
  seed = SEED;
  dashes = [];
  for (let i = 0; i < 26; i++) {
    dashes.push([rnd() * W, pondTop + 20 + rnd() * Math.max(10, H - pondTop - 40), 26 + rnd() * 70]);
  }
  pines = [];
  for (let i = 0; i < 4; i++) pines.push([20 + rnd() * (W * 0.34), 14 + rnd() * 18, 6 + rnd() * 6]);
  reeds = [];
  for (let i = 0; i < 5; i++) reeds.push([W - 30 - rnd() * 90, H - 12 - rnd() * 20]);
}

window.addEventListener('pointermove', (e) => {
  pointerX.x = e.clientX;
  pointerX.has = true;
});

function arcPoint(a) {
  return [cx + Math.sin(a) * R, cy + bob() - Math.cos(a) * R];
}

function bob() {
  return Math.sin(now * 1.3) * 4 * unit;
}

function update(dt) {
  const target = pointerX.has ? clamp((pointerX.x - cx) / (W * 0.16), -1, 1) * OMEGA_MAX : 0.45;
  omega += (target - omega) * Math.min(1, dt / TAU);
  logAng.a += omega * dt;
  const strain = Math.abs(omega) / OMEGA_MAX;

  if (!fall) {
    if (strain > STRAIN_GATE) strainT += dt;
    else strainT = Math.max(0, strainT - dt * 2);
    if (strainT > SUSTAIN) {
      const side = omega < 0 ? -1 : 1;
      fall = {
        t0: now,
        victim: side < 0 ? 0 : 1,
        side,
        splashF: -1,
        splashX: 0,
        drops: [],
      };
      strainT = 0;
    }
  } else {
    const f = now - fall.t0;
    const victim = crew[fall.victim];
    if (fall.splashF < 0 && f >= PLOP) {
      const p = arcPoint(fall.side * 1.87);
      fall.splashF = PLOP;
      fall.splashX = p[0];
      victim.gone = true;
      seed = SEED + 3;
      for (let i = 0; i < 9; i++) {
        fall.drops.push({
          vx: (rnd() - 0.5) * 280,
          vy: -(180 + rnd() * 150),
          r: (3.5 + rnd() * 3) * unit,
        });
      }
    }
    if (fall.splashF >= 0) {
      const q = f - fall.splashF;
      for (const d of fall.drops) {
        d.y = waterlineY - 70 * unit + d.vy * q + 0.5 * GRAVITY * q * q;
        d.x = fall.splashX + d.vx * q;
      }
    }
  }

  for (let i = 0; i < 2; i++) {
    const L = crew[i];
    if (L.gone) continue;
    if (fall && fall.victim === i && now - fall.t0 < PLOP) continue;
    L.arc += omega * CARRY * dt + (L.home - L.arc) * Math.min(1, 6 * dt);
  }
}

function victimArc(f) {
  const slideP = clamp((f - SLIDE_AT) / (PLOP - SLIDE_AT), 0, 1);
  return crew[fall.victim].home + fall.side * easeIn(slideP) * 1.63;
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w), Math.max(2, h), Math.max(1, r));
}

function circle(x, y, r, fill, stroke, lw) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 2;
    ctx.stroke();
  }
}

function cap(x1, y1, x2, y2, r, fill, stroke, lw) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.arc(x1, y1, r, a + Math.PI / 2, a - Math.PI / 2);
  ctx.arc(x2, y2, r, a - Math.PI / 2, a + Math.PI / 2);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 2;
    ctx.stroke();
  }
}

function drawLog() {
  const cyB = cy + bob();
  ctx.fillStyle = 'rgba(16,44,32,0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, cyB + R * 0.62, R * 1.04, R * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cyB);
  ctx.rotate(logAng.a);
  circle(0, 0, R, '#a8703c');
  const ringRs = [0.82, 0.64, 0.46, 0.28];
  ringRs.forEach((f, i) => {
    ctx.beginPath();
    ctx.arc(0, 0, R * f, 0, Math.PI * 2);
    ctx.strokeStyle = i % 2 ? '#b57a44' : '#8f5e2e';
    ctx.lineWidth = R * 0.085;
    ctx.stroke();
  });
  ctx.strokeStyle = '#6e4522';
  ctx.lineWidth = 3.5 * unit;
  [[0.5, 2.2], [3.6, 4.6]].forEach((seg) => {
    ctx.beginPath();
    ctx.moveTo(Math.cos(seg[0]) * R * 0.08, Math.sin(seg[0]) * R * 0.08);
    ctx.lineTo(Math.cos(seg[1]) * R * 0.76, Math.sin(seg[1]) * R * 0.76);
    ctx.stroke();
  });
  ctx.save();
  ctx.rotate(1.1);
  ctx.translate(R * 0.45, 0);
  ctx.beginPath();
  ctx.ellipse(0, 0, 9 * unit, 15 * unit, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#5a381c';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, 4 * unit, 7 * unit, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3f2712';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.93, 0, Math.PI * 2);
  ctx.strokeStyle = '#7c4f26';
  ctx.lineWidth = R * 0.13;
  ctx.stroke();
  ctx.strokeStyle = '#5a381c';
  ctx.lineWidth = 5 * unit;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6 + 0.2;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.93, a, a + (i % 2 ? 0.16 : 0.09));
    ctx.stroke();
  }
  ctx.restore();
  waterlineY = cyB + R * 0.3;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cyB, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(38,84,62,0.72)';
  ctx.fillRect(cx - R - 2, waterlineY, R * 2 + 4, R);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.5 * unit;
  ctx.beginPath();
  ctx.moveTo(cx - R * 0.97, waterlineY);
  ctx.lineTo(cx + R * 0.97, waterlineY);
  ctx.stroke();
  ctx.restore();
}

function drawLoggerAt(x, y, baseRot, lean, runPhase, mode, pinPhase, L, mirror) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(baseRot + lean);
  ctx.scale(unit * 1.12 * (mirror || 1), unit * 1.12);
  const legAmp = mode === 'run' ? 0.3 : 0.12;
  for (let s = -1; s <= 1; s += 2) {
    const swing = Math.sin(runPhase + (s > 0 ? 0 : Math.PI)) * legAmp;
    const hx = s * 10;
    const kx = hx + swing * 14;
    const fx = hx + swing * 30;
    cap(hx, -50, kx, -26, 8.5, L.pants || '#c9a15e', 'rgba(40,26,12,0.5)', 1.5);
    cap(kx, -26, fx, -6, 7.5, L.pants || '#c9a15e', 'rgba(40,26,12,0.5)', 1.5);
    rr(fx - 10, -10, 20, 10, 4);
    ctx.fillStyle = '#3a2a22';
    ctx.fill();
  }
  rr(-24, -122, 48, 76, 12);
  ctx.fillStyle = L.shirt;
  ctx.fill();
  ctx.save();
  rr(-24, -122, 48, 76, 12);
  ctx.clip();
  ctx.fillStyle = L.stripe;
  ctx.fillRect(-13, -122, 6, 76);
  ctx.fillRect(0, -122, 6, 76);
  ctx.fillRect(13, -122, 6, 76);
  ctx.fillRect(-24, -102, 48, 5);
  ctx.fillRect(-24, -80, 48, 5);
  ctx.restore();
  if (mode === 'victory') {
    for (let s = -1; s <= 1; s += 2) {
      const a = s * 2.6 + Math.sin(now * 3) * 0.08;
      cap(s * 20, -108, s * 20 + Math.cos(a) * 28, -108 + Math.sin(a) * 28, 7, L.shirt, 'rgba(30,20,14,0.4)', 1.5);
      const ex = s * 20 + Math.cos(a) * 28;
      const ey = -108 + Math.sin(a) * 28;
      cap(ex, ey, ex + Math.cos(a + 0.3 * s) * 22, ey + Math.sin(a + 0.3 * s) * 22, 6, L.shirt, 'rgba(30,20,14,0.4)', 1.5);
      circle(ex + Math.cos(a + 0.3 * s) * 22, ey + Math.sin(a + 0.3 * s) * 22, 6, SKIN, 'rgba(30,20,14,0.4)', 1.5);
    }
  } else if (mode === 'flail') {
    for (let s = -1; s <= 1; s += 2) {
      const a = -1.55 + s * 0.65 + Math.sin(pinPhase + (s > 0 ? 0 : Math.PI)) * 0.34;
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s * 20, -112, 28, -2.6, -0.5);
      ctx.stroke();
      const sxp = s * 20 + Math.cos(a) * 26;
      const syp = -104 + Math.sin(a) * 26;
      cap(s * 20, -104, sxp, syp, 7, L.shirt, 'rgba(30,20,14,0.4)', 1.5);
      cap(sxp, syp, sxp + Math.cos(a + 0.55 * s) * 20, syp + Math.sin(a + 0.55 * s) * 20, 6, L.shirt, 'rgba(30,20,14,0.4)', 1.5);
      circle(sxp + Math.cos(a + 0.55 * s) * 20, syp + Math.sin(a + 0.55 * s) * 20, 6, SKIN, 'rgba(30,20,14,0.4)', 1.5);
    }
  } else {
    const swing = Math.sin(runPhase) * 0.35;
    for (let s = -1; s <= 1; s += 2) {
      const a = Math.PI / 2 + swing * s;
      const sxp = s * 20 + Math.cos(a) * 22;
      const syp = -108 + Math.sin(a) * 22;
      cap(s * 20, -108, sxp, syp, 7, L.shirt, 'rgba(30,20,14,0.4)', 1.5);
      cap(sxp, syp, sxp + 8, syp + 18, 6, L.shirt, 'rgba(30,20,14,0.4)', 1.5);
      circle(sxp + 8, syp + 18, 6, SKIN, 'rgba(30,20,14,0.4)', 1.5);
    }
  }
  circle(0, -140, 17, SKIN, 'rgba(30,20,14,0.4)', 1.5);
  ctx.beginPath();
  ctx.arc(0, -134, 15, Math.PI * 0.08, Math.PI * 0.92);
  ctx.closePath();
  ctx.fillStyle = L.beard;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -142, 17, Math.PI * 1.06, Math.PI * 1.94);
  ctx.closePath();
  ctx.fillStyle = '#4a3428';
  ctx.fill();
  circle(-5.5, -146, 2, '#241a12');
  circle(5.5, -146, 2, '#241a12');
  circle(0, -140, 2.5, '#d09a6e');
  ctx.restore();
}

function drawSplash() {
  if (!fall || fall.splashF < 0) return;
  const f = now - fall.t0;
  const q = (f - fall.splashF) / CROWN;
  const sx = fall.splashX;
  if (q >= 0 && q < 1.15) {
    const grow = Math.sin(clamp(q * 1.1, 0, 1) * Math.PI * 0.5) * (1 - Math.max(0, q - 0.55) / 0.6);
    for (let i = 0; i < 8; i++) {
      const dxs = (i - 3.5) / 3.5;
      const h = (86 + (i === 3 || i === 4 ? 30 : 0)) * unit * Math.max(0, grow) * (1 - Math.abs(dxs) * 0.25);
      if (h < 2) continue;
      const tipX = sx + dxs * 44 * unit;
      const tipY = waterlineY - h;
      ctx.beginPath();
      ctx.moveTo(sx + dxs * 26 * unit - 8 * unit, waterlineY + 2);
      ctx.quadraticCurveTo(sx + dxs * 40 * unit, waterlineY - h * 0.6, tipX, tipY);
      ctx.quadraticCurveTo(sx + dxs * 40 * unit + 8 * unit, waterlineY - h * 0.5, sx + dxs * 26 * unit + 8 * unit, waterlineY + 2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(232,244,232,0.92)';
      ctx.fill();
    }
  }
  for (const d of fall.drops) {
    if (d.y === undefined || d.y > waterlineY + 8) continue;
    circle(d.x, d.y, d.r, 'rgba(232,244,232,0.9)');
  }
  const q2 = (f - fall.splashF) / 1.5;
  if (q2 >= 0 && q2 < 1.4) {
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - q2)})`;
    ctx.lineWidth = 3 * unit;
    ctx.beginPath();
    ctx.ellipse(sx, waterlineY, 18 + 210 * q2, (18 + 210 * q2) * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (q2 >= 1.4) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(sx, waterlineY + 2, 44 * unit, 13 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBobber() {
  if (!fall || fall.splashF < 0) return;
  const f = now - fall.splashF;
  if (f < 0.15) return;
  const L = crew[fall.victim];
  const bx = fall.splashX + Math.sin(now * 1.1) * 6;
  const by = waterlineY + 6 + Math.sin(now * 1.7) * 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2.5 * unit;
  ctx.beginPath();
  ctx.ellipse(bx, by + 4, (46 + Math.sin(now * 1.5) * 6) * unit, 12 * unit, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(fall.side * 0.42 + Math.sin(now * 1.9) * 0.06);
  ctx.scale(unit * 1.12, unit * 1.12);
  rr(-22, -70, 44, 70, 10);
  ctx.fillStyle = L.shirt;
  ctx.fill();
  ctx.save();
  rr(-22, -70, 44, 70, 10);
  ctx.clip();
  ctx.fillStyle = L.stripe;
  ctx.fillRect(-12, -70, 5, 70);
  ctx.fillRect(4, -70, 5, 70);
  ctx.fillRect(-22, -48, 44, 5);
  ctx.restore();
  const wave = Math.sin(now * 2.6) * 0.5;
  cap(14, -58, 26 + wave * 8, -92, 6.5, L.shirt, 'rgba(30,20,14,0.4)', 1.5);
  circle(26 + wave * 8, -92, 6, SKIN, 'rgba(30,20,14,0.4)', 1.5);
  circle(0, -84, 15, SKIN, 'rgba(30,20,14,0.4)', 1.5);
  ctx.beginPath();
  ctx.arc(0, -79, 13, Math.PI * 0.1, Math.PI * 0.9);
  ctx.closePath();
  ctx.fillStyle = L.beard;
  ctx.fill();
  circle(-5, -88, 1.8, '#241a12');
  circle(5, -88, 1.8, '#241a12');
  ctx.restore();
}

function draw() {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, pondTop);
  ctx.fillStyle = pondGrad;
  ctx.fillRect(0, pondTop, W, H - pondTop);
  ctx.strokeStyle = 'rgba(20,60,44,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, pondTop);
  ctx.lineTo(W, pondTop);
  ctx.stroke();
  ctx.fillStyle = 'rgba(20,56,40,0.5)';
  for (const p of pines) {
    ctx.beginPath();
    ctx.moveTo(p[0] - p[2], pondTop);
    ctx.lineTo(p[0], pondTop - p[1]);
    ctx.lineTo(p[0] + p[2], pondTop);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2 * unit;
  for (const d of dashes) {
    ctx.beginPath();
    ctx.moveTo(d[0], d[1]);
    ctx.lineTo(d[0] + d[2], d[1]);
    ctx.stroke();
  }
  for (let k = 0; k < 2; k++) {
    const q = (now * 0.4 + k * 0.5) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${0.16 * (1 - q)})`;
    ctx.lineWidth = 2 * unit;
    ctx.beginPath();
    ctx.ellipse(cx, cy + R * 0.52, R * (1 + q * 0.5), R * (1 + q * 0.5) * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(18,52,36,0.85)';
  ctx.lineWidth = 3.5 * unit;
  ctx.lineCap = 'round';
  for (const r of reeds) {
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(r[0] + k * 6, r[1]);
      ctx.quadraticCurveTo(r[0] + k * 9, r[1] - 16, r[0] + k * 12, r[1] - 24 - (k === 0 ? 6 : 0));
      ctx.stroke();
    }
  }

  const strain = Math.abs(omega) / OMEGA_MAX;
  const runPhase = now * (2.2 + Math.abs(omega) * 3.2);
  const pinPhase = now * (2 + strain * 14);
  drawLog();

  for (let i = 0; i < 2; i++) {
    const L = crew[i];
    if (L.gone) continue;
    const isVictim = fall && fall.victim === i;
    const f = fall ? now - fall.t0 : 0;
    let arc = L.arc;
    let lean = clamp(omega * 0.125, -0.42, 0.42) * (isVictim ? 1 : 0.75);
    let mode = 'run';
    if (isVictim && f < PLOP) {
      arc = victimArc(f);
      if (f < SLIDE_AT) {
        lean += Math.sin(f * 34) * 0.3 * (f / SLIDE_AT);
      } else {
        lean += fall.side * 0.9 * clamp((f - SLIDE_AT) / (PLOP - SLIDE_AT), 0, 1);
      }
      mode = 'flail';
    } else if (fall && crew[1 - i].gone) {
      mode = 'victory';
    } else if (strain > PINWHEEL_AT) {
      mode = 'flail';
    }
    const p = arcPoint(arc);
    drawLoggerAt(p[0], p[1], arc, lean, runPhase, mode, pinPhase + (i ? 1.9 : 0), L, 1);
  }

  drawSplash();
  drawBobber();

  const rpm = String(Math.round((Math.abs(omega) * 60) / (2 * Math.PI))).padStart(2, '0');
  if (rpmEl.textContent !== rpm) rpmEl.textContent = rpm;
  const onLog = crew.filter((l) => !l.gone).length;
  const onTxt = String(onLog);
  if (crewEl.textContent !== onTxt) crewEl.textContent = onTxt;
}

let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  now += dt;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
