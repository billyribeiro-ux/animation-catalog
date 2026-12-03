/**
 * Grand Prix Top-Down Racing: five cars race along a closed Catmull-Rom track spline with
 * curvature-based corner braking, lateral drift slip angles, rear-tire skid marks,
 * aerodynamic slipstream drafting ribbons and live lap order telemetry.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_WIDTH = 72; // px asphalt width at 720px reference height
const BASE_SPEED = 240; // px/s straight-line target speed
const CORNER_BRAKE = 0.44; // max speed reduction on tight hairpins
const DRIFT_GAIN = 2.6; // yaw slip-angle multiplier proportional to corner curvature
const SLIPSTREAM_RANGE = 128; // px trailing distance that triggers aerodynamic tow
const SLIPSTREAM_BOOST = 1.24; // speed multiplier while drafting in another car's wake
const TOTAL_LAPS = 12; // race lap counter target
const WARMUP_SECONDS = 4.2; // seconds pre-simulated so pack battles & skid marks are active
// ---------------------------------------------------------------------------------------------

// Normalized control points framing a technical Grand Prix circuit across the right/center stage.
const TRACK_POINTS = [
  [0.44, 0.21],
  [0.64, 0.14],
  [0.85, 0.19],
  [0.92, 0.38],
  [0.81, 0.52],
  [0.89, 0.72],
  [0.74, 0.86],
  [0.54, 0.82],
  [0.43, 0.66],
  [0.33, 0.49],
];

const CAR_SPECS = [
  { code: 'VER', color: '#ef4444', trim: '#fde047', pace: 1.03, laneBase: -0.24, startS: 0.08 },
  { code: 'NOR', color: '#f97316', trim: '#111827', pace: 1.015, laneBase: 0.22, startS: 0.03 },
  { code: 'LEC', color: '#eab308', trim: '#1f2937', pace: 1.0, laneBase: -0.1, startS: 0.96 },
  { code: 'RUS', color: '#22d3ee', trim: '#0f172a', pace: 0.992, laneBase: 0.28, startS: 0.89 },
  { code: 'ALO', color: '#34d399', trim: '#064e3b', pace: 0.985, laneBase: -0.3, startS: 0.82 },
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lapEl = document.querySelector('[data-lap]');
const rowsEl = document.querySelector('[data-rows]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const trackBuffer = document.createElement('canvas');
const tctx = trackBuffer.getContext('2d');

let width = 1280;
let height = 720;
let scale = 1;
let samples = [];
let trackLength = 1;
let cars = [];
let skids = [];
let ribbons = [];
let simTime = 0;
let lastMs = 0;
let initialized = false;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSpline() {
  const pts = TRACK_POINTS.map(([nx, ny]) => [nx * width, ny * height]);
  const n = pts.length;
  const raw = [];
  const subs = 32;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < subs; j++) {
      raw.push(catmullRom(p0, p1, p2, p3, j / subs));
    }
  }

  // Compute cumulative arc length and uniform resampling.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  trackLength = cum[raw.length];
  const count = 320;
  samples = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const target = (i / count) * trackLength;
    while (cursor < raw.length - 1 && cum[cursor + 1] < target) cursor++;
    const segLen = Math.max(0.0001, cum[cursor + 1] - cum[cursor]);
    const f = (target - cum[cursor]) / segLen;
    const a = raw[cursor];
    const b = raw[(cursor + 1) % raw.length];
    samples.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, tx: 1, ty: 0, nx: 0, ny: 1, curv: 0 });
  }

  for (let i = 0; i < count; i++) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.max(0.0001, Math.hypot(dx, dy));
    samples[i].tx = dx / len;
    samples[i].ty = dy / len;
    samples[i].nx = -samples[i].ty;
    samples[i].ny = samples[i].tx;
  }

  for (let i = 0; i < count; i++) {
    const prev = samples[(i - 4 + count) % count];
    const next = samples[(i + 4) % count];
    const cross = prev.tx * next.ty - prev.ty * next.tx;
    const dot = Math.max(-1, Math.min(1, prev.tx * next.tx + prev.ty * next.ty));
    samples[i].curv = Math.atan2(cross, dot);
  }
}

function sampleAt(s) {
  const wrapped = ((s % trackLength) + trackLength) % trackLength;
  const fIdx = (wrapped / trackLength) * samples.length;
  const i0 = Math.floor(fIdx) % samples.length;
  const i1 = (i0 + 1) % samples.length;
  const t = fIdx - Math.floor(fIdx);
  const a = samples[i0];
  const b = samples[i1];
  const tx = a.tx + (b.tx - a.tx) * t;
  const ty = a.ty + (b.ty - a.ty) * t;
  const len = Math.max(0.0001, Math.hypot(tx, ty));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    tx: tx / len,
    ty: ty / len,
    nx: -ty / len,
    ny: tx / len,
    curv: a.curv + (b.curv - a.curv) * t,
  };
}

function renderStaticTrack() {
  trackBuffer.width = Math.round(width * DPR);
  trackBuffer.height = Math.round(height * DPR);
  tctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Subtle dark slate turf backdrop with architectural topographic grid
  const bg = tctx.createRadialGradient(width * 0.62, height * 0.5, 40, width * 0.62, height * 0.5, Math.max(width, height) * 0.72);
  bg.addColorStop(0, '#131d25');
  bg.addColorStop(1, '#0b1016');
  tctx.fillStyle = bg;
  tctx.fillRect(0, 0, width, height);

  tctx.strokeStyle = 'rgba(148, 179, 204, 0.045)';
  tctx.lineWidth = 1;
  const step = Math.round(48 * scale);
  tctx.beginPath();
  for (let gx = 0; gx < width; gx += step) {
    tctx.moveTo(gx, 0);
    tctx.lineTo(gx, height);
  }
  for (let gy = 0; gy < height; gy += step) {
    tctx.moveTo(0, gy);
    tctx.lineTo(width, gy);
  }
  tctx.stroke();

  const tw = TRACK_WIDTH * scale;
  const traceLoop = () => {
    tctx.beginPath();
    tctx.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i++) tctx.lineTo(samples[i].x, samples[i].y);
    tctx.closePath();
  };

  tctx.lineJoin = 'round';
  tctx.lineCap = 'round';

  // Run-off apron shadow
  traceLoop();
  tctx.strokeStyle = 'rgba(26, 46, 58, 0.62)';
  tctx.lineWidth = tw + 38 * scale;
  tctx.stroke();

  // Outer barrier border
  traceLoop();
  tctx.strokeStyle = '#334155';
  tctx.lineWidth = tw + 12 * scale;
  tctx.stroke();

  // Red & white apex curbs along high-curvature corners
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i];
    if (Math.abs(p.curv) < 0.15) continue;
    const side = p.curv > 0 ? 1 : -1;
    const next = samples[(i + 1) % samples.length];
    const off = side * (tw * 0.5 + 2.5 * scale);
    tctx.strokeStyle = Math.floor(i / 2) % 2 === 0 ? '#e11d48' : '#f1f5f9';
    tctx.lineWidth = 6 * scale;
    tctx.beginPath();
    tctx.moveTo(p.x + p.nx * off, p.y + p.ny * off);
    tctx.lineTo(next.x + next.nx * off, next.y + next.ny * off);
    tctx.stroke();
  }

  // Main asphalt road surface
  traceLoop();
  tctx.strokeStyle = '#1e2631';
  tctx.lineWidth = tw;
  tctx.stroke();

  // Subtle dark rubber racing groove
  traceLoop();
  tctx.strokeStyle = '#161d26';
  tctx.lineWidth = tw * 0.42;
  tctx.stroke();

  // Crisp track edge white lines
  for (const side of [-1, 1]) {
    tctx.beginPath();
    for (let i = 0; i <= samples.length; i++) {
      const p = samples[i % samples.length];
      const ex = p.x + p.nx * side * (tw * 0.47);
      const ey = p.y + p.ny * side * (tw * 0.47);
      if (i === 0) tctx.moveTo(ex, ey);
      else tctx.lineTo(ex, ey);
    }
    tctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
    tctx.lineWidth = Math.max(1, 1.4 * scale);
    tctx.stroke();
  }

  // Center dashed guide line
  tctx.save();
  traceLoop();
  tctx.setLineDash([12 * scale, 16 * scale]);
  tctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  tctx.lineWidth = 1.2 * scale;
  tctx.stroke();
  tctx.restore();

  // Checkered start/finish line at sample 0
  const sf = samples[0];
  const sfAngle = Math.atan2(sf.ty, sf.tx);
  tctx.save();
  tctx.translate(sf.x, sf.y);
  tctx.rotate(sfAngle);
  const cols = 2;
  const rows = 8;
  const cellW = 7 * scale;
  const cellH = (tw * 0.92) / rows;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      tctx.fillStyle = (c + r) % 2 === 0 ? '#f8fafc' : '#0f172a';
      tctx.fillRect(-cellW + c * cellW, -tw * 0.46 + r * cellH, cellW, cellH);
    }
  }
  tctx.restore();
}

function resetRace() {
  simTime = 0;
  skids = [];
  ribbons = [];
  cars = CAR_SPECS.map((spec, idx) => ({
    ...spec,
    id: idx,
    s: spec.startS * trackLength,
    totalS: spec.startS * trackLength,
    lap: 1,
    lane: spec.laneBase,
    laneTarget: spec.laneBase,
    speed: BASE_SPEED * scale * spec.pace,
    drift: 0,
    draft: 0,
    x: 0,
    y: 0,
    angle: 0,
  }));
  const steps = Math.round(WARMUP_SECONDS * 60);
  for (let i = 0; i < steps; i++) step(1 / 60);
}

function step(dt) {
  simTime += dt;
  const tw = TRACK_WIDTH * scale;
  const slipRange = SLIPSTREAM_RANGE * scale;

  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    const here = sampleAt(car.s);
    const ahead = sampleAt(car.s + 68 * scale);
    const cornerMag = Math.min(1, Math.abs(ahead.curv) * 1.45);

    // Detect if drafting behind another car within slipstream range & similar lane.
    let draftAmount = 0;
    let blockedAhead = false;
    for (let j = 0; j < cars.length; j++) {
      if (i === j) continue;
      const other = cars[j];
      const ds = ((other.s - car.s) % trackLength + trackLength) % trackLength;
      if (ds > 24 * scale && ds < slipRange) {
        const laneDiff = Math.abs(other.lane - car.lane);
        if (laneDiff < 0.36) {
          const strength = (1 - ds / slipRange) * (1 - laneDiff / 0.36);
          if (strength > draftAmount) draftAmount = strength;
          if (ds < 58 * scale) blockedAhead = true;
        }
      }
    }

    car.draft += (draftAmount - car.draft) * Math.min(1, dt * 7);

    // Pick apex line in corners, or swing out to overtake when drafting closely.
    const apexLane = Math.max(-0.34, Math.min(0.34, Math.sign(ahead.curv) * cornerMag * 0.34));
    const wave = Math.sin(simTime * 0.8 + car.id * 1.9) * 0.1;
    let desiredLane = car.laneBase * 0.45 + apexLane * 0.65 + wave;
    if (blockedAhead) desiredLane = car.lane > 0 ? -0.32 : 0.32;
    car.laneTarget = Math.max(-0.36, Math.min(0.36, desiredLane));
    car.lane += (car.laneTarget - car.lane) * Math.min(1, dt * 3.4);

    // Target velocity: corner braking + aerodynamic slipstream tow boost.
    const baseV = BASE_SPEED * scale * car.pace * (1 + 0.04 * Math.sin(simTime * 0.6 + car.id * 2.1));
    const cornerFactor = 1 - CORNER_BRAKE * cornerMag;
    const draftFactor = 1 + (SLIPSTREAM_BOOST - 1) * car.draft;
    const targetSpeed = baseV * cornerFactor * draftFactor;
    car.speed += (targetSpeed - car.speed) * Math.min(1, dt * 4.5);

    const dsMove = car.speed * dt;
    const prevLapIdx = Math.floor(car.totalS / trackLength);
    car.s = (car.s + dsMove) % trackLength;
    car.totalS += dsMove;
    const newLapIdx = Math.floor(car.totalS / trackLength);
    if (newLapIdx > prevLapIdx) {
      car.lap = (car.lap % TOTAL_LAPS) + 1;
    }

    // Drift yaw slip angle driven by local curvature and speed.
    const targetDrift = Math.max(-0.46, Math.min(0.46, here.curv * DRIFT_GAIN * (car.speed / (BASE_SPEED * scale))));
    car.drift += (targetDrift - car.drift) * Math.min(1, dt * 9);

    const pos = sampleAt(car.s);
    car.x = pos.x + pos.nx * car.lane * tw;
    car.y = pos.y + pos.ny * car.lane * tw;
    car.angle = Math.atan2(pos.ty, pos.tx) + car.drift;

    // Emit rear-tire rubber marks when drifting through corners.
    if (Math.abs(car.drift) > 0.14) {
      const cos = Math.cos(car.angle);
      const sin = Math.sin(car.angle);
      const rx = -10 * scale;
      for (const wy of [-5.5 * scale, 5.5 * scale]) {
        skids.push({
          x: car.x + cos * rx - sin * wy,
          y: car.y + sin * rx + cos * wy,
          alpha: Math.min(0.42, Math.abs(car.drift) * 0.9),
        });
      }
      if (skids.length > 520) skids.splice(0, skids.length - 520);
    }

    // Emit translucent slipstream wake streaks when drafting.
    if (car.draft > 0.18) {
      const cos = Math.cos(car.angle);
      const sin = Math.sin(car.angle);
      ribbons.push({
        x: car.x + cos * 14 * scale,
        y: car.y + sin * 14 * scale,
        vx: -cos * 55 * scale,
        vy: -sin * 55 * scale,
        angle: car.angle,
        alpha: 0.45 * car.draft,
        life: 0.36,
      });
      if (ribbons.length > 90) ribbons.shift();
    }
  }

  for (let i = ribbons.length - 1; i >= 0; i--) {
    const r = ribbons[i];
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.life -= dt;
    if (r.life <= 0) ribbons.splice(i, 1);
  }
}

function drawCar(car) {
  const s = scale;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-1 * s, 2.5 * s, 16 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Four open-wheel tires
  ctx.fillStyle = '#090c10';
  ctx.fillRect(-11 * s, -8.2 * s, 7 * s, 3.6 * s);
  ctx.fillRect(-11 * s, 4.6 * s, 7 * s, 3.6 * s);
  ctx.fillRect(5 * s, -7.8 * s, 6.5 * s, 3.3 * s);
  ctx.fillRect(5 * s, 4.5 * s, 6.5 * s, 3.3 * s);

  // Rear wing
  ctx.fillStyle = car.trim;
  ctx.fillRect(-14.5 * s, -6.8 * s, 3.5 * s, 13.6 * s);

  // Tapered chassis fuselage
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.moveTo(15.5 * s, 0);
  ctx.lineTo(7 * s, -4.4 * s);
  ctx.lineTo(-11 * s, -5.2 * s);
  ctx.lineTo(-13 * s, 0);
  ctx.lineTo(-11 * s, 5.2 * s);
  ctx.lineTo(7 * s, 4.4 * s);
  ctx.closePath();
  ctx.fill();

  // Front wing
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(11.5 * s, -7.2 * s, 3 * s, 14.4 * s);

  // Driver cockpit & helmet
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(-1.5 * s, 0, 4.2 * s, 2.3 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(-0.8 * s, 0, 1.9 * s, 0, Math.PI * 2);
  ctx.fill();

  // Active slipstream nose glow arc
  if (car.draft > 0.2) {
    ctx.strokeStyle = `rgba(94, 234, 212, ${car.draft * 0.85})`;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.arc(13 * s, 0, 9.5 * s, -0.75, 0.75);
    ctx.stroke();
  }

  ctx.restore();
}

function render() {
  ctx.drawImage(trackBuffer, 0, 0, width, height);

  // Tire skid marks on corner apexes
  ctx.fillStyle = '#090b0f';
  const skidR = Math.max(1.3, 2 * scale);
  for (let i = 0; i < skids.length; i++) {
    const sk = skids[i];
    ctx.globalAlpha = sk.alpha * (0.25 + 0.75 * (i / skids.length));
    ctx.fillRect(sk.x - skidR * 0.5, sk.y - skidR * 0.5, skidR, skidR);
  }
  ctx.globalAlpha = 1;

  // Slipstream aero ribbons
  for (let i = 0; i < ribbons.length; i++) {
    const r = ribbons[i];
    const cos = Math.cos(r.angle);
    const sin = Math.sin(r.angle);
    ctx.strokeStyle = `rgba(94, 234, 212, ${Math.max(0, r.alpha * (r.life / 0.36))})`;
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.moveTo(r.x - cos * 16 * scale, r.y - sin * 16 * scale);
    ctx.lineTo(r.x + cos * 6 * scale, r.y + sin * 6 * scale);
    ctx.stroke();
  }

  for (let i = 0; i < cars.length; i++) drawCar(cars[i]);

  // Update leaderboard HTML cleanly
  const ordered = [...cars].sort((a, b) => b.totalS - a.totalS);
  const leadLap = ordered[0].lap;
  lapEl.textContent = `LAP ${String(leadLap).padStart(2, '0')} / ${TOTAL_LAPS}`;
  let html = '';
  for (let i = 0; i < ordered.length; i++) {
    const c = ordered[i];
    const kmh = Math.round(145 + (c.speed / (BASE_SPEED * scale)) * 165);
    const tow = c.draft > 0.22 ? '<span class="draft">TOW</span>' : '<span class="draft"></span>';
    html += `<div class="row"><span class="pos">0${i + 1}</span><span class="swatch" style="background:${c.color}"></span><span>${c.code}</span>${tow}<span class="spd">${kmh}</span></div>`;
  }
  rowsEl.innerHTML = html;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  buildSpline();
  renderStaticTrack();
  if (!initialized) {
    initialized = true;
    resetRace();
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render();

function frame(now) {
  if (!lastMs) lastMs = now;
  const elapsed = Math.min(0.28, Math.max(0, (now - lastMs) / 1000));
  lastMs = now;
  let rem = elapsed;
  while (rem > 0.0005) {
    const dt = Math.min(1 / 60, rem);
    step(dt);
    rem -= dt;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
