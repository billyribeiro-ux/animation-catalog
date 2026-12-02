/**
 * Traffic flow and jamming on a two-way city road network. Vehicles obey an Intelligent Driver
 * Model (IDM) car-following law along multi-lane avenues and cross-streets with phased traffic
 * signals, surging forward in emerald platoons on green corridors while red phases send glowing
 * crimson brake waves backward through queued lanes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LANE_SPACING = 96; // average world units per vehicle (controls overall network load)
const MAX_SPEED = 195; // free-flow cruising speed in world units per second
const MAX_ACCEL = 190; // brisk acceleration when a signal flips green
const COMF_DECEL = 185; // comfortable braking deceleration
const MIN_GAP = 10; // minimum bumper-to-bumper jam spacing
const CAR_LEN = 13; // vehicle length in world units
const SIGNAL_PERIOD = 4.6; // full red/green signal cycle duration in seconds
const WARMUP_SECONDS = 3.2; // seconds pre-run so platoons and queues exist on load
const FIXED_DT = 1 / 60;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const speedEl = document.querySelector('[data-speed]');
const jamEl = document.querySelector('[data-jam]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const WORLD_W = 900;
const WORLD_H = 640;
const ROAD_W = 30;
const LANE_OFF = 7.5;

const AVENUES_Y = [135, 320, 505];
const STREETS_X = [140, 365, 590, 795];

// Coordinated corridor timing: horizontal green-wave progression creates distinct open vs jammed streets
const intersections = [];
for (let r = 0; r < AVENUES_Y.length; r++) {
  for (let c = 0; c < STREETS_X.length; c++) {
    intersections.push({
      x: STREETS_X[c],
      y: AVENUES_Y[r],
      phaseOffset: ((r * 0.45 + c * 0.14) % 1) * SIGNAL_PERIOD,
    });
  }
}

const lanes = [];
for (let r = 0; r < AVENUES_Y.length; r++) {
  const y = AVENUES_Y[r];
  lanes.push({
    axis: 'h',
    dir: 1,
    fixed: y + LANE_OFF,
    len: WORLD_W,
    stops: STREETS_X.map((sx, c) => ({ pos: sx - ROAD_W * 0.62, inter: r * STREETS_X.length + c })),
  });
  lanes.push({
    axis: 'h',
    dir: -1,
    fixed: y - LANE_OFF,
    len: WORLD_W,
    stops: STREETS_X.map((sx, c) => ({ pos: sx + ROAD_W * 0.62, inter: r * STREETS_X.length + c })),
  });
}
for (let c = 0; c < STREETS_X.length; c++) {
  const x = STREETS_X[c];
  lanes.push({
    axis: 'v',
    dir: 1,
    fixed: x - LANE_OFF,
    len: WORLD_H,
    stops: AVENUES_Y.map((ay, r) => ({ pos: ay - ROAD_W * 0.62, inter: r * STREETS_X.length + c })),
  });
  lanes.push({
    axis: 'v',
    dir: -1,
    fixed: x + LANE_OFF,
    len: WORLD_H,
    stops: AVENUES_Y.map((ay, r) => ({ pos: ay + ROAD_W * 0.62, inter: r * STREETS_X.length + c })),
  });
}

let seed = 7331;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const toWorldAxis = (lane, s) => (lane.dir > 0 ? s : lane.len - s);
const toTravelPos = (lane, worldVal) => (lane.dir > 0 ? worldVal : lane.len - worldVal);

// Size each lane proportionally to its length so short cross-streets never lock into permanent gridlock
let totalCars = 0;
for (let l = 0; l < lanes.length; l++) {
  const ln = lanes[l];
  ln.travelStops = ln.stops
    .map((st) => ({ s: toTravelPos(ln, st.pos), inter: st.inter }))
    .sort((a, b) => a.s - b.s);
  ln.count = Math.max(5, Math.round(ln.len / LANE_SPACING));
  ln.offset = totalCars;
  totalCars += ln.count;
}

const carLane = new Uint8Array(totalCars);
const carPos = new Float32Array(totalCars);
const carVel = new Float32Array(totalCars);
const carMaxV = new Float32Array(totalCars);
const carBrake = new Float32Array(totalCars);

for (let l = 0; l < lanes.length; l++) {
  const ln = lanes[l];
  const spacing = ln.len / ln.count;
  for (let k = 0; k < ln.count; k++) {
    const id = ln.offset + k;
    carLane[id] = l;
    carPos[id] = (k * spacing + rand() * spacing * 0.42) % ln.len;
    carMaxV[id] = MAX_SPEED * (0.86 + rand() * 0.28);
    carVel[id] = carMaxV[id] * (0.55 + rand() * 0.45);
    carBrake[id] = 0;
  }
}

let simTime = 0;
let meanSpeedKmh = 42;
let jamRatio = 0.24;

function signalState(interIndex, axis) {
  const inter = intersections[interIndex];
  const cycle = ((simTime + inter.phaseOffset) % SIGNAL_PERIOD) / SIGNAL_PERIOD;
  const hActive = cycle < 0.5;
  const sub = hActive ? cycle / 0.5 : (cycle - 0.5) / 0.5;
  const isMyPhase = (axis === 'h' && hActive) || (axis === 'v' && !hActive);
  if (!isMyPhase) return 2; // red
  return sub > 0.85 ? 1 : 0; // amber then green
}

function step(dt) {
  simTime += dt;
  let speedSum = 0;
  let jammed = 0;

  for (let l = 0; l < lanes.length; l++) {
    const ln = lanes[l];
    const base = ln.offset;
    const count = ln.count;
    const L = ln.len;

    for (let k = 0; k < count; k++) {
      const i = base + k;
      const s = carPos[i];
      const v = carVel[i];
      const v0 = carMaxV[i];

      let leadGap = L;
      let leadVel = v0;
      for (let m = 0; m < count; m++) {
        if (m === k) continue;
        const j = base + m;
        let ds = carPos[j] - s;
        if (ds <= 0) ds += L;
        const gap = ds - CAR_LEN;
        if (gap < leadGap) {
          leadGap = gap;
          leadVel = carVel[j];
        }
      }

      // Treat red/amber stop lines ahead as virtual stopped vehicles (ignore once committed past line)
      for (let t = 0; t < ln.travelStops.length; t++) {
        const st = ln.travelStops[t];
        const sig = signalState(st.inter, ln.axis);
        if (sig === 0) continue;
        let distToLine = st.s - s - CAR_LEN * 0.5;
        if (distToLine < -L * 0.5) distToLine += L;
        if (distToLine > 2 && distToLine < leadGap) {
          if (sig === 2 || distToLine > 28) {
            leadGap = distToLine;
            leadVel = 0;
          }
        }
      }

      // IDM longitudinal dynamics with crisp acceleration out of stops
      const gap = Math.max(1.5, leadGap);
      const dv = v - leadVel;
      const desiredGap = MIN_GAP + v * 0.36 + (v * dv) / (2 * Math.sqrt(MAX_ACCEL * COMF_DECEL));
      const freeTerm = 1 - Math.pow(v / v0, 4);
      const intTerm = (desiredGap / gap) * (desiredGap / gap);
      let acc = MAX_ACCEL * (freeTerm - intTerm);
      acc = Math.max(-COMF_DECEL * 2.5, Math.min(MAX_ACCEL, acc));

      const nv = Math.max(0, Math.min(v0 * 1.04, v + acc * dt));
      carVel[i] = nv;
      carPos[i] = (s + nv * dt) % L;

      const braking = acc < -28 || nv < v0 * 0.25 ? 1 : nv < v0 * 0.58 ? 0.45 : 0;
      carBrake[i] += (braking - carBrake[i]) * Math.min(1, dt * 11);

      speedSum += nv;
      if (nv < v0 * 0.3) jammed++;
    }
  }

  meanSpeedKmh = Math.round((speedSum / totalCars / MAX_SPEED) * 64);
  jamRatio = jammed / totalCars;
}

const blocks = [];
const xs = [0, ...STREETS_X, WORLD_W];
const ys = [0, ...AVENUES_Y, WORLD_H];
for (let r = 0; r < ys.length - 1; r++) {
  for (let c = 0; c < xs.length - 1; c++) {
    const pad = ROAD_W * 0.5 + 10;
    const bx = xs[c] + (c === 0 ? 12 : pad);
    const by = ys[r] + (r === 0 ? 12 : pad);
    const bw = xs[c + 1] - (c === xs.length - 2 ? 12 : pad) - bx;
    const bh = ys[r + 1] - (r === ys.length - 2 ? 12 : pad) - by;
    if (bw > 24 && bh > 24) {
      blocks.push({ x: bx, y: by, w: bw, h: bh, inset: 8 + ((r + c) % 3) * 5 });
    }
  }
}

let width = 1;
let height = 1;
let mapX = 0;
let mapY = 0;
let mapScale = 1;
let leftVeil = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  const availX = side ? width * 0.30 : 0;
  const availW = width - availX;
  const availH = height;
  mapScale = Math.min(availW / WORLD_W, availH / WORLD_H) * 0.96;
  mapX = Math.round(availX + (availW - WORLD_W * mapScale) * 0.5);
  mapY = Math.round((availH - WORLD_H * mapScale) * 0.5);

  leftVeil = ctx.createLinearGradient(0, 0, width * 0.35, 0);
  leftVeil.addColorStop(0, 'rgba(11, 13, 18, 0.97)');
  leftVeil.addColorStop(0.75, 'rgba(11, 13, 18, 0.78)');
  leftVeil.addColorStop(1, 'rgba(11, 13, 18, 0)');
}

function draw() {
  ctx.fillStyle = '#0b0d12';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(mapX, mapY);
  ctx.scale(mapScale, mapScale);

  // Subtle dark urban block footprints
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    ctx.fillStyle = '#11151e';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = 'rgba(130, 148, 178, 0.1)';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    if (b.w > 70 && b.h > 70) {
      ctx.fillStyle = '#151a25';
      ctx.fillRect(b.x + b.inset, b.y + b.inset, b.w - b.inset * 2, b.h - b.inset * 2);
    }
  }

  // Asphalt roadbeds
  ctx.fillStyle = '#181c26';
  for (let r = 0; r < AVENUES_Y.length; r++) {
    ctx.fillRect(0, AVENUES_Y[r] - ROAD_W * 0.5, WORLD_W, ROAD_W);
  }
  for (let c = 0; c < STREETS_X.length; c++) {
    ctx.fillRect(STREETS_X[c] - ROAD_W * 0.5, 0, ROAD_W, WORLD_H);
  }

  // Centerline dividers
  ctx.strokeStyle = 'rgba(255, 198, 92, 0.2)';
  ctx.lineWidth = 1;
  ctx.setLineDash([8, 9]);
  ctx.beginPath();
  for (let r = 0; r < AVENUES_Y.length; r++) {
    ctx.moveTo(0, AVENUES_Y[r]);
    ctx.lineTo(WORLD_W, AVENUES_Y[r]);
  }
  for (let c = 0; c < STREETS_X.length; c++) {
    ctx.moveTo(STREETS_X[c], 0);
    ctx.lineTo(STREETS_X[c], WORLD_H);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Intersections and live signal bars
  for (let idx = 0; idx < intersections.length; idx++) {
    const inter = intersections[idx];
    const hSig = signalState(idx, 'h');
    const vSig = signalState(idx, 'v');
    const hCol = hSig === 0 ? '#38e296' : hSig === 1 ? '#ffbd59' : '#ff3b30';
    const vCol = vSig === 0 ? '#38e296' : vSig === 1 ? '#ffbd59' : '#ff3b30';

    ctx.fillStyle = '#1d2230';
    ctx.fillRect(inter.x - ROAD_W * 0.5, inter.y - ROAD_W * 0.5, ROAD_W, ROAD_W);

    const half = ROAD_W * 0.54;
    ctx.fillStyle = hCol;
    ctx.fillRect(inter.x - half - 3, inter.y + 1, 3, ROAD_W * 0.44);
    ctx.fillRect(inter.x + half, inter.y - ROAD_W * 0.45, 3, ROAD_W * 0.44);

    ctx.fillStyle = vCol;
    ctx.fillRect(inter.x - ROAD_W * 0.45, inter.y - half - 3, ROAD_W * 0.44, 3);
    ctx.fillRect(inter.x + 1, inter.y + half, ROAD_W * 0.44, 3);
  }

  // Vehicles: bright emerald cruising platoons with headlight cones vs crimson brake queues
  for (let i = 0; i < totalCars; i++) {
    const ln = lanes[carLane[i]];
    const axisPos = toWorldAxis(ln, carPos[i]);
    const x = ln.axis === 'h' ? axisPos : ln.fixed;
    const y = ln.axis === 'h' ? ln.fixed : axisPos;
    const brk = carBrake[i];
    const speedRatio = Math.min(1, carVel[i] / MAX_SPEED);

    const w = ln.axis === 'h' ? CAR_LEN : 5.8;
    const h = ln.axis === 'h' ? 5.8 : CAR_LEN;

    // Compact crimson brake-light aura on queued/decelerating cars
    if (brk > 0.35) {
      const tailX = ln.axis === 'h' ? x - ln.dir * w * 0.58 : x;
      const tailY = ln.axis === 'h' ? y : y - ln.dir * h * 0.58;
      ctx.fillStyle = `rgba(255, 52, 42, ${(brk * 0.32).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(tailX, tailY, 5.2 + brk * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Elongated warm headlight cone + speed streak on free-flowing cars
    if (speedRatio > 0.32) {
      const headX = ln.axis === 'h' ? x + ln.dir * w * 0.5 : x;
      const headY = ln.axis === 'h' ? y : y + ln.dir * h * 0.5;
      const beam = 12 + speedRatio * 20;
      ctx.fillStyle = `rgba(180, 255, 224, ${(0.08 + speedRatio * 0.16).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(headX, headY);
      if (ln.axis === 'h') {
        ctx.lineTo(headX + ln.dir * beam, headY - 4.4);
        ctx.lineTo(headX + ln.dir * beam, headY + 4.4);
      } else {
        ctx.lineTo(headX - 4.4, headY + ln.dir * beam);
        ctx.lineTo(headX + 4.4, headY + ln.dir * beam);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Crisp vehicle chassis color-coded by live speed state
    let fill = '#38e296';
    if (brk > 0.65) fill = '#ff4036';
    else if (brk > 0.3 || speedRatio < 0.52) fill = '#ffbd59';
    ctx.fillStyle = fill;
    ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);

    // Bright front headlamp bar
    ctx.fillStyle = 'rgba(255, 252, 238, 0.9)';
    if (ln.axis === 'h') {
      ctx.fillRect(x + ln.dir * (w * 0.42) - 0.8, y - h * 0.36, 1.8, h * 0.72);
    } else {
      ctx.fillRect(x - w * 0.36, y + ln.dir * (h * 0.42) - 0.8, w * 0.72, 1.8);
    }
  }

  ctx.restore();

  ctx.fillStyle = leftVeil;
  ctx.fillRect(0, 0, width * 0.37, height);

  speedEl.textContent = `${String(meanSpeedKmh).padStart(2, '0')} km/h`;
  jamEl.textContent = `${String(Math.round(jamRatio * 100)).padStart(2, '0')}%`;
}

for (let t = 0; t < WARMUP_SECONDS; t += FIXED_DT) step(FIXED_DT);

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastNow = performance.now();
let accumulator = 0;

function frame(now) {
  const realDt = Math.min(0.28, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  accumulator += realDt;
  let sub = 0;
  while (accumulator >= FIXED_DT && sub < 14) {
    step(FIXED_DT);
    accumulator -= FIXED_DT;
    sub++;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
