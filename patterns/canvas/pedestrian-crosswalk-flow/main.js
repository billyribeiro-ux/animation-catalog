/**
 * Pedestrian crosswalk, seen from above. A signal cycles walk, flashing
 * clearance and traffic green. Pedestrians gather at assigned curb slots, are
 * released as a platoon when walk turns on (each with a small start delay),
 * hurry through the flashing phase, then stroll away and circulate around to
 * wait again on the opposite side. Cars hold at the crossing while anyone may
 * be in it. Fixed wall-clock sub-steps keep the sim in real time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PED_COUNT = 26;
const WALK_TIME = 5.2;
const FLASH_TIME = 2.2;
const TRAFFIC_TIME = 7.5;
const PED_MIN = 58; // px/s slowest crossing speed
const PED_MAX = 86; // px/s fastest crossing speed
const CARS_PER_LANE = 3;
const CAR_CRUISE = 120;
const CAR_ACCEL = 120;
const CAR_DECEL = 260;
const CAR_LEN = 28;
const CAR_GAP = 18;
const PED_COLORS = ['#b8433a', '#3e6fb0', '#c2862c', '#5b8a66', '#7a4f8e', '#39424e', '#a85f7c', '#2e7f96'];
const DT = 1 / 60;
const MAX_STEPS = 12;
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const countEl = document.querySelector('[data-count]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PHASES = [
  { name: 'walk', label: 'Walk — cross now', dur: WALK_TIME },
  { name: 'flash', label: 'Flashing — finish up', dur: FLASH_TIME },
  { name: 'traffic', label: "Don't walk", dur: TRAFFIC_TIME },
];
const CYCLE_TOTAL = WALK_TIME + FLASH_TIME + TRAFFIC_TIME;

let W = 1;
let H = 1;
let unit = 1;
let cx = 0;
let sidH = 0;
let cw = 0;
let backdrop = null;
const peds = [];
const lanes = [];
const signalSpots = [];
let simT = 0;
let acc = 0;
let lastNow = performance.now();

let seed = 97;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function phaseAt(t) {
  let u = t % CYCLE_TOTAL;
  for (const seg of PHASES) {
    if (u < seg.dur) return { seg, left: seg.dur - u };
    u -= seg.dur;
  }
  return { seg: PHASES[0], left: WALK_TIME };
}

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.75, Math.min(1.3, W / 1280));
  cx = W * 0.54;
  sidH = H * 0.2;
  cw = Math.max(190, Math.min(320, W * 0.26));
  simT = 0;

  peds.length = 0;
  for (let i = 0; i < PED_COUNT; i++) {
    const side = i % 2;
    const row = Math.floor((i % 12) / 6);
    const slotX = cx - cw / 2 + 18 + ((i % 6) / 5) * (cw - 36);
    const curbY = side === 0 ? sidH - 14 - row * 15 : H - sidH + 14 + row * 15;
    const state = i < 12 ? 'wait' : i < 20 ? 'approach' : 'stroll';
    peds.push({
      side,
      dirn: side === 0 ? 1 : -1,
      slotX,
      x: state === 'approach' ? slotX + (rand() < 0.5 ? -1 : 1) * (80 + rand() * 160) : slotX,
      y: curbY,
      state,
      tState: rand() * 1.5,
      delay: rand() * 1.3,
      away: slotX < cx ? -1 : 1,
      spd: PED_MIN + rand() * (PED_MAX - PED_MIN),
      alpha: state === 'stroll' ? 1 : 1,
      seed: rand() * 9,
      color: PED_COLORS[i % PED_COLORS.length],
    });
  }

  lanes.length = 0;
  const laneDefs = [
    { y: sidH + (H - sidH * 2) * 0.3, dir: 1, ex: -50 },
    { y: sidH + (H - sidH * 2) * 0.7, dir: -1, ex: W + 50 },
  ];
  for (const d of laneDefs) {
    const stopX = d.dir === 1 ? cx - cw / 2 - 26 : cx + cw / 2 + 26;
    const endX = d.dir === 1 ? W + 70 : -70;
    const stopPos = Math.abs(stopX - d.ex);
    const exitPos = Math.abs(endX - d.ex);
    const cars = [];
    for (let i = 0; i < CARS_PER_LANE; i++) {
      cars.push({ pos: stopPos - 30 - i * (CAR_LEN + CAR_GAP + 20) - rand() * 16, v: 0, color: PED_COLORS[(i * 3 + 1) % PED_COLORS.length] });
    }
    lanes.push({ y: d.y, dir: d.dir, ex: d.ex, stopPos, exitPos, cars });
  }

  signalSpots.length = 0;
  signalSpots.push({ x: cx - cw / 2 - 46, y: sidH * 0.62 });
  signalSpots.push({ x: cx + cw / 2 + 46, y: H - sidH * 0.62 });

  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const b = backdrop.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  b.fillStyle = '#dbd4c5';
  b.fillRect(0, 0, W, H);
  b.strokeStyle = 'rgba(60, 52, 40, 0.12)';
  b.lineWidth = 1.5;
  for (let x = 60; x < W; x += 96) {
    b.beginPath();
    b.moveTo(x, 0); b.lineTo(x, sidH);
    b.moveTo(x, H - sidH); b.lineTo(x, H);
    b.stroke();
  }
  b.fillStyle = '#b9b2a2';
  b.fillRect(0, sidH - 5, W, 5);
  b.fillRect(0, H - sidH, W, 5);

  b.fillStyle = '#454a51';
  b.fillRect(0, sidH, W, H - sidH * 2);
  b.strokeStyle = 'rgba(216, 184, 74, 0.6)';
  b.lineWidth = 3;
  b.setLineDash([18, 16]);
  b.beginPath();
  b.moveTo(0, H / 2); b.lineTo(cx - cw / 2 - 34, H / 2);
  b.moveTo(cx + cw / 2 + 34, H / 2); b.lineTo(W, H / 2);
  b.stroke();
  b.setLineDash([]);

  b.fillStyle = 'rgba(240, 238, 228, 0.82)';
  for (let y = sidH + 7; y < H - sidH - 10; y += 15) {
    b.fillRect(cx - cw / 2 + 4, y, cw - 8, 8);
  }
  b.fillRect(cx - cw / 2 - 31, sidH + (H - sidH * 2) * 0.3 - 9, 5, 18);
  b.fillRect(cx + cw / 2 + 26, sidH + (H - sidH * 2) * 0.7 - 9, 5, 18);

  for (let i = 0; i < 8; i++) {
    const tx = (i + 0.7) * (W / 8.4);
    if (Math.abs(tx - cx) < cw / 2 + 60) continue;
    const ty = i % 2 ? sidH * 0.45 : H - sidH * 0.45;
    b.fillStyle = '#a4bd8c';
    b.beginPath();
    b.arc(tx, ty, 18 + ((i * 13) % 14), 0, Math.PI * 2);
    b.fill();
    b.fillStyle = '#7a6a4e';
    b.beginPath();
    b.arc(tx, ty, 3, 0, Math.PI * 2);
    b.fill();
  }
}

function step(dt) {
  simT += dt;
  const ph = phaseAt(simT);
  for (const p of peds) {
    p.tState += dt;
    if (p.state === 'wait') {
      p.x = p.slotX + Math.sin(simT * 0.7 + p.seed) * 3;
      if (ph.seg.name === 'walk' && p.tState > p.delay) p.state = 'cross';
    } else if (p.state === 'cross') {
      const hurry = ph.seg.name === 'flash' ? 1.3 : 1;
      p.y += p.dirn * p.spd * hurry * dt;
      p.x = p.slotX + Math.sin(p.y * 0.045 + p.seed) * 4;
      const far = p.dirn === 1 ? H - sidH + 16 : sidH - 16;
      if (p.dirn === 1 ? p.y >= far : p.y <= far) {
        p.state = 'stroll';
        p.tState = 0;
        p.alpha = 1;
      }
    } else if (p.state === 'stroll') {
      p.x += p.away * 42 * dt;
      p.alpha = Math.max(0, 1 - Math.max(0, p.tState - 1.7) / 0.7);
      if (p.tState > 2.5) {
        p.side = 1 - p.side;
        p.dirn = -p.dirn;
        p.state = 'approach';
        p.tState = 0;
        p.alpha = 1;
        p.y = p.side === 0 ? sidH - 14 : H - sidH + 14;
      }
    } else {
      const toward = p.slotX > p.x ? 1 : -1;
      p.x += toward * 46 * dt;
      if (Math.abs(p.slotX - p.x) < 5) {
        p.state = 'wait';
        p.tState = 0;
        p.delay = rand() * 1.3;
      }
    }
  }

  for (const lane of lanes) {
    const cars = lane.cars;
    const hold = ph.seg.name !== 'traffic';
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      let free = Infinity;
      if (i > 0) free = cars[i - 1].pos - CAR_LEN - CAR_GAP - car.pos;
      if (hold && car.pos < lane.stopPos) free = Math.min(free, lane.stopPos - car.pos);
      let vT = CAR_CRUISE;
      if (free < 140) vT = Math.min(vT, Math.sqrt(Math.max(0, free) * CAR_DECEL));
      const dv = vT - car.v;
      car.v = Math.max(0, car.v + Math.max(-CAR_DECEL * 1.5 * dt, Math.min(CAR_ACCEL * dt, dv)));
      car.pos += car.v * dt;
    }
    while (cars[0].pos > lane.exitPos) {
      const lead = cars.shift();
      const tail = cars[cars.length - 1];
      lead.pos = tail.pos - CAR_LEN - CAR_GAP - 40 - rand() * 80;
      lead.v = tail.v;
      cars.push(lead);
    }
  }
}

let lastPhase = '';
let lastCount = '';

function draw() {
  ctx.drawImage(backdrop, 0, 0, W, H);
  const ph = phaseAt(simT);

  for (const lane of lanes) {
    for (const car of lane.cars) {
      const x = lane.ex + lane.dir * car.pos;
      ctx.beginPath();
      ctx.roundRect(x - CAR_LEN / 2, lane.y - 6.5, CAR_LEN, 13, 4);
      ctx.fillStyle = car.color;
      ctx.fill();
      ctx.fillStyle = 'rgba(12, 16, 20, 0.5)';
      ctx.fillRect(x - CAR_LEN * 0.16, lane.y - 4.4, 4.4, 8.8);
      ctx.fillRect(x - CAR_LEN * 0.44, lane.y - 4.4, 3, 8.8);
    }
  }

  const walk = ph.seg.name === 'walk';
  const flash = ph.seg.name === 'flash';

  for (const p of peds) {
    if (p.alpha <= 0) continue;
    ctx.globalAlpha = p.alpha;
    const bob = p.state === 'cross' ? Math.sin(simT * 9 + p.seed * 3) * 0.8 : 0;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4.5, 5, 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 24, 28, 0.2)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 4.4 * unit, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
    let hx = 0;
    let hy = 0;
    if (p.state === 'cross') hy = p.dirn * 2.2;
    else if (p.state === 'stroll') hx = p.away * 2.2;
    else if (p.state === 'approach') hx = p.slotX > p.x ? 2.2 : -2.2;
    ctx.beginPath();
    ctx.arc(p.x + hx * unit, p.y + bob - 2 * unit + hy * unit, 2.1 * unit, 0, Math.PI * 2);
    ctx.fillStyle = '#2b2620';
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const s of signalSpots) {
    ctx.beginPath();
    ctx.roundRect(s.x - 17, s.y - 15, 34, 28, 6);
    ctx.fillStyle = '#22272d';
    ctx.fill();
    if (walk) {
      const sw = Math.sin(simT * 7) * 2.4;
      ctx.fillStyle = '#46e07f';
      ctx.beginPath();
      ctx.arc(s.x - 1, s.y - 7, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#46e07f';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x - 1, s.y - 4.5);
      ctx.lineTo(s.x - 1, s.y + 1);
      ctx.lineTo(s.x - 3 - sw * 0.5, s.y + 7);
      ctx.moveTo(s.x - 1, s.y + 1);
      ctx.lineTo(s.x + 2 + sw * 0.5, s.y + 7);
      ctx.stroke();
    } else {
      const on = !flash || simT % 0.9 < 0.5;
      ctx.globalAlpha = on ? 1 : 0.25;
      ctx.fillStyle = '#ff5340';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 3, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff5340';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let f = 0; f < 3; f++) {
        const a = -2.2 + f * 0.55;
        ctx.moveTo(s.x + Math.cos(a) * 3.6, s.y - 3 + Math.sin(a) * 3.6);
        ctx.lineTo(s.x + Math.cos(a) * 6, s.y - 3 + Math.sin(a) * 6);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (walk || flash) {
      ctx.font = `700 ${12 * unit}px ui-monospace, Menlo, monospace`;
      ctx.fillStyle = '#eef2ea';
      ctx.textAlign = 'center';
      ctx.fillText(String(Math.max(0, Math.ceil(ph.left))), s.x, s.y + 28);
      ctx.textAlign = 'left';
    }
  }

  if (ph.seg.label !== lastPhase) {
    lastPhase = ph.seg.label;
    phaseEl.textContent = ph.seg.label;
  }
  const count = `${Math.max(0, Math.ceil(ph.left))} s`;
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
