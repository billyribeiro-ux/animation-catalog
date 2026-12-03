/**
 * The waggle dance.
 *
 * On a pre-rendered honeycomb a forager traces the classic figure-eight: a straight waggle
 * run through the centre — its angle to vertical is the bearing to the flowers, shown live
 * on a sun compass dial — then a semicircular return loop, alternating sides. A fading trail
 * keeps the eight legible, followers cluster behind the dancer, and one departs along the
 * advertised bearing after each waggle run.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THETA_LIST = [-42, 24, 58, -14, 38]; // bearings advertised each cycle, deg from vertical
const RUN_T = 1.15;           // seconds per waggle run
const LOOP_T = 1.85;          // seconds per return loop
const WAGGLE_AMP = 3.2;       // px of the side-to-side shake
const WAGGLE_HZ = 17;         // shakes per second
const RUN_LEN = 88;           // px of the straight run
const SUN_AZ = -28;           // sun bearing drawn on the dial, deg
const FOLLOWERS = 7;          // bees in the audience
const TRAVELLERS = 4;         // scouts in flight along the bearing
const TRAIL_MAX = 180;        // trail points behind the dancer
// ---------------------------------------------------------------------------------------------

const CYCLE = 2 * (RUN_T + LOOP_T);
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readoutEl = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SOURCES = [
  ['hawthorn hedge', '1.2 km'],
  ['lime row', '800 m'],
  ['clover field', '1.9 km'],
  ['raspberry rows', '600 m'],
  ['wild cherry', '2.3 km'],
];

let W = 1;
let H = 1;
let comb = null;
let unit = 1;
let cx = 0;
let cy = 0;
const trail = new Float32Array(TRAIL_MAX * 2);
let trailHead = 0;
let trailLen = 0;
let prevX = 0;
let prevY = 0;
let heading = -Math.PI / 2;
let needle = 0;
let simT = 0;
let last = performance.now();
let lastCycle = -1;
let lastBoundary = -1;
let readoutCycle = -1;
const followers = [];
const travellers = [];
let departIdx = 0;

function makeRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexPath(g, x, y, r) {
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k;
    const vx = x + r * Math.cos(a);
    const vy = y + r * Math.sin(a);
    if (k === 0) g.moveTo(vx, vy);
    else g.lineTo(vx, vy);
  }
  g.closePath();
}

function renderComb(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * DPR);
  c.height = Math.round(h * DPR);
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const rand = makeRand(5);
  const r = 21 * unit;
  const stepX = r * 1.5;
  const stepY = r * Math.sqrt(3);
  const cols = Math.ceil(w / stepX) + 2;
  const rows = Math.ceil(h / stepY) + 2;
  const palette = ['#c98e3e', '#d29c4a', '#bf8436', '#d8a758', '#b57e31'];
  g.lineWidth = 1.2;
  for (let col = -1; col < cols; col++) {
    for (let row = -1; row < rows; row++) {
      const x = col * stepX;
      const y = row * stepY + (col % 2 ? stepY / 2 : 0);
      const v = rand();
      let fill = palette[Math.floor(v * palette.length)];
      let wall = 'rgba(58, 36, 14, 0.45)';
      if (v > 0.9) {
        fill = '#8a5f28';
        wall = 'rgba(46, 28, 10, 0.6)';
      }
      g.fillStyle = fill;
      hexPath(g, x, y, r * 0.94);
      g.fill();
      g.strokeStyle = wall;
      g.stroke();
      if (rand() < 0.06) {
        g.fillStyle = 'rgba(255, 236, 190, 0.5)';
        g.beginPath();
        g.arc(x - r * 0.2, y - r * 0.25, r * 0.22, 0.4, 2.2);
        g.fill();
      }
    }
  }
  const scrim = g.createLinearGradient(0, 0, w * 0.55, 0);
  scrim.addColorStop(0, 'rgba(26, 14, 5, 0.9)');
  scrim.addColorStop(1, 'rgba(26, 14, 5, 0)');
  g.fillStyle = scrim;
  g.fillRect(0, 0, w * 0.55, h);
  const edge = g.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  edge.addColorStop(0, 'rgba(20, 10, 3, 0)');
  edge.addColorStop(1, 'rgba(20, 10, 3, 0.55)');
  g.fillStyle = edge;
  g.fillRect(0, 0, w, h);
  // dance floor: a soft dark pool so the dancer reads against the comb
  const floor = g.createRadialGradient(cx, cy, 0, cx, cy, RUN_LEN * unit * 2.4);
  floor.addColorStop(0, 'rgba(24, 13, 4, 0.6)');
  floor.addColorStop(1, 'rgba(24, 13, 4, 0)');
  g.fillStyle = floor;
  g.fillRect(cx - RUN_LEN * unit * 2.4, cy - RUN_LEN * unit * 2.4, RUN_LEN * unit * 4.8, RUN_LEN * unit * 4.8);
  // Sun compass dial: static ring, ticks and sun; the needle is drawn live.
  const dcx = w - 128;
  const dcy = 128;
  const dr = 54 * unit;
  g.fillStyle = 'rgba(20, 10, 3, 0.4)';
  g.beginPath();
  g.arc(dcx, dcy, dr + 10, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(244, 231, 209, 0.55)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(dcx, dcy, dr, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(244, 231, 209, 0.4)';
  g.lineWidth = 1;
  for (let k = 0; k < 12; k++) {
    const a = (Math.PI / 6) * k;
    const inner = k % 3 === 0 ? dr - 9 : dr - 5;
    g.beginPath();
    g.moveTo(dcx + Math.sin(a) * inner, dcy - Math.cos(a) * inner);
    g.lineTo(dcx + Math.sin(a) * dr, dcy - Math.cos(a) * dr);
    g.stroke();
  }
  const sa = (SUN_AZ * Math.PI) / 180;
  const sx = dcx + Math.sin(sa) * (dr - 16);
  const sy = dcy - Math.cos(sa) * (dr - 16);
  g.strokeStyle = 'rgba(255, 210, 122, 0.75)';
  g.lineWidth = 1.2;
  for (let k = 0; k < 8; k++) {
    const a = (Math.PI / 4) * k;
    g.beginPath();
    g.moveTo(sx + Math.cos(a) * 5, sy + Math.sin(a) * 5);
    g.lineTo(sx + Math.cos(a) * 9, sy + Math.sin(a) * 9);
    g.stroke();
  }
  g.fillStyle = '#ffd27a';
  g.beginPath();
  g.arc(sx, sy, 4.5, 0, Math.PI * 2);
  g.fill();
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  cx = W * 0.62;
  cy = H * 0.44;
  comb = renderComb(W, H);
}

function thetaAt(cycleIdx) {
  const base = THETA_LIST[((cycleIdx % THETA_LIST.length) + THETA_LIST.length) % THETA_LIST.length];
  return base + Math.sin(cycleIdx * 1.7) * 4;
}

function dancerPos(tc, thetaDeg, out) {
  const th = (thetaDeg * Math.PI) / 180;
  const ux = Math.sin(th);
  const uy = -Math.cos(th);
  const px2 = Math.cos(th);
  const py2 = Math.sin(th);
  if (tc < RUN_T) {
    const tr = tc / RUN_T;
    const wag = Math.sin(tc * Math.PI * 2 * WAGGLE_HZ) * WAGGLE_AMP;
    out[0] = cx + ux * RUN_LEN * (tr - 0.5) * unit + px2 * wag;
    out[1] = cy + uy * RUN_LEN * (tr - 0.5) * unit + py2 * wag;
    return 0;
  }
  if (tc < RUN_T + LOOP_T) {
    const psi = ((tc - RUN_T) / LOOP_T) * Math.PI;
    out[0] = cx + (px2 * Math.sin(psi) + ux * Math.cos(psi)) * RUN_LEN * unit;
    out[1] = cy + (py2 * Math.sin(psi) + uy * Math.cos(psi)) * RUN_LEN * unit;
    return 1;
  }
  if (tc < 2 * RUN_T + LOOP_T) {
    const tr = (tc - RUN_T - LOOP_T) / RUN_T;
    const wag = Math.sin(tc * Math.PI * 2 * WAGGLE_HZ) * WAGGLE_AMP;
    out[0] = cx + ux * RUN_LEN * (tr - 0.5) * unit + px2 * wag;
    out[1] = cy + uy * RUN_LEN * (tr - 0.5) * unit + py2 * wag;
    return 0;
  }
  const psi = -((tc - 2 * RUN_T - LOOP_T) / LOOP_T) * Math.PI;
  out[0] = cx + (px2 * Math.sin(psi) + ux * Math.cos(psi)) * RUN_LEN * unit;
  out[1] = cy + (py2 * Math.sin(psi) + uy * Math.cos(psi)) * RUN_LEN * unit;
  return 1;
}

function drawBee(x, y, ang, s, bodyColor, now, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = alpha;
  const flick = 0.7 + 0.3 * Math.sin(now * 40 + x * 0.1);
  ctx.fillStyle = 'rgba(28, 14, 3, 0.5)';
  ctx.beginPath();
  ctx.ellipse(1.5 * s, 2.5 * s, 6.5 * s, 3.4 * s, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 205, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-1 * s, -3.4 * s, 4.6 * s, 1.9 * s * flick, -0.5, 0, Math.PI * 2);
  ctx.ellipse(-1 * s, 3.4 * s, 4.6 * s, 1.9 * s * flick, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(-2.5 * s, 0, 5.4 * s, 3.1 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(46, 26, 8, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-4.4 * s, 0, 1.2 * s, 2.9 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(-1.6 * s, 0, 1.2 * s, 3.05 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2410';
  ctx.beginPath();
  ctx.ellipse(2.6 * s, 0, 2.6 * s, 2.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(5.6 * s, 0, 1.9 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function followerSlot(i, out) {
  out[0] = cx + (i - (FOLLOWERS - 1) / 2) * 13 * unit;
  out[1] = cy + (30 + (i % 2) * 9) * unit;
}

function step(h, now) {
  const thDeg = thetaAt(Math.floor(simT / CYCLE));
  const target = (thDeg * Math.PI) / 180;
  needle += Math.max(-3, Math.min(3, Math.atan2(Math.sin(target - needle), Math.cos(target - needle)))) * Math.min(1, 5 * h);
  const slot = [0, 0];
  for (const f of followers) {
    if (f.mode === 0) {
      followerSlot(f.idx, slot);
      f.x += (slot[0] + Math.sin(now * 2.6 + f.idx * 2.1) * 2 - f.x) * Math.min(1, 4 * h);
      f.y += (slot[1] + Math.cos(now * 2.2 + f.idx * 1.3) * 2 - f.y) * Math.min(1, 4 * h);
      f.ang += Math.max(-3, Math.min(3, Math.atan2(Math.sin(-Math.PI / 2 - f.ang), Math.cos(-Math.PI / 2 - f.ang)))) * 3 * h;
    } else {
      f.p += h / 1.3;
      if (f.p >= 1) {
        f.mode = 0;
        followerSlot(f.idx, slot);
        f.x = slot[0];
        f.y = slot[1];
      } else {
        const e = 1 - (1 - f.p) ** 2;
        f.x += (f.sx + (slot[0] - f.sx) * e - f.x) * Math.min(1, 8 * h);
        f.y += (f.sy + (slot[1] - f.sy) * e - f.y) * Math.min(1, 8 * h);
        f.ang = Math.atan2(slot[1] - f.y, slot[0] - f.x);
      }
    }
  }
  for (const tv of travellers) {
    if (!tv.on) continue;
    tv.x += tv.vx * h;
    tv.y += tv.vy * h;
    const wob = Math.sin(now * 9 + tv.wob) * 30;
    tv.x += -tv.vy / 190 * wob * h;
    tv.y += tv.vx / 190 * wob * h;
    if (tv.x < -70 || tv.x > W + 70 || tv.y < -70 || tv.y > H + 70) tv.on = false;
  }
}

function departBee(thetaDeg) {
  const f = followers[departIdx % FOLLOWERS];
  departIdx++;
  followerSlot(f.idx, [0, 0]);
  const th = ((thetaDeg + (Math.random() - 0.5) * 14) * Math.PI) / 180;
  for (const tv of travellers) {
    if (!tv.on) {
      tv.on = true;
      tv.x = f.x;
      tv.y = f.y;
      tv.vx = Math.sin(th) * 190;
      tv.vy = -Math.cos(th) * 190;
      tv.wob = Math.random() * 6.28;
      break;
    }
  }
  f.mode = 1;
  f.p = 0;
  f.sx = cx + (Math.random() - 0.5) * 120;
  f.sy = H + 30;
  f.x = f.sx;
  f.y = f.sy;
}

function render(now) {
  ctx.drawImage(comb, 0, 0, W, H);
  const cycleIdx = Math.floor(simT / CYCLE);
  const tc = simT % CYCLE;
  const thetaDeg = thetaAt(cycleIdx);
  const pos = [0, 0];
  const seg = dancerPos(tc, thetaDeg, pos);
  const moved = Math.hypot(pos[0] - prevX, pos[1] - prevY);
  if (moved > 0.5) heading = Math.atan2(pos[1] - prevY, pos[0] - prevX);
  prevX = pos[0];
  prevY = pos[1];
  // Departures at the end of each waggle run.
  const boundary = tc < RUN_T ? -1 : tc < 2 * RUN_T + LOOP_T ? 0 : 1;
  if (lastBoundary !== -1 && boundary > lastBoundary && cycleIdx === Math.floor((simT - 0.001) / CYCLE)) departBee(thetaDeg);
  if (boundary === 1 && lastBoundary === -1 && cycleIdx > 0) departBee(thetaDeg);
  lastBoundary = boundary;
  // Fading trail of the figure-eight.
  trail[trailHead * 2] = pos[0];
  trail[trailHead * 2 + 1] = pos[1];
  trailHead = (trailHead + 1) % TRAIL_MAX;
  if (trailLen < TRAIL_MAX) trailLen++;
  ctx.lineCap = 'round';
  const half = Math.floor(trailLen / 2);
  const passes = [[trailLen - 1, 0.12], [half, 0.45]];
  for (const [kStart, alpha] of passes) {
    ctx.strokeStyle = `rgba(255, 233, 180, ${alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = kStart; k >= 0; k--) {
      const idx = (trailHead - 1 - k + TRAIL_MAX * 2) % TRAIL_MAX;
      const x = trail[idx * 2];
      const y = trail[idx * 2 + 1];
      if (k === kStart) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Bright dashed track along the waggle run while it happens.
  if (seg === 0) {
    const th = (thetaDeg * Math.PI) / 180;
    ctx.setLineDash([4, 7]);
    ctx.strokeStyle = 'rgba(255, 214, 140, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - Math.sin(th) * RUN_LEN * 0.5 * unit, cy + Math.cos(th) * RUN_LEN * 0.5 * unit);
    ctx.lineTo(cx + Math.sin(th) * RUN_LEN * 0.5 * unit, cy - Math.cos(th) * RUN_LEN * 0.5 * unit);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let k = -1; k <= 1; k++) {
      drawBee(pos[0] + Math.cos(th) * k * 3.5, pos[1] + Math.sin(th) * k * 3.5, heading, 1.5, '#ffce74', now, 0.35);
    }
  }
  // Followers and travellers.
  for (const f of followers) {
    if (f.mode === 1 && f.p < 0.25) continue;
    drawBee(f.x, f.y, f.ang + Math.sin(now * 3 + f.idx) * 0.2, 0.95, '#c8893a', now, 0.95);
  }
  for (const tv of travellers) {
    if (!tv.on) continue;
    const va = Math.atan2(tv.vy, tv.vx);
    ctx.strokeStyle = 'rgba(232, 169, 79, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tv.x - Math.cos(va) * 18, tv.y - Math.sin(va) * 18);
    ctx.lineTo(tv.x - Math.cos(va) * 6, tv.y - Math.sin(va) * 6);
    ctx.stroke();
    drawBee(tv.x, tv.y, va, 0.8, '#e8a94f', now, 0.95);
  }
  drawBee(pos[0], pos[1], heading, 1.5, '#ffce74', now, 1);
  // Compass needle.
  const dcx = W - 128;
  const dcy = 128;
  const dr = 54 * unit;
  ctx.strokeStyle = '#ffcf6b';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(dcx - Math.sin(needle) * 12, dcy + Math.cos(needle) * 12);
  ctx.lineTo(dcx + Math.sin(needle) * (dr - 12), dcy - Math.cos(needle) * (dr - 12));
  ctx.stroke();
  ctx.fillStyle = '#ffcf6b';
  ctx.beginPath();
  ctx.arc(dcx, dcy, 3, 0, Math.PI * 2);
  ctx.fill();
  if (readoutCycle !== cycleIdx) {
    readoutCycle = cycleIdx;
    const src = SOURCES[((cycleIdx % SOURCES.length) + SOURCES.length) % SOURCES.length];
    const b = Math.round(((thetaDeg % 360) + 360) % 360);
    readoutEl.textContent = `bearing ${String(b).padStart(3, '0')}° · ${src[1]} · ${src[0]}`;
  }
}

function frame(now) {
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  simT += dt;
  step(dt, now / 1000);
  render(now / 1000);
  requestAnimationFrame(frame);
}

for (let i = 0; i < FOLLOWERS; i++) {
  followers.push({ idx: i, mode: 0, p: 0, x: 0, y: 0, sx: 0, sy: 0, ang: -Math.PI / 2 });
}
for (let i = 0; i < TRAVELLERS; i++) {
  travellers.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, wob: 0 });
}

new ResizeObserver(layout).observe(hero);
layout();
needle = (thetaAt(0) * Math.PI) / 180;
requestAnimationFrame(frame);
