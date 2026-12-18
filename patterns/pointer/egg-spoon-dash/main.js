/**
 * Egg-and-spoon dash. Press the lawn and sweep: the spoon handle follows the pointer with a
 * gain, the shaft tips on a damped spring driven by the hand's velocity, and the egg swings
 * on its own damped pendulum in the bowl. Cross the painted ridge at speed and the kick
 * pushes the swing past the slip angle — the egg tips out, falls, and splats into yolk and
 * shell shards. Nurse it slowly and it rides all the way into the finish nest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GAIN = 2.2;            // spoon travel per pointer px
const TILT_GAIN = 0.00042;   // spoon tilt target per px/s of hand speed
const TILT_MAX = 0.55;       // rad, the hardest the shaft leans
const TILT_K = 90;           // spring stiffness of the shaft
const TILT_C = 5;            // spring damping of the shaft
const PEND_OMEGA2 = 26;      // pendulum stiffness of the egg in the bowl
const PEND_DAMP = 2.6;       // pendulum damping
const ACC_COUP = 0.0009;     // how strongly hand acceleration drives the swing
const SLIP = 0.72;           // rad of combined tilt beyond which the egg leaves the bowl
const DEEP_END = 0.55;       // dash progress before which the deep bowl holds any swing
const RIDGE_VX_MIN = 240;    // px/s of hand speed that arms the ridge kick
const RIDGE_KICK = 3.4;      // rad/s of pendulum impulse at the ridge
const RIDGE_SPEED_KICK = 0.0009;
const DROP_VX_K = 0.05;      // share of hand speed the loose egg keeps
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-chip]');
const dragStage = document.querySelector('[data-stage-drag]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let W = 1;
let H = 1;
let S = 1;
let L = {};
let bg = null;

const sim = {
  phase: 'line', // line | dash | air | splat | nest
  dragging: false,
  pressX: 0,
  px: 0,
  x: 0,
  vx: 0,
  pvx: 0,
  tilt: 0,
  tiltVel: 0,
  hold: 0,
  th: 0,
  thVel: 0,
  egg: null,
  splat: null,
};

const laneTopAt = (x) => L.laneY - 26 * S * Math.exp(-(((x - L.ridgeX) / (40 * S)) ** 2));

function bowlWorld() {
  const bx = sim.x - L.armX;
  const by = H * 0.9;
  const cos = Math.cos(sim.tilt);
  const sin = Math.sin(sim.tilt);
  return { x: bx + L.armX * cos + L.armY * sin, y: by + L.armX * sin - L.armY * cos, bx, by };
}

function buildBg() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#f3e9d3';
  g.fillRect(0, 0, W, H);
  // distant treeline
  g.fillStyle = 'rgba(148, 165, 116, 0.4)';
  for (let i = 0; i < 26; i++) {
    const tx = (i / 25) * W;
    const tr = 26 + ((i * 37) % 23);
    g.beginPath();
    g.arc(tx, H * 0.16, tr, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(148, 165, 116, 0.55)';
  g.fillRect(0, H * 0.16, W, 14);
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  S = H / 720;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  L = {
    laneY: H * 0.7,
    armX: 224 * S,
    armY: 320 * S,
    startX: W * 0.3125,
    laneMin: W * 0.33,
    laneMax: W * 0.9,
    ridgeX: W * 0.78,
    nestX: W * 0.885,
  };
  if (!sim.x) sim.x = L.startX;
  buildBg();
}

function spawnSplat(x, now) {
  const y = laneTopAt(x);
  const shards = [];
  for (let i = 0; i < 9; i++) {
    shards.push({
      x,
      y: y - 6,
      vx: (Math.random() - 0.5) * 340 * S,
      vy: -(120 + Math.random() * 260) * S,
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 10,
      life: 1.7,
      size: (4 + Math.random() * 5) * S,
    });
  }
  const drops = [];
  for (let i = 0; i < 5; i++) {
    drops.push({
      x: x + (Math.random() - 0.5) * 70 * S,
      y: y - 4,
      r: (2 + Math.random() * 3.4) * S,
    });
  }
  sim.splat = { x, y, t0: now, shards, drops };
  sim.phase = 'splat';
  chip.textContent = `SPLAT AT ${(((x - L.startX) / (75 * S)) ).toFixed(1)} M`;
}

function dropEgg() {
  const bw = bowlWorld();
  sim.phase = 'air';
  chip.textContent = 'AIRBORNE · EGG LOOSE';
  sim.egg = {
    x: bw.x,
    y: bw.y - 18 * S,
    vx: sim.vx * DROP_VX_K,
    vy: 40 * S,
    rot: sim.tilt + sim.th,
    vr: sim.vx * 0.004,
  };
}

function step(dt, now) {
  const prevX = sim.x;
  const target = sim.dragging
    ? Math.max(L.laneMin, Math.min(L.laneMax, L.startX + (sim.px - sim.pressX) * GAIN))
    : sim.x;
  sim.x += (target - sim.x) * Math.min(1, dt * 14);
  sim.vx = dt > 0 ? (sim.x - prevX) / dt : 0;

  const inst = Math.max(-TILT_MAX, Math.min(TILT_MAX, sim.vx * TILT_GAIN));
  const rate = Math.abs(inst) > Math.abs(sim.hold) ? 7 : 1.15;
  sim.hold += (inst - sim.hold) * Math.min(1, dt * rate);
  sim.tiltVel += (TILT_K * (sim.hold - sim.tilt) - TILT_C * sim.tiltVel) * dt;
  sim.tilt += sim.tiltVel * dt;

  const ax = Math.max(-40000, Math.min(40000, dt > 0 ? (sim.vx - sim.pvx) / dt : 0));
  const thAcc = -PEND_OMEGA2 * Math.sin(sim.th) - PEND_DAMP * sim.thVel + ax * ACC_COUP;
  sim.thVel += thAcc * dt;
  sim.th += sim.thVel * dt;
  sim.pvx = sim.vx;

  const prog = (sim.x - L.startX) / (L.laneMax - L.startX);

  if (sim.phase === 'line' && Math.abs(sim.x - L.startX) > 4) sim.phase = 'dash';
  if (sim.phase === 'dash') {
    if (prevX < L.ridgeX && sim.x >= L.ridgeX && Math.abs(sim.vx) > RIDGE_VX_MIN) {
      sim.thVel += Math.sign(sim.vx || 1) * (RIDGE_KICK + Math.abs(sim.vx) * RIDGE_SPEED_KICK);
    }
    if (sim.x >= L.nestX) {
      sim.phase = 'nest';
      chip.textContent = 'NESTED · SAFE RUN';
    } else if (prog >= DEEP_END && Math.abs(sim.tilt + sim.th) > SLIP) {
      dropEgg();
    } else {
      chip.textContent = `DASHING · ${Math.round(Math.min(1, Math.max(0, prog)) * 100)}%`;
    }
  }

  if (sim.phase === 'air' && sim.egg) {
    const e = sim.egg;
    e.vy += 1500 * S * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.rot += e.vr * dt;
    if (e.y >= laneTopAt(e.x) - 10 * S) spawnSplat(e.x, now);
  }

  if (sim.splat) {
    const floor = sim.splat.y;
    for (const sh of sim.splat.shards) {
      if (sh.life <= 0) continue;
      sh.vy += 1500 * S * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.vr * dt;
      if (sh.y > floor - 2) {
        sh.y = floor - 2;
        sh.vy *= -0.42;
        sh.vx *= 0.72;
        sh.vr *= 0.6;
      }
      sh.life -= dt;
    }
  }
}

function render(now) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  // ribbon lane
  const left = W * 0.24;
  const right = W * 0.985;
  ctx.beginPath();
  ctx.moveTo(left, L.laneY - 24 * S);
  ctx.quadraticCurveTo(W * 0.55, L.laneY - 12 * S, right, L.laneY - 26 * S);
  ctx.lineTo(right, L.laneY + 54 * S);
  ctx.quadraticCurveTo(W * 0.55, L.laneY + 64 * S, left, L.laneY + 52 * S);
  ctx.closePath();
  ctx.fillStyle = '#7fa061';
  ctx.fill();
  ctx.strokeStyle = '#55703f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([9 * S, 12 * S]);
  ctx.strokeStyle = 'rgba(250, 243, 226, 0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(left + 10, L.laneY + 14 * S);
  ctx.quadraticCurveTo(W * 0.55, L.laneY + 24 * S, right - 10, L.laneY + 12 * S);
  ctx.stroke();
  ctx.setLineDash([]);

  // ridge mound, drawn from the same profile laneTopAt reads
  ctx.beginPath();
  ctx.moveTo(L.ridgeX - 70 * S, laneTopAt(L.ridgeX - 70 * S));
  for (let i = -70; i <= 70; i += 5) {
    ctx.lineTo(L.ridgeX + i * S, laneTopAt(L.ridgeX + i * S));
  }
  ctx.lineTo(L.ridgeX + 70 * S, L.laneY + 6 * S);
  ctx.lineTo(L.ridgeX - 70 * S, L.laneY + 6 * S);
  ctx.closePath();
  ctx.fillStyle = '#8dab6e';
  ctx.fill();

  // warning chevrons before the ridge
  ctx.strokeStyle = 'rgba(250, 243, 226, 0.85)';
  ctx.lineWidth = 3.5;
  for (let i = 0; i < 3; i++) {
    const cx = L.ridgeX - (86 + i * 30) * S;
    const cy = laneTopAt(cx) - 12 * S;
    ctx.beginPath();
    ctx.moveTo(cx - 10 * S, cy + 9 * S);
    ctx.lineTo(cx, cy - 4 * S);
    ctx.lineTo(cx + 10 * S, cy + 9 * S);
    ctx.stroke();
  }

  // start tick
  ctx.fillStyle = '#4a3d26';
  ctx.fillRect(L.startX - 30 * S, laneTopAt(L.startX - 30 * S) - 2, 4 * S, 18 * S);
  ctx.fillStyle = '#faf3e2';
  ctx.fillRect(L.startX - 26 * S, laneTopAt(L.startX - 26 * S) + 1, 10 * S, 6 * S);
  ctx.fillStyle = '#2e2817';
  ctx.fillRect(L.startX - 26 * S, laneTopAt(L.startX - 26 * S) + 7, 10 * S, 6 * S);

  // finish nest
  ctx.beginPath();
  ctx.ellipse(L.nestX, laneTopAt(L.nestX) + 6 * S, 42 * S, 16 * S, 0, 0, TAU);
  ctx.fillStyle = '#6b4a2a';
  ctx.fill();
  ctx.strokeStyle = '#c9a26b';
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const a = -0.5 + (i / 9) * 1.9;
    ctx.beginPath();
    ctx.moveTo(L.nestX - 30 * S * Math.cos(a), laneTopAt(L.nestX) + 4 * S - 10 * S * Math.sin(a));
    ctx.lineTo(L.nestX + 26 * S * Math.cos(a), laneTopAt(L.nestX) + 8 * S);
    ctx.stroke();
  }

  // splat under everything that moves
  if (sim.splat) {
    const age = now - sim.splat.t0;
    const q = Math.min(1, age / 450);
    const { x, y } = sim.splat;
    ctx.globalAlpha = 0.8 * q;
    ctx.fillStyle = '#f7f2e4';
    ctx.beginPath();
    ctx.ellipse(x, y + 2 * S, (34 + 40 * q) * S, (11 + 12 * q) * S, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f2a91d';
    ctx.beginPath();
    ctx.ellipse(x, y + 2 * S, (16 + 30 * q) * S, (6 + 9 * q) * S, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd268';
    ctx.beginPath();
    ctx.ellipse(x - 8 * S, y, Math.max(0, 7 * q * S), Math.max(0, 3 * q * S), 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 74, 50, 0.7)';
    ctx.lineWidth = 1.2;
    for (const sh of sim.splat.shards) {
      if (sh.life <= 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, sh.life);
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = '#fdf8ec';
      ctx.beginPath();
      ctx.moveTo(-sh.size, 0);
      ctx.lineTo(0, -sh.size * 0.8);
      ctx.lineTo(sh.size * 0.7, sh.size * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // spoon
  const bw = bowlWorld();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = '#2e2817';
  ctx.beginPath();
  ctx.ellipse(bw.x, laneTopAt(bw.x) + 8 * S, 46 * S, 9 * S, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(bw.bx, bw.by);
  ctx.rotate(sim.tilt);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a5f33';
  ctx.lineWidth = 16 * S;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(L.armX, -L.armY);
  ctx.stroke();
  ctx.strokeStyle = '#c9925a';
  ctx.lineWidth = 9 * S;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(L.armX, -L.armY);
  ctx.stroke();
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.roundRect(-13 * S, -17 * S, 26 * S, 34 * S, 8 * S);
  ctx.fill();
  const shaftAngle = Math.atan2(-L.armY, L.armX);
  ctx.save();
  ctx.translate(L.armX, -L.armY);
  ctx.rotate(shaftAngle + Math.PI / 2);
  ctx.fillStyle = '#c08a4f';
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 36 * S, 21 * S, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(74, 50, 24, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 5 * S, 26 * S, 11 * S, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // speed streaks while the hand is quick
  if (Math.abs(sim.vx) > 1500) {
    const a = Math.min(0.4, (Math.abs(sim.vx) - 1500) / 3000);
    ctx.strokeStyle = `rgba(46, 40, 23, ${a})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const yy = bw.y - 40 * S + i * 26 * S;
      ctx.beginPath();
      ctx.moveTo(bw.x - 120 * S, yy);
      ctx.lineTo(bw.x - (200 + i * 30) * S, yy);
      ctx.stroke();
    }
  }

  // the egg
  const drawEgg = (x, y, rot) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#fdf8ec';
    ctx.strokeStyle = 'rgba(90, 74, 50, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 23 * S, 30 * S, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(74, 62, 40, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 12 * S, 16 * S, 13 * S, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#d9c9a8';
    for (const [dx, dy] of [[-7, -10], [6, -2], [-3, 8]]) {
      ctx.beginPath();
      ctx.arc(dx * S, dy * S, 1.7 * S, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };
  if (sim.phase === 'nest') drawEgg(L.nestX, laneTopAt(L.nestX) - 14 * S, 0.1);
  else if (sim.phase === 'air' && sim.egg) drawEgg(sim.egg.x, sim.egg.y, sim.egg.rot);
  else if (sim.phase !== 'splat') drawEgg(bw.x, bw.y - 16 * S, sim.tilt * 0.85 + sim.th);
}

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  step(dt, now);
  render(now);
  requestAnimationFrame(frame);
}

dragStage.addEventListener('pointerdown', (e) => {
  sim.dragging = true;
  sim.pressX = e.clientX;
  sim.px = e.clientX;
  dragStage.setPointerCapture(e.pointerId);
});
dragStage.addEventListener('pointermove', (e) => {
  if (sim.dragging) sim.px = e.clientX;
});
const release = () => {
  sim.dragging = false;
};
dragStage.addEventListener('pointerup', release);
dragStage.addEventListener('pointercancel', release);

window.addEventListener('resize', layout);
layout();
render(performance.now());
requestAnimationFrame(frame);
