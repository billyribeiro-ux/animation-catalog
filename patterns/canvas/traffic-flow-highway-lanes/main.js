/**
 * Highway traffic flow. Every car runs the Intelligent-Driver Model against the car
 * ahead of it, decides to overtake when its gap closes, signals, and slides one lane
 * over; the whole bank wraps around a virtual loop. Physics advances in wall-clock
 * sub-steps so slow frames never let cars tunnel through each other.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CAR_COUNT = 14;
const DESIRED = [102, 128, 154]; // px/s desired speed per lane, slow lane first
const AMAX = 62;      // px/s^2 maximum acceleration
const BCOMF = 84;     // px/s^2 comfortable deceleration
const T_HEAD = 0.95;  // s desired time headway
const S_MIN = 15;     // px standstill gap
const CAR_LEN = 46;   // px bumper to bumper
const CHANGE_RATE = 1.6;  // lanes per second while sliding across
const CHECK_EVERY = 0.8;  // s between lane-change decisions per car
const COLORS = ['#e8e4dc', '#ff5a1f', '#7db4e8', '#ffd166', '#9ad06c', '#c8ced8', '#d988a8'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let roadTop = 0;
let roadBot = 0;
let laneH = 0;
let span = 1;
let inited = false;
let lastNow = 0;

const cars = [];
for (let i = 0; i < CAR_COUNT; i++) {
  cars.push({
    x: 0, v: 0, lane: i % 3, laneF: i % 3, changeTo: null,
    timer: 0.2 + (i % 5) * 0.13, cycle: 0, color: COLORS[i % COLORS.length], acc: 0,
  });
}
const laneCars = [[], [], []];

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  roadTop = H * 0.52;
  roadBot = H * 0.9;
  laneH = (roadBot - roadTop) / 3;
  span = W + 240;
  if (!inited) {
    inited = true;
    for (let i = 0; i < CAR_COUNT; i++) {
      cars[i].x = ((i + 0.3) / CAR_COUNT) * span;
      cars[i].v = DESIRED[i % 3] * 0.7;
    }
  }
}

const laneY = (lf) => roadTop + (lf + 0.5) * laneH;

// Nearest car ahead of `car` within a lane; gaps wrap across the loop seam.
function leaderIn(lane, car) {
  const list = laneCars[lane];
  let best = null;
  let bestGap = Infinity;
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (o === car) continue;
    let gap = o.x - car.x - CAR_LEN;
    if (gap < -CAR_LEN) gap += span;
    if (gap > 0 && gap < bestGap) { bestGap = gap; best = o; }
  }
  return { lead: best, gap: best === null ? span : bestGap };
}

function rearIn(lane, car) {
  const list = laneCars[lane];
  let best = null;
  let bestGap = Infinity;
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (o === car) continue;
    let gap = car.x - o.x - CAR_LEN;
    if (gap < -CAR_LEN) gap += span;
    if (gap > 0 && gap < bestGap) { bestGap = gap; best = o; }
  }
  return { car: best, gap: bestGap };
}

// IDM acceleration toward a leader.
function idm(car, lead, gap, v0) {
  const dv = lead ? car.v - lead.v : 0;
  const sStar = S_MIN + Math.max(0, car.v * T_HEAD + (car.v * dv) / (2 * Math.sqrt(AMAX * BCOMF)));
  const free = 1 - (car.v / v0) ** 4;
  const interact = lead ? (sStar / Math.max(gap, 1)) ** 2 : 0;
  return AMAX * (free - interact);
}

function step(dt) {
  for (let l = 0; l < 3; l++) laneCars[l].length = 0;
  for (let i = 0; i < CAR_COUNT; i++) laneCars[cars[i].lane].push(cars[i]);
  for (let l = 0; l < 3; l++) laneCars[l].sort((a, b) => a.x - b.x);

  for (let i = 0; i < CAR_COUNT; i++) {
    const car = cars[i];
    const found = leaderIn(car.lane, car);
    const v0 = DESIRED[car.lane];
    car.acc = idm(car, found.lead, found.gap, v0);

    // Abort an overtake if the target lane closed up while we were moving over.
    if (car.changeTo !== null && leaderIn(car.changeTo, car).gap < 30) car.changeTo = null;

    // Lane-change decision on a per-car timer.
    car.timer -= dt;
    if (car.timer <= 0 && car.changeTo === null) {
      car.timer = CHECK_EVERY * (0.7 + (i % 5) * 0.16);
      if (found.gap < car.v * 1.5 + 34 || car.v < v0 * 0.62) {
        const order = car.lane === 0 ? [1] : car.lane === 2 ? [1] : [2, 0];
        for (let oi = 0; oi < order.length; oi++) {
          const l2 = order[oi];
          const there = leaderIn(l2, car);
          const behind = rearIn(l2, car);
          if (there.gap > 42 + car.v * 0.45 && behind.gap > 40) {
            if (idm(car, there.lead, there.gap, DESIRED[l2]) > car.acc + 16) {
              car.changeTo = l2;
              break;
            }
          }
        }
      }
    }

    // Slide across, or ease back onto the lane centre.
    if (car.changeTo !== null) {
      const d = car.changeTo - car.laneF;
      const mv = Math.sign(d) * CHANGE_RATE * dt;
      if (Math.abs(d) <= Math.abs(mv)) {
        car.laneF = car.changeTo;
        car.lane = car.changeTo;
        car.changeTo = null;
      } else {
        car.laneF += mv;
      }
    } else {
      car.laneF += (car.lane - car.laneF) * Math.min(1, dt * 4);
    }

    car.v = Math.max(0, car.v + car.acc * dt);
    car.x += car.v * dt;
    if (car.x >= span) {
      car.x -= span;
      car.cycle++;
      car.v = DESIRED[car.lane] * 0.72;
    }
  }
}

function drawCar(car, t) {
  const x = car.x - 120;
  if (x < -90 || x > W + 90) return;
  const y = laneY(car.laneF);
  const cw = Math.min(laneH * 0.52, 30);
  const tilt = car.changeTo !== null ? (car.changeTo - car.laneF) * 0.22 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.roundRect(-CAR_LEN / 2 + 3, -cw / 2 + 5, CAR_LEN, cw, 7);
  ctx.fill();
  // body
  ctx.beginPath();
  ctx.roundRect(-CAR_LEN / 2, -cw / 2, CAR_LEN, cw, 7);
  ctx.fillStyle = car.color;
  ctx.fill();
  // windshield and roof
  ctx.fillStyle = 'rgba(16, 21, 28, 0.5)';
  ctx.beginPath();
  ctx.roundRect(CAR_LEN * 0.14, -cw * 0.34, CAR_LEN * 0.16, cw * 0.68, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(16, 21, 28, 0.18)';
  ctx.beginPath();
  ctx.roundRect(-CAR_LEN * 0.22, -cw * 0.36, CAR_LEN * 0.34, cw * 0.72, 3);
  ctx.fill();
  // headlights
  ctx.fillStyle = '#ffe9b0';
  ctx.fillRect(CAR_LEN / 2 - 3, -cw * 0.38, 3, 4);
  ctx.fillRect(CAR_LEN / 2 - 3, cw * 0.38 - 4, 3, 4);
  // tail / brake lights
  ctx.fillStyle = car.acc < -14 ? '#ff4040' : 'rgba(255, 90, 80, 0.85)';
  ctx.fillRect(-CAR_LEN / 2, -cw * 0.38, 3, 4);
  ctx.fillRect(-CAR_LEN / 2, cw * 0.38 - 4, 3, 4);
  // turn signal: a 1.8 s blink cycle so a captured frame always has a chance to catch it
  if (car.changeTo !== null && ((t + car.cycle * 0.37) % 1.8) < 0.95) {
    const sideY = car.changeTo < car.lane ? -cw / 2 + 2 : cw / 2 - 2;
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.arc(CAR_LEN * 0.3, sideY, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-CAR_LEN * 0.3, sideY, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.25, (nowMs - lastNow) / 1000 || 0.016);
  lastNow = nowMs;
  const steps = Math.min(8, Math.max(1, Math.ceil(dt / 0.033)));
  for (let s = 0; s < steps; s++) step(dt / steps);

  // Background and road
  ctx.fillStyle = '#10151c';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#212732';
  ctx.fillRect(-4, roadTop, W + 8, roadBot - roadTop);
  ctx.fillStyle = 'rgba(226, 232, 238, 0.6)';
  ctx.fillRect(0, roadTop + 2, W, 2);
  ctx.fillRect(0, roadBot - 4, W, 2);
  ctx.strokeStyle = 'rgba(226, 232, 238, 0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([30, 42]);
  for (let l = 1; l < 3; l++) {
    const y = roadTop + l * laneH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Overhead gantry with signs
  const gx = W * 0.62;
  ctx.fillStyle = '#2b323b';
  ctx.fillRect(gx - 6, roadTop - 122, 8, 132);
  ctx.fillRect(gx + 212, roadTop - 122, 8, 132);
  ctx.fillRect(gx - 10, roadTop - 132, 234, 10);
  ctx.fillStyle = '#1d4f3c';
  ctx.beginPath();
  ctx.roundRect(gx + 8, roadTop - 120, 96, 46, 4);
  ctx.roundRect(gx + 118, roadTop - 120, 96, 46, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#dff0e6';
  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('A12 WEST', gx + 56, roadTop - 102);
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('EXIT 24', gx + 166, roadTop - 106);
  ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('MERIDIAN DOCKS', gx + 166, roadTop - 90);

  // Stable cars first, cars mid-lane-change on top.
  for (let i = 0; i < CAR_COUNT; i++) if (cars[i].changeTo === null) drawCar(cars[i], t);
  for (let i = 0; i < CAR_COUNT; i++) if (cars[i].changeTo !== null) drawCar(cars[i], t);

  // Live flow readout
  let sum = 0;
  for (let i = 0; i < CAR_COUNT; i++) sum += cars[i].v;
  const avg = sum / CAR_COUNT;
  ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8b95a3';
  ctx.fillText(`MEAN ${Math.round(avg / 2.2)} KM/H   ·   FLOW ${Math.round(avg * 12)} VEH/H   ·   A12 WESTBOUND`, W - 48, roadTop - 36);
  ctx.textAlign = 'left';
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
