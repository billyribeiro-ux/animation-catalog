/**
 * Signalized intersection, seen from above. A phase table cycles north-south
 * and east-west greens with amber and all-red clearance. Cars follow a simple
 * car-following rule: hold a gap to the leader and brake on a square-root curve
 * toward whatever is nearest — the car ahead or the stop line. The sim advances
 * in fixed wall-clock sub-steps so slow frames still move in real time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CRUISE = 128; // px/s free-flow speed
const ACCEL = 130; // px/s^2
const DECEL = 300; // px/s^2 comfortable braking
const CAR_LEN = 26;
const CAR_GAP = 16; // minimum space to the car ahead
const CARS_PER_APPROACH = 7;
const PHASES = [
  { name: 'North–South · green', axis: 'ns', light: 'green', dur: 4.6 },
  { name: 'North–South · amber', axis: 'ns', light: 'amber', dur: 1.1 },
  { name: 'All red · clearing', axis: 'none', light: 'red', dur: 0.9 },
  { name: 'East–West · green', axis: 'ew', light: 'green', dur: 4.6 },
  { name: 'East–West · amber', axis: 'ew', light: 'amber', dur: 1.1 },
  { name: 'All red · clearing', axis: 'none', light: 'red', dur: 0.9 },
];
const CAR_COLORS = ['#b8433a', '#3e6fb0', '#c2c8ce', '#d9a13c', '#5b8a66', '#7a4f8e', '#39424e'];
const DT = 1 / 60;
const MAX_STEPS = 12;
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const countEl = document.querySelector('[data-count]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let roadW = 0;
let roadH = 0;
let backdrop = null;
const approaches = [];
let simT = 0;
let acc = 0;
let lastNow = performance.now();

let seed = 71;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const CYCLE_TOTAL = PHASES.reduce((sum, p) => sum + p.dur, 0);

function phaseAt(t) {
  let u = t % CYCLE_TOTAL;
  for (const seg of PHASES) {
    if (u < seg.dur) return { seg, left: seg.dur - u };
    u -= seg.dur;
  }
  return { seg: PHASES[0], left: PHASES[0].dur };
}

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W / 2;
  cy = H / 2;
  roadW = Math.max(130, Math.min(200, W * 0.2));
  roadH = Math.max(130, Math.min(210, H * 0.32));
  simT = 0;

  approaches.length = 0;
  const laneW = roadW / 4;
  const laneH = roadH / 4;
  const defs = [
    { ax: 'ew', ux: 1, uy: 0, ex: -50, ey: cy + laneH, rot: 0, hx: cx - roadW / 2 + 16, hy: cy + roadH / 2 + 10 },
    { ax: 'ew', ux: -1, uy: 0, ex: W + 50, ey: cy - laneH, rot: Math.PI, hx: cx + roadW / 2 - 29, hy: cy - roadH / 2 - 44 },
    { ax: 'ns', ux: 0, uy: 1, ex: cx - laneW, ey: -50, rot: Math.PI / 2, hx: cx - roadW / 2 - 29, hy: cy - roadH / 2 + 16 },
    { ax: 'ns', ux: 0, uy: -1, ex: cx + laneW, ey: H + 50, rot: -Math.PI / 2, hx: cx + roadW / 2 + 10, hy: cy + roadH / 2 - 50 },
  ];
  for (const d of defs) {
    let stopScreen;
    if (d.ax === 'ew') stopScreen = d.ux === 1 ? cx - roadW / 2 - 12 : cx + roadW / 2 + 12;
    else stopScreen = d.uy === 1 ? cy - roadH / 2 - 12 : cy + roadH / 2 + 12;
    const endScreen = d.ax === 'ew' ? (d.ux === 1 ? W + 70 : -70) : d.uy === 1 ? H + 70 : -70;
    const entry = d.ux ? d.ex : d.ey;
    const stopPos = Math.abs(stopScreen - entry);
    const exitPos = Math.abs(endScreen - entry);

    const cars = [];
    for (let i = 0; i < CARS_PER_APPROACH; i++) cars.push({ pos: 0, v: 0, color: CAR_COLORS[(i + (d.ux ? 0 : 3)) % CAR_COLORS.length] });
    const flowing = d.ax === 'ns';
    for (let i = 0; i < cars.length; i++) {
      if (flowing && i < 2) {
        cars[i].pos = stopPos + 50 + i * 115;
        cars[i].v = CRUISE * 0.75;
      } else {
        cars[i].pos = stopPos - 24 - (i - (flowing ? 2 : 0)) * (CAR_LEN + CAR_GAP + 14) - rand() * 20;
      }
    }
    approaches.push({ ...d, stopPos, exitPos, cars });
  }

  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const b = backdrop.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  // city blocks
  b.fillStyle = '#ccd3bd';
  b.fillRect(0, 0, W, H);
  b.fillStyle = '#c2bdb0';
  for (const [qx, qy] of [[0, 0], [cx + roadW / 2, 0], [0, cy + roadH / 2], [cx + roadW / 2, cy + roadH / 2]]) {
    b.fillRect(qx + 24, qy + 24, Math.min(cx - roadW / 2, W) - 60, Math.min(cy - roadH / 2, H) - 60);
  }
  b.fillStyle = '#b3ada0';
  b.fillRect(W * 0.1, H * 0.12, W * 0.16, H * 0.14);
  b.fillRect(W * 0.62, H * 0.6, W * 0.2, H * 0.18);
  b.fillStyle = '#9cb98a';
  for (let i = 0; i < 14; i++) {
    b.beginPath();
    b.arc(rand() * W, rand() * H, 9 + rand() * 14, 0, Math.PI * 2);
    b.fill();
  }

  // roads
  b.fillStyle = '#3f444b';
  b.fillRect(0, cy - roadH / 2, W, roadH);
  b.fillRect(cx - roadW / 2, 0, roadW, H);
  b.fillStyle = '#8e948c';
  b.fillRect(0, cy - roadH / 2 - 3, W, 3);
  b.fillRect(0, cy + roadH / 2, W, 3);
  b.fillRect(cx - roadW / 2 - 3, 0, 3, H);
  b.fillRect(cx + roadW / 2, 0, 3, H);

  // lane dashes
  b.strokeStyle = 'rgba(232, 230, 218, 0.7)';
  b.lineWidth = 3;
  b.setLineDash([16, 14]);
  b.beginPath();
  b.moveTo(0, cy); b.lineTo(cx - roadW / 2 - 44, cy);
  b.moveTo(cx + roadW / 2 + 44, cy); b.lineTo(W, cy);
  b.moveTo(cx, 0); b.lineTo(cx, cy - roadH / 2 - 44);
  b.moveTo(cx, cy + roadH / 2 + 44); b.lineTo(cx, H);
  b.stroke();
  b.setLineDash([]);

  // stop lines
  b.fillStyle = 'rgba(240, 238, 228, 0.85)';
  b.fillRect(cx - roadW / 2 - 16, cy + 2, 5, roadH / 2 - 8);
  b.fillRect(cx + roadW / 2 + 11, cy - roadH / 2 + 6, 5, roadH / 2 - 8);
  b.fillRect(cx - roadW / 2 + 6, cy - roadH / 2 - 16, roadW / 2 - 8, 5);
  b.fillRect(cx + 2, cy + roadH / 2 + 11, roadW / 2 - 8, 5);

  // crosswalks
  b.fillStyle = 'rgba(240, 238, 228, 0.8)';
  for (let y = cy - roadH / 2 + 8; y < cy + roadH / 2 - 8; y += 14) {
    b.fillRect(cx - roadW / 2 - 40, y, 20, 7);
    b.fillRect(cx + roadW / 2 + 20, y, 20, 7);
  }
  for (let x = cx - roadW / 2 + 8; x < cx + roadW / 2 - 8; x += 14) {
    b.fillRect(x, cy - roadH / 2 - 40, 7, 20);
    b.fillRect(x, cy + roadH / 2 + 20, 7, 20);
  }
}

function step(dt) {
  simT += dt;
  const ph = phaseAt(simT);
  for (const ap of approaches) {
    const green = ph.seg.axis === ap.ax && ph.seg.light === 'green';
    const amber = ph.seg.axis === ap.ax && ph.seg.light === 'amber';
    const cars = ap.cars;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      let free = Infinity;
      if (i > 0) free = cars[i - 1].pos - CAR_LEN - CAR_GAP - car.pos;
      if (!green && car.pos < ap.stopPos && !(amber && ap.stopPos - car.pos > 44)) {
        free = Math.min(free, ap.stopPos - car.pos);
      }
      let vT = CRUISE;
      if (free < 150) vT = Math.min(vT, Math.sqrt(Math.max(0, free) * DECEL));
      const dv = vT - car.v;
      car.v = Math.max(0, car.v + Math.max(-DECEL * 1.5 * dt, Math.min(ACCEL * dt, dv)));
      car.pos += car.v * dt;
    }
    while (cars[0].pos > ap.exitPos) {
      const lead = cars.shift();
      const tail = cars[cars.length - 1];
      lead.pos = tail.pos - CAR_LEN - CAR_GAP - 30 - rand() * 70;
      lead.v = tail.v;
      cars.push(lead);
    }
  }
}

const glowGreen = (() => {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(65, 221, 112, 0.9)');
  gr.addColorStop(1, 'rgba(65, 221, 112, 0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return c;
})();
const glowAmber = (() => {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255, 176, 46, 0.9)');
  gr.addColorStop(1, 'rgba(255, 176, 46, 0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return c;
})();

let lastPhase = '';
let lastCount = '';

function draw() {
  ctx.drawImage(backdrop, 0, 0, W, H);
  const ph = phaseAt(simT);

  for (const ap of approaches) {
    for (const car of ap.cars) {
      const x = ap.ex + ap.ux * car.pos;
      const y = ap.ey + ap.uy * car.pos;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ap.rot);
      ctx.beginPath();
      ctx.roundRect(-CAR_LEN / 2, -6.5, CAR_LEN, 13, 4);
      ctx.fillStyle = car.color;
      ctx.fill();
      ctx.fillStyle = 'rgba(12, 16, 20, 0.55)';
      ctx.fillRect(-CAR_LEN * 0.18, -4.6, 4.5, 9.2);
      ctx.fillRect(-CAR_LEN * 0.46, -4.6, 3, 9.2);
      ctx.restore();
    }
  }

  for (const ap of approaches) {
    const on = ph.seg.axis === ap.ax ? (ph.seg.light === 'green' ? 2 : 1) : 0;
    ctx.beginPath();
    ctx.roundRect(ap.hx, ap.hy, 13, 34, 4);
    ctx.fillStyle = '#20242a';
    ctx.fill();
    const lampColors = ['#ff5147', '#ffb02e', '#41dd70'];
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(ap.hx + 6.5, ap.hy + 6 + i * 11, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = i === on ? lampColors[i] : 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
    }
    if (on > 0) {
      ctx.globalAlpha = 0.55;
      ctx.drawImage(on === 2 ? glowGreen : glowAmber, ap.hx - 10, ap.hy + 6 + on * 11 - 10, 33, 33);
      ctx.globalAlpha = 1;
    }
  }

  if (ph.seg.name !== lastPhase) {
    lastPhase = ph.seg.name;
    phaseEl.textContent = ph.seg.name;
  }
  const count = `${ph.left.toFixed(1)} s`;
  if (count !== lastCount) {
    lastCount = count;
    countEl.textContent = count;
  }
}

function render(now) {
  const dt = Math.min(0.25, (now - lastNow) / 1000);
  lastNow = now;
  acc += dt;
  let steps = 0;
  while (acc >= DT && steps < MAX_STEPS) {
    step(DT);
    acc -= DT;
    steps++;
  }
  if (steps === MAX_STEPS) acc = 0;
  draw();
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

build();
lastNow = performance.now();
render(lastNow);
new ResizeObserver(build).observe(hero);
requestAnimationFrame(frame);
