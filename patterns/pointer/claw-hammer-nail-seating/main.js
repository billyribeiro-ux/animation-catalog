/**
 * Click-driven claw hammer. One press plays a three-blow pass as a pure function of the
 * time since it happened: the hammer travels down the row of proud nails, every blow
 * seats its nail with a damped spring rebound, kicks chips and dust, rings the board,
 * and the last stroke rides the third nail down, sets its head flush and stamps a dent
 * beside it before bouncing clear.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLOW_GAP = 0.34;         // seconds from the start of one blow to the start of the next
const RAISE = 0.15;            // seconds to travel and lift before a blow drops
const DROP = 0.07;             // seconds of the striking drop
const LIFT = 46;               // how far above the rest height the backswing peaks, design px
const BOUNCE = [26, 40, 22];   // hammer rebound height after each blow, design px
const SPRING_F = [24, 34, 10]; // nail seating spring frequency per nail, rad/s
const SETTLES = [12, 12, 3.5]; // nail seating spring decay per nail, per second
const PASS_END = 2.1;          // seconds a pass runs before the next click is accepted
// ----------------------------------------------------------------------------------------------

const NAIL_X = [600, 730, 860]; // design px
const PROUD0 = [40, 56, 72];    // how far each nail stands proud of the board at load
const BOARD_TOP = 480;
const REST_X = 770;
const REST_Y = 340;
const FACE_OFF = 40;            // head centre sits this far right of the nail it strikes
const PARK_X = 460;             // where the hammer comes to rest after the pass, design px
const PARK_Y = 452;             // parked low, face resting on the board

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const strikesEl = document.querySelector('[data-strikes]');
const seatedEl = document.querySelector('[data-seated]');
const noteEl = document.querySelector('[data-note]');
const hintEl = document.querySelector('[data-hint]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let unit = 1;
let DW = 1280;
let DH = 720;
const bgGrad = ctx.createLinearGradient(0, 0, 0, 720);
bgGrad.addColorStop(0, '#f4ede0');
bgGrad.addColorStop(1, '#e9dec9');
const shadowGrad = ctx.createLinearGradient(0, 566, 0, 594);
shadowGrad.addColorStop(0, 'rgba(70, 50, 24, 0.30)');
shadowGrad.addColorStop(1, 'rgba(70, 50, 24, 0)');
const grain = new Path2D();
[[0.2, 12], [0.36, -8], [0.54, 20], [0.7, -14], [0.85, 6]].forEach(([fx, amp]) => {
  const y = BOARD_TOP + 14 + fx * 58;
  grain.moveTo(100, y);
  grain.bezierCurveTo(380, y + amp * 0.5, 700, y - amp, 1180, y + amp * 0.35);
});

const nails = PROUD0.map((p, i) => ({ x: NAIL_X[i], p0: p, struckAt: -1, dent: false }));
let sceneT = 0;
let last = 0;
let passStart = -1;
let keys = null;
let strikes = 0;
const vibTs = [];
const chips = [];
const dusts = [];
const rings = [];
let chipI = 0;
let dustI = 0;
let ringI = 0;
for (let i = 0; i < 42; i++) chips.push({ x: 0, y: 0, vx: 0, vy: 0, t0: -9, life: 1, c: '#a97a45' });
for (let i = 0; i < 18; i++) dusts.push({ x: 0, y: 0, vx: 0, vy: 0, t0: -9, life: 1, r: 5 });
for (let i = 0; i < 12; i++) rings.push({ x: 0, t0: -9 });

const easeOut = (u) => 1 - (1 - u) * (1 - u);
const easeIn = (u) => u * u;
const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));

function proudAt(i) {
  const n = nails[i];
  if (n.struckAt < 0 || sceneT <= n.struckAt) return n.p0;
  const d = sceneT - n.struckAt;
  return Math.max(-1.5, n.p0 * Math.exp(-d * SETTLES[i]) * Math.cos(d * SPRING_F[i]));
}

function buildKeys(proud, startX, startY) {
  const ks = [{ t: 0, x: startX, y: startY, e: easeInOut }];
  let tEnd = 0;
  for (let i = 0; i < 3; i++) {
    const t0 = 0.05 + i * BLOW_GAP;
    const tx = nails[i].x + FACE_OFF;
    const sy = BOARD_TOP - proud[i] - 30;
    const tImp = t0 + RAISE + DROP;
    ks.push({ t: t0 + RAISE, x: tx, y: REST_Y - LIFT, e: easeOut });
    ks.push({ t: tImp, x: tx, y: sy, e: easeIn });
    if (i === 2) {
      // the final stroke rides its nail down before bouncing clear, so a still catches
      // the face on the nail while the third head is visibly being driven
      for (const [dd, press] of [[0.06, 4], [0.14, -6], [0.24, -34]]) {
        const p = Math.max(-1.5, proud[2] * Math.exp(-dd * SETTLES[2]) * Math.cos(dd * SPRING_F[2]));
        ks.push({ t: tImp + dd, x: tx, y: BOARD_TOP - p - 30 + press, e: easeInOut });
      }
      ks.push({ t: tImp + 0.34, x: tx, y: sy - BOUNCE[2], e: easeInOut });
      tEnd = tImp + 0.34;
    } else {
      ks.push({ t: tImp + 0.12, x: tx, y: sy - BOUNCE[i], e: easeOut });
      tEnd = tImp + 0.12;
    }
  }
  ks.push({ t: tEnd + 0.45, x: PARK_X, y: PARK_Y, e: easeInOut });
  return ks;
}

function pose() {
  if (!keys) return [REST_X, REST_Y];
  const t = sceneT - passStart;
  if (t <= keys[0].t) return [keys[0].x, keys[0].y];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i].t) {
      const span = keys[i].t - keys[i - 1].t;
      if (span <= 0) return [keys[i].x, keys[i].y];
      const u = (t - keys[i - 1].t) / span;
      const e = keys[i].e(u);
      return [
        keys[i - 1].x + (keys[i].x - keys[i - 1].x) * e,
        keys[i - 1].y + (keys[i].y - keys[i - 1].y) * e,
      ];
    }
  }
  const lastK = keys[keys.length - 1];
  return [lastK.x, lastK.y];
}

stage.addEventListener('pointerdown', () => {
  if (passStart >= 0 && sceneT - passStart < PASS_END) return;
  passStart = sceneT;
  const proud = nails.map((n, i) => Math.max(0, proudAt(i)));
  nails.forEach((n, i) => {
    n.p0 = proud[i];
    n.struckAt = passStart + 0.05 + i * BLOW_GAP + RAISE + DROP;
  });
  const [sx, sy] = pose();
  keys = buildKeys(proud, sx, sy);
});

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHammer(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.05);
  ctx.save();
  ctx.rotate(-0.3);
  const wg = ctx.createLinearGradient(0, -14, 0, 14);
  wg.addColorStop(0, '#e0b273');
  wg.addColorStop(0.5, '#c29053');
  wg.addColorStop(1, '#8f6234');
  ctx.beginPath();
  ctx.moveTo(14, -13);
  ctx.lineTo(352, -8);
  ctx.lineTo(352, 8);
  ctx.lineTo(14, 13);
  ctx.closePath();
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(94, 60, 26, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(22, -4);
  ctx.lineTo(340, -2.5);
  ctx.moveTo(22, 5);
  ctx.lineTo(340, 3.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(70, 44, 18, 0.85)';
  ctx.fillRect(296, -9, 50, 18);
  ctx.beginPath();
  ctx.arc(352, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#7c5327';
  ctx.fill();
  ctx.restore();
  const sg = ctx.createLinearGradient(0, -36, 0, 36);
  sg.addColorStop(0, '#5d6670');
  sg.addColorStop(0.45, '#3e464f');
  sg.addColorStop(1, '#2c333b');
  ctx.beginPath();
  ctx.roundRect(-92, -30, 70, 60, 7);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-100, -34, 12, 68, 4);
  ctx.fillStyle = '#8d969f';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, -26);
  ctx.quadraticCurveTo(48, -22, 78, 12);
  ctx.quadraticCurveTo(86, 24, 76, 30);
  ctx.lineTo(64, 28);
  ctx.quadraticCurveTo(58, 4, -24, 12);
  ctx.closePath();
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 20, 24, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-42, -18);
  ctx.lineTo(-42, 18);
  ctx.moveTo(-35, -18);
  ctx.lineTo(-35, 18);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(12, -4, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#1c2126';
  ctx.fill();
  ctx.restore();
}

function draw() {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, DW, DH);

  let vib = 0;
  for (const t of vibTs) {
    const d = sceneT - t;
    if (d > 0 && d < 1.4) vib += 3.4 * Math.exp(-d * 7) * Math.sin(d * 62);
  }

  ctx.fillStyle = shadowGrad;
  ctx.fillRect(110, BOARD_TOP + 86, 1060, 28);

  ctx.save();
  ctx.translate(0, vib);
  roundRect(100, BOARD_TOP, 1080, 86, 7);
  const wood = ctx.createLinearGradient(0, BOARD_TOP, 0, BOARD_TOP + 86);
  wood.addColorStop(0, '#b7824c');
  wood.addColorStop(0.5, '#a06a38');
  wood.addColorStop(1, '#855426');
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 56, 22, 0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 226, 178, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(104, BOARD_TOP + 2.5);
  ctx.lineTo(1176, BOARD_TOP + 2.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(80, 48, 20, 0.30)';
  ctx.lineWidth = 1.6;
  ctx.stroke(grain);

  nails.forEach((n, i) => {
    const p = proudAt(i);
    const fy = BOARD_TOP - p;
    if (n.dent) {
      ctx.fillStyle = 'rgba(40, 24, 10, 0.45)';
      ctx.beginPath();
      ctx.ellipse(n.x, BOARD_TOP + 1, 20, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(50, 30, 12, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(n.x - 22, BOARD_TOP - 1);
      ctx.lineTo(n.x - 30, BOARD_TOP - 8);
      ctx.moveTo(n.x + 22, BOARD_TOP - 1);
      ctx.lineTo(n.x + 30, BOARD_TOP - 8);
      ctx.stroke();
    }
    if (p > 0.5) {
      ctx.fillStyle = '#6e767e';
      ctx.fillRect(n.x - 4.5, fy + 5, 9, Math.max(2, BOARD_TOP - fy - 3));
      ctx.fillStyle = 'rgba(240, 244, 248, 0.7)';
      ctx.fillRect(n.x - 3, fy + 5, 2, Math.max(2, BOARD_TOP - fy - 3));
      ctx.fillStyle = '#8a929a';
      ctx.fillRect(n.x - 15, fy, 30, 6);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(n.x - 15, fy, 30, 2);
      ctx.fillStyle = 'rgba(30, 34, 38, 0.5)';
      ctx.fillRect(n.x - 15, fy + 4.5, 30, 1.5);
    }
  });

  for (const r of rings) {
    const d = sceneT - r.t0;
    if (d > 0 && d < 0.6) {
      const k = d / 0.6;
      ctx.strokeStyle = `rgba(58, 86, 116, ${0.75 * (1 - k)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(r.x, BOARD_TOP + 4, 12 + 170 * k, 5 + 15 * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  for (const p of chips) {
    const age = sceneT - p.t0;
    if (age >= 0 && age < p.life) {
      ctx.globalAlpha = 1 - age / p.life;
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - 2.5, p.y - 1.6, 5, 3.2);
    }
  }
  for (const p of dusts) {
    const age = sceneT - p.t0;
    if (age >= 0 && age < p.life) {
      ctx.globalAlpha = 0.5 * (1 - age / p.life);
      ctx.fillStyle = '#d9bd93';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + age * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  nails.forEach((n, i) => {
    const d = sceneT - n.struckAt;
    if (d > 0 && d < 0.3) {
      const k = d / 0.3;
      const fy = BOARD_TOP - proudAt(i);
      ctx.strokeStyle = `rgba(255, 244, 214, ${0.8 * (1 - k)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(n.x, fy, 10 + 30 * k, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  const [hx, hy] = pose();
  drawHammer(hx, hy);

  const sStr = String(strikes).padStart(2, '0');
  if (strikesEl.textContent !== sStr) strikesEl.textContent = sStr;
  const seated = [0, 1, 2].filter((i) => proudAt(i) < 1.5).length;
  const dStr = `${seated}/3`;
  if (seatedEl.textContent !== dStr) seatedEl.textContent = dStr;
  const nStr = `${seated} seated · ${3 - seated} proud`;
  if (noteEl.textContent !== nStr) noteEl.textContent = nStr;
  if (strikes >= 3 && hintEl.textContent !== 'click to swing again') {
    hintEl.textContent = 'click to swing again';
  }
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, last ? now - last : 0.016);
  const prevT = sceneT;
  sceneT += dt;
  last = now;

  nails.forEach((n, i) => {
    if (prevT < n.struckAt && sceneT >= n.struckAt) {
      strikes += 1;
      for (let q = 0; q < 3; q++) {
        const ring = rings[ringI % 12];
        ringI += 1;
        ring.x = n.x;
        ring.t0 = sceneT + q * 0.09;
      }
      for (let k = 0; k < 14; k++) {
        const c = chips[chipI % 42];
        chipI += 1;
        c.x = n.x + (Math.random() * 16 - 8);
        c.y = BOARD_TOP - 6;
        c.vx = (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 150);
        c.vy = -(140 + Math.random() * 220);
        c.t0 = sceneT;
        c.life = 0.5 + Math.random() * 0.25;
        c.c = k % 3 === 0 ? '#d9b98a' : k % 3 === 1 ? '#a97a45' : '#8a5a2e';
      }
      for (let k = 0; k < 6; k++) {
        const p = dusts[dustI % 18];
        dustI += 1;
        p.x = n.x + (Math.random() * 30 - 15);
        p.y = BOARD_TOP - 4 - Math.random() * 8;
        p.vx = (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 60);
        p.vy = -(10 + Math.random() * 50);
        p.t0 = sceneT;
        p.life = 0.45 + Math.random() * 0.15;
        p.r = 3.5 + Math.random() * 3.5;
      }
      vibTs.push(sceneT);
      if (vibTs.length > 8) vibTs.shift();
    }
    if (n.struckAt > 0 && sceneT >= n.struckAt + 0.3) n.dent = true;
  });

  let step = dt;
  while (step > 0) {
    const s = Math.min(step, 1 / 60);
    for (const p of chips) {
      if (sceneT - p.t0 < p.life) {
        p.vy += 1500 * s;
        p.x += p.vx * s;
        p.y += p.vy * s;
      }
    }
    for (const p of dusts) {
      if (sceneT - p.t0 < p.life) {
        p.vy += 160 * s;
        p.x += p.vx * s;
        p.y += p.vy * s;
      }
    }
    step -= s;
  }

  draw();
  requestAnimationFrame(frame);
}

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  unit = Math.max(0.7, Math.min(1.35, Math.min(w / 1280, h / 720)));
  DW = w / unit;
  DH = h / unit;
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR * unit, 0, 0, DPR * unit, 0, 0);
}

new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
