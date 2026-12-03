/**
 * Ant tunnel network, dug live.
 *
 * A cross-section colony: workers dig branching galleries through the strata with a
 * down-then-outward bias, then haul the excavated soil back to the surface and pile it into
 * a spoil ring around the nest hole. Tunnels are stamped onto an offscreen ink layer that
 * accumulates, so all the history redraws for free. Every RESET_T seconds the plate fades
 * out and a fresh colony starts with a new seed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ANT_COUNT = 26;          // workers on the plate
const DIG_SPEED = 22;          // px/s while excavating
const HAUL_SPEED = 34;         // px/s while carrying soil to the surface
const LOAD_TIME = 2.2;         // s of digging before an ant hauls its load up
const BRANCH_CHANCE = 0.34;    // chance a finished dig segment turns into a branch
const CHAMBER_CHANCE = 0.1;    // chance a finished dig segment widens into a chamber
const RESET_T = 24;            // seconds per colony, then fade and reseed
const FADE_T = 0.8;            // seconds of cream fade at the reset
const WARMUP_DIG = 7;          // seconds of digging simulated before the page opens
const PX_PER_CM = 1.6;         // readout scale, px of tunnel per cm
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('.plate');
const canvas = document.querySelector('[data-canvas]');
const lenEl = document.querySelector('[data-len]');
const chamberEl = document.querySelector('[data-chambers]');
const spoilEl = document.querySelector('[data-spoil]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let SURF = 0;
let EX = 0;
let soil = null;
let ink = null;
let inkCtx = null;
let mound = new Float32Array(8);
let moundCols = 8;
let seed = 20240;
let cycle = 0;
let simT = 0;
let last = performance.now();
let lenPx = 0;
let chambers = 0;
let spoilG = 0;
let readoutAt = -1;
const ants = [];

function rand() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function angDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function steer(ant, target, k, h) {
  ant.a += Math.max(-3, Math.min(3, angDiff(target, ant.a))) * k * h;
}

function renderSoil(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * DPR);
  c.height = Math.round(h * DPR);
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#f2ecdf';
  g.fillRect(0, 0, w, SURF);
  const bands = [
    ['#4a3220', 0.14],
    ['#6b4a2c', 0.2],
    ['#96703f', 0.24],
    ['#7c5a39', 0.22],
    ['#5d452c', 1],
  ];
  let y = SURF;
  const depth = h - SURF;
  for (const [color, frac] of bands) {
    const bh = frac >= 1 ? h - y : depth * frac;
    g.fillStyle = color;
    g.fillRect(0, y, w, Math.ceil(bh) + 1);
    y += bh;
  }
  for (let i = 0; i < 1500; i++) {
    const sy = SURF + rand() * (h - SURF);
    g.fillStyle = rand() < 0.5 ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 240, 210, 0.12)';
    g.fillRect(rand() * w, sy, 2, 2);
  }
  for (let i = 0; i < 16; i++) {
    const sx = rand() * w;
    const sy = SURF + 20 + rand() * (h - SURF - 40);
    const r = 3 + rand() * 5;
    g.fillStyle = 'rgba(52, 36, 20, 0.5)';
    g.beginPath();
    g.ellipse(sx, sy, r, r * 0.72, rand() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(40, 26, 14, 0.5)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, SURF);
  g.lineTo(w, SURF);
  g.stroke();
  g.strokeStyle = 'rgba(84, 104, 58, 0.85)';
  g.lineWidth = 1.2;
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const gx = rand() * w;
    const gh = 5 + rand() * 9;
    g.beginPath();
    g.moveTo(gx, SURF + 1);
    g.quadraticCurveTo(gx + (rand() - 0.5) * 5, SURF - gh * 0.6, gx + (rand() - 0.5) * 9, SURF - gh);
    g.stroke();
  }
  return c;
}

function stamp(x, y, r, a) {
  inkCtx.globalAlpha = a;
  inkCtx.fillStyle = '#2b1a0e';
  inkCtx.beginPath();
  inkCtx.arc(x, y, r, 0, Math.PI * 2);
  inkCtx.fill();
  inkCtx.globalAlpha = 1;
}

function deposit() {
  let dxo = 0;
  do {
    dxo = (rand() - 0.5) * 150;
  } while (Math.abs(dxo) < 14);
  const cxl = Math.max(1, Math.min(moundCols - 2, Math.round((EX + dxo) / 4)));
  const amp = 5 + rand() * 6;
  for (let c = Math.max(0, cxl - 8); c <= Math.min(moundCols - 1, cxl + 8); c++) {
    const d = (c - cxl) * 4;
    mound[c] += amp * Math.exp(-((d / 26) ** 2));
  }
}

function resetColony() {
  seed = (20240 + cycle * 7919) | 0;
  soil = renderSoil(W, H);
  inkCtx.clearRect(0, 0, W, H);
  mound.fill(0);
  lenPx = 0;
  chambers = 0;
  spoilG = 0;
  ants.length = 0;
  for (let i = 0; i < ANT_COUNT; i++) {
    ants.push({
      x: EX + (rand() - 0.5) * 8,
      y: SURF + 8,
      a: Math.PI / 2 + (rand() - 0.5) * 0.4,
      st: 0,
      load: 0,
      timer: 0.4 + rand() * 1.2,
      acc: 0,
      side: (rand() < 0.5 ? -1 : 1) * (0.2 + rand() * 0.25),
      wob: rand() * 6.28,
    });
  }
  // warm start: pre-dig a starter network and put the workers at its ends, so the plate
  // opens on a live, spreading colony instead of a fresh hole
  if (W > 100) {
    const fronts = [];
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k - 1) * 0.45 + (rand() - 0.5) * 0.2;
      let x = EX;
      let y = SURF + 10;
      const len = 90 + rand() * 60;
      for (let d = 0; d < len; d += 2.2) {
        x += Math.cos(a) * 2.2;
        y += Math.sin(a) * 2.2;
        y = Math.min(H - 26, y);
        stamp(x, y, 3.2, 0.9);
      }
      lenPx += len;
      fronts.push({ x, y, a });
      for (let b = 0; b < 2; b++) {
        const ba = a + (b === 0 ? -1 : 1) * (0.7 + rand() * 0.5);
        let bx = x - Math.cos(a) * (0.3 + rand() * 0.4) * len;
        let by = y - Math.sin(a) * (0.3 + rand() * 0.4) * len;
        const bl = 50 + rand() * 60;
        for (let d = 0; d < bl; d += 2.2) {
          bx += Math.cos(ba) * 2.2;
          by += Math.sin(ba) * 2.2;
          stamp(bx, by, 3.2, 0.9);
        }
        lenPx += bl;
        fronts.push({ x: bx, y: by, a: ba });
      }
    }
    for (let i = 0; i < ants.length; i++) {
      const front = fronts[i % fronts.length];
      const ant = ants[i];
      ant.x = front.x + (rand() - 0.5) * 6;
      ant.y = front.y + (rand() - 0.5) * 6;
      ant.a = front.a + (rand() - 0.5) * 0.6;
      ant.load = 0.7 + rand() * 0.2; // first haul reaches the surface within seconds
      ant.timer = 0.6 + rand();
      ant.acc = 0;
    }
  }
}

function layout() {
  W = Math.max(1, plate.clientWidth);
  H = Math.max(1, plate.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  SURF = Math.round(H * 0.16);
  EX = Math.round(W * 0.44);
  moundCols = Math.max(8, Math.round(W / 4));
  mound = new Float32Array(moundCols);
  ink = document.createElement('canvas');
  ink.width = Math.round(W * DPR);
  ink.height = Math.round(H * DPR);
  inkCtx = ink.getContext('2d');
  inkCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  resetColony();
}

function step(h) {
  for (const ant of ants) {
    if (ant.st === 0) {
      const depthFrac = (ant.y - SURF) / Math.max(1, H - SURF);
      ant.a += (rand() - 0.5) * 3.2 * h;
      if (depthFrac < 0.1) steer(ant, Math.PI / 2, 4.5, h);
      else steer(ant, (ant.x < EX ? Math.PI : 0) + ant.side, 0.5, h);
      if (depthFrac > 0.78) steer(ant, ant.x < EX ? Math.PI - 0.5 : 0.5, 1.6, h);
      if (ant.y > H - 34) steer(ant, -Math.PI / 2, 3.0, h);
      if (ant.x < 46) steer(ant, 0, 3.0, h);
      if (ant.x > W - 46) steer(ant, Math.PI, 3.0, h);
      const stepLen = DIG_SPEED * h;
      ant.x += Math.cos(ant.a) * stepLen;
      ant.y += Math.sin(ant.a) * stepLen;
      ant.y = Math.min(H - 18, Math.max(SURF + 12, ant.y));
      ant.x = Math.max(24, Math.min(W - 24, ant.x));
      ant.acc += stepLen;
      lenPx += stepLen;
      while (ant.acc > 2.2) {
        ant.acc -= 2.2;
        stamp(ant.x, ant.y, 3.2, 0.9);
      }
      ant.load += h / LOAD_TIME;
      ant.timer -= h;
      if (ant.timer <= 0) {
        if (rand() < CHAMBER_CHANCE) {
          stamp(ant.x, ant.y, 9, 0.85);
          stamp(ant.x + 6, ant.y + 3, 6.5, 0.7);
          stamp(ant.x - 6, ant.y - 2, 6, 0.7);
          chambers++;
          ant.timer = 1.4 + rand() * 1.2;
        } else if (rand() < BRANCH_CHANCE) {
          ant.a += (rand() < 0.5 ? -1 : 1) * (0.9 + rand() * 0.9);
          ant.timer = 1.0 + rand() * 1.6;
        } else {
          ant.timer = 0.8 + rand() * 1.4;
        }
      }
      if (ant.load >= 1) ant.st = 1;
    } else if (ant.st === 1) {
      const ddx = EX - ant.x;
      const ddy = SURF + 4 - ant.y;
      const dist = Math.hypot(ddx, ddy);
      steer(ant, Math.atan2(ddy, ddx), 5.0, h);
      ant.a += Math.sin(simT * 7 + ant.wob) * 1.6 * h;
      const stepLen = HAUL_SPEED * h;
      ant.x += Math.cos(ant.a) * stepLen;
      ant.y += Math.sin(ant.a) * stepLen;
      ant.acc += stepLen;
      while (ant.acc > 4.5) {
        ant.acc -= 4.5;
        stamp(ant.x, ant.y, 2, 0.45);
      }
      if (dist < 12) {
        ant.st = 2;
      }
    } else {
      deposit();
      spoilG += 3.1;
      ant.load = 0;
      ant.st = 0;
      ant.a = Math.PI / 2 + (rand() - 0.5) * 0.5;
      ant.x = EX + (rand() - 0.5) * 8;
      ant.y = SURF + 10;
      ant.timer = 0.6 + rand();
      ant.acc = 0;
    }
  }
}

function drawMound() {
  ctx.beginPath();
  ctx.moveTo(0, SURF + 1);
  for (let c = 0; c < moundCols; c++) {
    const prev = c > 0 ? mound[c - 1] : 0;
    const next = c < moundCols - 1 ? mound[c + 1] : 0;
    const hgt = Math.min(38, prev * 0.27 + mound[c] * 0.46 + next * 0.27);
    ctx.lineTo(c * 4 + 2, SURF + 1 - hgt);
  }
  ctx.lineTo(W, SURF + 1);
  ctx.closePath();
  ctx.fillStyle = '#7a5634';
  ctx.fill();
  ctx.strokeStyle = 'rgba(46, 30, 16, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawEntrance() {
  ctx.fillStyle = '#241708';
  ctx.beginPath();
  ctx.ellipse(EX, SURF + 2, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(36, 23, 8, 0.35)';
  ctx.beginPath();
  ctx.ellipse(EX, SURF + 2, 14, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawAnt(ant) {
  ctx.save();
  ctx.translate(ant.x, ant.y);
  ctx.rotate(ant.a);
  ctx.strokeStyle = 'rgba(30, 18, 8, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(-2, 0);
    ctx.lineTo(-4, 4.4 * s);
    ctx.moveTo(0.6, 0);
    ctx.lineTo(2.6, 4.4 * s);
    ctx.moveTo(3.4, 0);
    ctx.lineTo(5.6, 4 * s);
  }
  ctx.stroke();
  ctx.fillStyle = '#2e1c0c';
  ctx.strokeStyle = 'rgba(244, 236, 223, 0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(-5, 0, 3.6, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-0.5, 0, 2.2, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(3.5, 0, 2, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30, 18, 8, 0.9)';
  ctx.beginPath();
  ctx.moveTo(5, -1);
  ctx.quadraticCurveTo(9, -4, 11, -3);
  ctx.moveTo(5, 1);
  ctx.quadraticCurveTo(9, 4, 11, 3);
  ctx.stroke();
  if (ant.load > 0.15) {
    ctx.fillStyle = '#8a6638';
    ctx.beginPath();
    ctx.arc(7.5, 0, 2 + ant.load * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render(t) {
  const tt = t % RESET_T;
  ctx.drawImage(soil, 0, 0, W, H);
  drawMound();
  drawEntrance();
  ctx.drawImage(ink, 0, 0, W, H);
  for (const ant of ants) drawAnt(ant);
  const endFade = tt > RESET_T - FADE_T ? (tt - (RESET_T - FADE_T)) / FADE_T : 0;
  const startFade = tt < FADE_T ? 1 - tt / FADE_T : 0;
  const fade = Math.max(endFade, startFade);
  if (fade > 0.001) {
    ctx.globalAlpha = Math.min(1, fade);
    ctx.fillStyle = '#f2ecdf';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  if (t * 1000 - readoutAt > 250) {
    readoutAt = t * 1000;
    lenEl.textContent = `${((lenPx / PX_PER_CM / 100)).toFixed(1)} m`;
    chamberEl.textContent = String(chambers);
    spoilEl.textContent = `${Math.round(spoilG)}`;
  }
}

function frame(now) {
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  const tPrev = simT % RESET_T;
  simT += dt;
  if (simT % RESET_T < tPrev) {
    cycle++;
    resetColony();
  }
  let acc = dt;
  while (acc > 1e-4) {
    const h = Math.min(1 / 30, acc);
    step(h);
    acc -= h;
  }
  render(simT);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(plate);
layout();
requestAnimationFrame(frame);
