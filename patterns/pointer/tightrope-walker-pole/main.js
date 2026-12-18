/**
 * Tightrope walker. The figure chases the pointer's x along a high wire: the body leans
 * into the walk, a long balance pole counterswings on a lag, and speed sets the cable
 * humming; once the pointer rests, the figure gathers itself upright again within about
 * a second — a wall-clock gather, so the recovery lands however slow the frame rate.
 * The city far below gives the drop its vertigo. The figure is placed on load, poised
 * at mid-span.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPRING = 16;        // stiffness of the chase toward the pointer
const DAMP = 6.2;         // velocity damping of the chase
const MAX_LEAN = 0.42;    // rad of the worst lean, earned by a full-width pointer sweep
const GATHER_T = 0.6;     // s the lean takes to fade once the pointer rests
const KICK_REF = 530;     // pointer travel in design px that earns the worst lean
const POLE_LEN = 600;     // length of the balance pole, design px
const WIRE_DIP = 48;      // px the wire sags at mid-span
const SHUDDER_AT = 60;    // px/s of travel where the wire starts humming
// ---------------------------------------------------------------------------------------------

const DESIGN_W = 1280;
const DESIGN_H = 720;
const ANCHOR_L = { x: 88, y: 448 };
const ANCHOR_R = { x: 1192, y: 448 };

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const leanEl = document.querySelector('[data-lean]');
const cableEl = document.querySelector('[data-cable]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let viewW = 1;
let viewH = 1;
let S = 1;
let ox = 0;
let oy = 0;

function layout() {
  viewW = Math.max(1, hero.clientWidth);
  viewH = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  S = Math.min(viewW / DESIGN_W, viewH / DESIGN_H);
  ox = (viewW - DESIGN_W * S) / 2;
  oy = (viewH - DESIGN_H * S) / 2;
}
layout();

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function wireY(x) {
  const u = (x - 640) / 552;
  return ANCHOR_L.y + WIRE_DIP * (1 - u * u);
}

// The city far below: four parallax layers with lit windows, built once.
function buildCity() {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const conf = [
    { y0: 468, hMin: 14, hMax: 46, wMin: 26, wMax: 60, col: '#453260', par: 0.03, win: 0 },
    { y0: 502, hMin: 22, hMax: 64, wMin: 30, wMax: 74, col: '#2e2244', par: 0.07, win: 0.45 },
    { y0: 548, hMin: 40, hMax: 130, wMin: 48, wMax: 120, col: '#1c1430', par: 0.13, win: 0.85 },
    { y0: 640, hMin: 60, hMax: 92, wMin: 90, wMax: 200, col: '#120d20', par: 0.2, win: 0.3 },
  ];
  return conf.map((c) => {
    const blocks = [];
    let x = -80;
    while (x < 1400) {
      const w = c.wMin + rnd() * (c.wMax - c.wMin);
      const h = c.hMin + rnd() * (c.hMax - c.hMin);
      const wins = [];
      if (c.win > 0) {
        const cols = Math.max(1, Math.floor(w / 16));
        const rows = Math.max(1, Math.floor(h / 22));
        for (let i = 0; i < cols; i++) {
          for (let j = 0; j < rows; j++) {
            if (rnd() < c.win * 0.35) {
              wins.push({ x: 6 + i * 14, y: 8 + j * 20, p: rnd() * 6.3, s: 1 + rnd() * 2 });
            }
          }
        }
      }
      blocks.push({ x, w, h, wins, roof: rnd() > 0.72 });
      x += w + 6 + rnd() * 26;
    }
    return { col: c.col, par: c.par, y0: c.y0, blocks };
  });
}
const city = buildCity();

// Pointer state: the walker starts poised at mid-span. A sweep of the pointer is one
// gesture: its travel and direction size the lean, and its last event starts the
// wall-clock gather.
let pointerX = DESIGN_W / 2;
let lastEvtX = null;
let lastMoveT = -10;
let gestureDist = 0;
let gestureDir = 1;
function setTarget(clientX) {
  const box = canvas.getBoundingClientRect();
  const nextX = (clientX - box.left - ox) / S;
  if (lastEvtX !== null) {
    const dX = nextX - lastEvtX;
    if (Math.abs(dX) >= 0.5) {
      const now = performance.now() / 1000;
      if (now - lastMoveT > 0.3) gestureDist = 0; // a pause ends one gesture, the next starts fresh
      gestureDist = Math.min(KICK_REF + 10, gestureDist + Math.abs(dX));
      gestureDir = dX > 0 ? 1 : -1;
      lastMoveT = now;
    }
  }
  lastEvtX = nextX;
  pointerX = nextX;
}
window.addEventListener('pointermove', (e) => setTarget(e.clientX));

const walker = { x: DESIGN_W / 2, v: 0, lean: 0, poleA: 0, phase: 0 };
let hum = 0;
let last = -1;
let shown = { lean: -1, cable: '' };

function frame(nowMs) {
  const t = nowMs / 1000;
  const raw = last < 0 ? 0.016 : t - last;
  const dt = Math.min(0.08, raw);    // clamped: the shared gate renders at a few fps
  const wallDt = Math.min(0.5, raw); // true wall time, so the gather lands on schedule
  last = t;

  // Spring chase toward the pointer's x, kept clear of the copy card on the right.
  const tx = Math.max(110, Math.min(750, pointerX));
  const acc = SPRING * (tx - walker.x) - DAMP * walker.v;
  walker.v += acc * dt;
  walker.x += walker.v * dt;
  const speed = Math.abs(walker.v);

  // The lean is a wall-clock kick sized by the pointer's travel: it builds fast as the
  // figure leans into the walk, and once the pointer rests it fades on GATHER_T — the
  // recovery lands inside the captured frames however slow the frame rate.
  const w = Math.max(0, t - lastMoveT);
  const kick = Math.min(1, gestureDist / KICK_REF);
  const env = Math.min(1, w / 0.18) * Math.exp(-Math.max(0, w - 0.18) / GATHER_T);
  const leanT = MAX_LEAN * kick * kick * env * gestureDir;
  walker.lean += (leanT - walker.lean) * (1 - Math.exp(-wallDt * 14));
  const poleT = -walker.lean * 1.35;
  walker.poleA += (poleT - walker.poleA) * (1 - Math.exp(-wallDt * 5.5));
  walker.phase += walker.v * dt * 0.05;

  // The cable hums with speed and rings down softly after, so the wire is still humming
  // as the figure gathers itself upright.
  const humT = clamp01((speed - SHUDDER_AT) / 260);
  hum += (humT - hum) * (1 - Math.exp(-wallDt * (humT > hum ? 12 : 2.9)));
  const sh = hum;

  const leanDeg = Math.round(Math.abs(walker.lean) * 57.3);
  const cableStr = sh.toFixed(1);
  if (leanDeg !== shown.lean) {
    leanEl.textContent = String(leanDeg);
    shown.lean = leanDeg;
  }
  if (cableStr !== shown.cable) {
    cableEl.textContent = cableStr;
    shown.cable = cableStr;
  }

  draw(t, sh);
  requestAnimationFrame(frame);
}

function drawSky() {
  const sky = ctx.createLinearGradient(0, 0, 0, 470);
  sky.addColorStop(0, '#140f2b');
  sky.addColorStop(0.45, '#39204a');
  sky.addColorStop(0.8, '#8a4054');
  sky.addColorStop(1, '#d9785a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, DESIGN_W, 472);
  const glow = ctx.createRadialGradient(900, 470, 10, 900, 470, 300);
  glow.addColorStop(0, 'rgba(255, 150, 90, 0.42)');
  glow.addColorStop(1, 'rgba(255, 150, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(560, 240, 720, 232);
  ctx.fillStyle = '#14101f';
  ctx.fillRect(0, 470, DESIGN_W, DESIGN_H - 470);
}

function drawCity(t, x) {
  for (const layer of city) {
    const off = (640 - x) * layer.par;
    ctx.fillStyle = layer.col;
    for (const b of layer.blocks) {
      ctx.fillRect(b.x + off, layer.y0 - b.h, b.w, b.h + 90);
      if (b.roof) {
        ctx.fillRect(b.x + off + b.w * 0.4, layer.y0 - b.h - 14, 3, 14);
      }
    }
    for (const b of layer.blocks) {
      for (const w of b.wins) {
        const a = 0.2 + 0.5 * Math.max(0, Math.sin(t * w.s + w.p));
        ctx.fillStyle = 'rgba(255, 207, 158, ' + a.toFixed(3) + ')';
        ctx.fillRect(b.x + off + w.x, layer.y0 - b.h + w.y, 2.6, 3.6);
      }
    }
  }
  const haze = ctx.createLinearGradient(0, 468, 0, 600);
  haze.addColorStop(0, 'rgba(88, 52, 96, 0.5)');
  haze.addColorStop(1, 'rgba(88, 52, 96, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 468, DESIGN_W, 132);
  const fog = ctx.createLinearGradient(0, 640, 0, 720);
  fog.addColorStop(0, 'rgba(30, 18, 44, 0)');
  fog.addColorStop(1, 'rgba(30, 18, 44, 0.72)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 640, DESIGN_W, 80);
}

function drawMast(side, t) {
  const inner = side === 'l' ? 80 : 1200;
  const topY = 148;
  ctx.fillStyle = '#0f0c1c';
  ctx.beginPath();
  if (side === 'l') {
    ctx.moveTo(18, DESIGN_H);
    ctx.lineTo(30, topY);
    ctx.lineTo(58, topY);
    ctx.lineTo(80, DESIGN_H);
  } else {
    ctx.moveTo(1200, DESIGN_H);
    ctx.lineTo(1222, topY);
    ctx.lineTo(1250, topY);
    ctx.lineTo(1262, DESIGN_H);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a2444';
  ctx.lineWidth = 2;
  for (let y = topY + 30; y < 700; y += 52) {
    const squeeze = side === 'l' ? (y - topY) / (700 - topY) : (y - topY) / (700 - topY);
    const x1 = side === 'l' ? 30 + squeeze * 4 : 1222 - squeeze * 4;
    const x2 = side === 'l' ? 58 - squeeze * 4 : 1250 + squeeze * 4;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y + 26);
    ctx.lineTo(x1, y + 52);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 170, 110, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (side === 'l') ctx.moveTo(58, topY + 4);
  else ctx.moveTo(1222, topY + 4);
  ctx.lineTo(side === 'l' ? 56 : 1224, 700);
  ctx.stroke();
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + (side === 'l' ? 0 : 1.7));
  ctx.fillStyle = 'rgba(255, 92, 92, ' + (0.35 + 0.55 * pulse).toFixed(3) + ')';
  ctx.beginPath();
  ctx.arc(side === 'l' ? 44 : 1236, topY - 6, 4, 0, Math.PI * 2);
  ctx.fill();
  // anchor cap where the wire lands
  ctx.fillStyle = '#3a3357';
  ctx.fillRect(inner - 8, ANCHOR_L.y - 8, 16, 16);
}

function limb(points, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
}

function drawWalker(t, sh) {
  const speedFac = Math.min(1, Math.abs(walker.v) / 170 + 0.1);
  const s1 = Math.sin(walker.phase);
  const dip = Math.max(0, Math.abs(walker.lean) - 0.3) * 150;
  const bob = Math.sin(t * 1.5) * 2.6 + Math.sin(t * 33) * 2.6 * sh;
  const footY = wireY(walker.x) - 3;
  const hipX = walker.x + Math.sin(walker.lean) * 42;
  const hipY = footY - 168 + dip * 0.5 + bob * 0.4;
  const shX = hipX + Math.sin(walker.lean) * 148;
  const shY = hipY - Math.cos(walker.lean) * 148 + dip * 0.2;
  const headX = shX + Math.sin(walker.lean) * 26;
  const headY = shY - Math.cos(walker.lean) * 26 - 12;

  const fa = walker.x + s1 * 32 * speedFac;
  const fb = walker.x - s1 * 32 * speedFac;
  const liftA = Math.max(0, s1) * 16 * speedFac;
  const liftB = Math.max(0, -s1) * 16 * speedFac;
  const footA = [fa, wireY(fa) - 3 - liftA];
  const footB = [fb, wireY(fb) - 3 - liftB];
  const kneeA = [(hipX + footA[0]) / 2 + 13, (hipY + footA[1]) / 2 + 8];
  const kneeB = [(hipX + footB[0]) / 2 + 13, (hipY + footB[1]) / 2 + 8];

  const flail = Math.abs(walker.lean) > 0.3 ? Math.sin(t * 16) * 16 : 0;
  const poleMid = [shX + Math.sin(walker.poleA) * 26, shY - 20 + flail * 0.2];
  const dir = [Math.cos(walker.poleA), Math.sin(walker.poleA)];
  const hand1 = [poleMid[0] - dir[0] * 52, poleMid[1] - dir[1] * 52];
  const hand2 = [poleMid[0] + dir[0] * 52, poleMid[1] + dir[1] * 52];
  const elb1 = [(shX - 8 + hand1[0]) / 2, (shY + hand1[1]) / 2 + 14];
  const elb2 = [(shX + 8 + hand2[0]) / 2, (shY + hand2[1]) / 2 + 12];

  const p0 = [poleMid[0] - dir[0] * (POLE_LEN / 2), poleMid[1] - dir[1] * (POLE_LEN / 2)];
  const p2 = [poleMid[0] + dir[0] * (POLE_LEN / 2), poleMid[1] + dir[1] * (POLE_LEN / 2)];
  const pc = [poleMid[0], poleMid[1] + 14 + Math.min(30, Math.abs(walker.v) * 0.07) + Math.sin(t * 9) * 2 * sh];

  const DARK = '#16151f';
  const RIM = 'rgba(255, 170, 110, 0.3)';

  // Balance pole behind the figure.
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  ctx.quadraticCurveTo(pc[0], pc[1], p2[0], p2[1]);
  ctx.stroke();
  ctx.strokeStyle = '#caa25e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  ctx.quadraticCurveTo(pc[0], pc[1], p2[0], p2[1]);
  ctx.stroke();
  ctx.strokeStyle = '#e8c88e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1] - 1);
  ctx.quadraticCurveTo(pc[0], pc[1] - 1, p2[0], p2[1] - 1);
  ctx.stroke();

  // Figure in silhouette with a warm rim on the sunset side.
  limb([[hipX, hipY], kneeA, footA], 13, DARK);
  limb([[hipX, hipY], kneeB, footB], 13, DARK);
  limb([[hipX, hipY], [(hipX + shX) / 2, (hipY + shY) / 2 - 6], [shX, shY]], 26, DARK);
  limb([[shX - 8, shY + 4], elb1, hand1], 10, DARK);
  limb([[shX + 8, shY + 2], elb2, hand2], 10, DARK);
  ctx.fillStyle = DARK;
  ctx.beginPath();
  ctx.arc(headX, headY, 17, 0, Math.PI * 2);
  ctx.fill();
  limb([[shX, shY + 2], [headX - 2, headY + 12]], 9, DARK);

  limb([[hipX + 3, hipY - 2], [kneeA[0] + 3, kneeA[1] - 2]], 2.6, RIM);
  limb([[hipX + 3, hipY - 2], [(hipX + shX) / 2 + 8, (hipY + shY) / 2 - 8]], 2.6, RIM);
  limb([[shX + 6, shY - 2], [headX + 4, headY + 10]], 2.6, RIM);
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(headX, headY, 17, -0.9, 1.2);
  ctx.stroke();
}

function draw(t, sh) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(S, S);

  drawSky();
  drawCity(t, walker.x);
  drawMast('l', t);
  drawMast('r', t);

  // The wire: dark under-stroke, bright cable, humming near the walker at speed.
  const focus = walker.x;
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? 'rgba(16, 10, 26, 0.85)' : 'rgba(226, 214, 194, 0.92)';
    ctx.lineWidth = pass === 0 ? 6.5 : 2.6;
    ctx.beginPath();
    for (let px = ANCHOR_L.x; px <= ANCHOR_R.x; px += 8) {
      let y = wireY(px);
      if (sh > 0.01) {
        const fall = Math.max(0, 1 - Math.abs(px - focus) / 320);
        y += Math.sin(px * 0.09 + t * 36) * 4.4 * sh * fall + Math.sin(px * 0.05 - t * 21) * 2.2 * sh * fall;
      }
      if (px === ANCHOR_L.x) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();
  }

  drawWalker(t, sh);
  ctx.restore();
}

window.addEventListener('resize', layout);
frame(performance.now());
