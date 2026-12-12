/**
 * Downwash. A charcoal helicopter tilts and slides after the pointer. While the pointer is
 * over the stage the machine flies a small pass of its own instead of taking its altitude
 * from the cursor's height: it lifts into a low hover, holds it while the blast carves a
 * ring of dust and flattened tufts below, then climbs so the ring softens to a bruise.
 * Parked — before the pointer arrives — the machine sits on its skids, the blades droop,
 * and the field holds still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HELI_SCALE = 1.22; // overall size of the machine
const SKID_DROP = 204; // px (pre-scale) from the rotor hub down to the skid runners
const GROUND = 600; // the horizon the grass grows from
const CLEAR_MIN = 42; // clearance of the low hover, px of air under the runners
const HIGH_CLEAR = 190; // clearance of the high pass, px of air under the runners
const PASS_LIFT = 0.45; // s from the pointer's arrival into the low hover
const PASS_HOLD = 1.6; // s the low hover is held until
const PASS_HIGH = 2.35; // s the climb to the high pass completes at
const FOLLOW = 4.4; // how hard the machine chases the pointer, per second
const ROTOR_TOP = 26; // rad/s of the rotor in flight
const DUST_RATE = 240; // grains per second at a full low blowout
const BLAST_RANGE = 330; // clearance at which the blast stops reaching the ground
const GRASS_STEP = 13; // px between grass tufts
const COPY_EDGE = 508; // right edge of the copy block at 1280x720
const COPY_CLEAR = 24; // px of air kept between the machine and the copy
const TAIL_REACH = 325; // scaled px from the hub to the machine's leftmost tip (tail fin)
const X_MIN = COPY_EDGE + COPY_CLEAR + TAIL_REACH; // leftmost hub x in flight, keeps the disc and tail clear of the copy
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipRpm = document.querySelector('[data-rpm]');
const chipAlt = document.querySelector('[data-alt]');
const chipBlast = document.querySelector('[data-blast]');

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clamp01 = (v) => Math.min(1, Math.max(0, v));

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function makeSprite(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
const dustSprite = makeSprite(64, 'rgba(124,109,86,0.85)', 'rgba(124,109,86,0)');

// --- the machine, drawn once in charcoal --------------------------------------------------------

const HELI_W = 470;
const HELI_H = 220;
const HUB = { x: 285, y: 6 };
const heliCanvas = document.createElement('canvas');
heliCanvas.width = HELI_W * 2;
heliCanvas.height = HELI_H * 2;
{
  const g = heliCanvas.getContext('2d');
  g.scale(2, 2);
  g.translate(HUB.x, HUB.y);
  const charcoal = '#37332c';
  const charcoalDark = '#2a2721';
  // tail boom
  g.fillStyle = charcoal;
  g.beginPath();
  g.moveTo(-64, 66);
  g.lineTo(-238, 76);
  g.lineTo(-238, 90);
  g.lineTo(-64, 98);
  g.closePath();
  g.fill();
  // tail fin
  g.beginPath();
  g.moveTo(-230, 82);
  g.lineTo(-254, 38);
  g.lineTo(-266, 44);
  g.lineTo(-246, 92);
  g.closePath();
  g.fill();
  // cabin
  g.beginPath();
  g.roundRect(-66, 36, 190, 120, 52);
  g.fillStyle = '#3b3730';
  g.fill();
  g.save();
  g.beginPath();
  g.roundRect(-66, 36, 190, 120, 52);
  g.clip();
  g.fillStyle = charcoalDark;
  g.fillRect(-66, 128, 190, 30);
  g.strokeStyle = 'rgba(233,227,212,0.14)';
  g.lineWidth = 2;
  for (let x = -52; x <= 100; x += 22) {
    g.beginPath();
    g.moveTo(x, 152);
    g.lineTo(x + 24, 122);
    g.stroke();
  }
  g.fillStyle = 'rgba(24,22,18,0.35)';
  for (let i = 0; i < 60; i++) {
    const x = -66 + Math.random() * 190;
    const y = 36 + Math.random() * 120;
    g.beginPath();
    g.arc(x, y, 0.6 + Math.random() * 1.6, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // window
  g.beginPath();
  g.roundRect(30, 52, 62, 50, 12);
  g.fillStyle = '#eae4d5';
  g.fill();
  g.strokeStyle = 'rgba(24,22,18,0.5)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = charcoal;
  g.fillRect(58, 52, 4, 50);
  // door seam
  g.strokeStyle = 'rgba(20,18,15,0.3)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(4, 60);
  g.lineTo(4, 150);
  g.stroke();
  // outline, doubled for a charcoal wobble
  g.strokeStyle = 'rgba(26,24,20,0.55)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.roundRect(-66, 36, 190, 120, 52);
  g.stroke();
  // mast
  g.fillStyle = charcoal;
  g.fillRect(-5, 4, 10, 36);
  g.beginPath();
  g.arc(0, 4, 7, 0, Math.PI * 2);
  g.fill();
  // skids
  g.strokeStyle = charcoal;
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-28, 150);
  g.lineTo(-44, 196);
  g.moveTo(80, 150);
  g.lineTo(94, 196);
  g.stroke();
  g.lineWidth = 5.5;
  g.beginPath();
  g.moveTo(-98, 198);
  g.lineTo(118, 192);
  g.quadraticCurveTo(134, 189, 140, 176);
  g.stroke();
  g.globalAlpha = 0.4;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-90, 204);
  g.lineTo(112, 198);
  g.stroke();
  g.globalAlpha = 1;
}

// --- field --------------------------------------------------------------------------------------

let blades = [];
function buildGrass() {
  blades = [];
  for (let x = 6; x < W; x += GRASS_STEP) {
    const far = Math.random() < 0.5;
    const baseY = far ? GROUND + 2 + Math.random() * 44 : GROUND + 52 + Math.random() * 62;
    const n = 2 + Math.round(Math.random() * 2);
    for (let b = 0; b < n; b++) {
      blades.push({
        x: x + (Math.random() - 0.5) * 8,
        y: baseY,
        len: far ? 11 + Math.random() * 9 : 17 + Math.random() * 17,
        lean: (Math.random() - 0.5) * 0.7,
        bend: 0,
        far,
      });
    }
  }
}

function drawBlade(blade) {
  const dir = blade.lean + blade.bend * 1.25;
  const tipX = blade.x + dir * blade.len;
  const tipY = blade.y - blade.len * (1 - Math.min(0.85, Math.abs(blade.bend)) * 0.72);
  const midX = blade.x + (blade.lean + blade.bend * 0.5) * blade.len * 0.6;
  const midY = blade.y - blade.len * 0.72;
  ctx.strokeStyle = blade.far ? 'rgba(96,88,66,0.55)' : 'rgba(64,58,42,0.65)';
  ctx.lineWidth = blade.far ? 1.3 : 2;
  ctx.beginPath();
  ctx.moveTo(blade.x, blade.y);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
}

// --- dust ---------------------------------------------------------------------------------------

const grains = [];
let grainAcc = 0;

function updateDust(dt, blastX, intensity, flying) {
  if (flying && intensity > 0.02) {
    grainAcc += DUST_RATE * intensity * intensity * dt;
    while (grainAcc >= 1) {
      grainAcc -= 1;
      const side = Math.random() < 0.5 ? -1 : 1;
      const speed = (90 + Math.random() * 290) * (0.45 + 0.85 * intensity);
      grains.push({
        x: blastX + (Math.random() - 0.5) * 60,
        y: GROUND - 3 - Math.random() * 16,
        vx: side * speed * (0.7 + Math.random() * 0.5),
        vy: -(30 + Math.random() * 150) * (0.35 + 0.9 * intensity),
        age: 0,
        life: 0.7 + Math.random() * 1.3,
        s: 8 + Math.random() * 22,
      });
    }
  }
  for (let i = grains.length - 1; i >= 0; i--) {
    const p = grains[i];
    p.age += dt;
    if (p.age >= p.life) {
      grains.splice(i, 1);
      continue;
    }
    p.vx *= Math.exp(-1.15 * dt);
    p.vy = p.vy * Math.exp(-0.35 * dt) + 320 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > GROUND + 14) {
      p.y = GROUND + 14;
      p.vy *= -0.28;
      p.vx *= 0.72;
    }
  }
}

function drawDust() {
  for (const p of grains) {
    const inF = Math.min(1, p.age / 0.12);
    const outF = p.age > p.life * 0.5 ? Math.max(0, 1 - (p.age - p.life * 0.5) / (p.life * 0.5)) : 1;
    ctx.globalAlpha = 0.32 * inF * outF;
    ctx.drawImage(dustSprite, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
  }
  ctx.globalAlpha = 1;
}

function drawChurn(blastX, intensity, flying) {
  if (!flying || intensity < 0.02) return;
  ctx.fillStyle = 'rgba(120,104,78,0.30)';
  ctx.beginPath();
  ctx.ellipse(blastX, GROUND + 6, 86 + intensity * 220, 8 + intensity * 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(70,60,42,0.22)';
  ctx.beginPath();
  ctx.ellipse(blastX, GROUND + 4, 40 + intensity * 80, 5 + intensity * 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

// --- rotors ---------------------------------------------------------------------------------------

let spin = 0;
let rotorSpd = 0;

function drawMainRotor() {
  if (rotorSpd < 2) {
    // parked: the blades droop
    ctx.strokeStyle = '#2f2c26';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(-108, 22, -206, 56);
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(102, 24, 198, 60);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = 'rgba(52,48,40,0.10)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 234, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52,48,40,0.32)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (let ghost = 0; ghost < 3; ghost++) {
    const a = spin - ghost * 0.45;
    ctx.globalAlpha = 0.55 - ghost * 0.18;
    ctx.strokeStyle = '#33302a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 234, Math.sin(a) * 20);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawTailRotor() {
  const cx = -252;
  const cy = 58;
  if (rotorSpd < 2) {
    ctx.strokeStyle = '#2f2c26';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20);
    ctx.lineTo(cx, cy + 20);
    ctx.moveTo(cx - 7, cy);
    ctx.lineTo(cx + 7, cy);
    ctx.stroke();
    return;
  }
  ctx.strokeStyle = 'rgba(51,48,42,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 5, 21, 0, 0, Math.PI * 2);
  ctx.stroke();
  const a = spin * 1.6;
  const dx = Math.sin(a) * 5;
  const dy = Math.cos(a) * 21;
  ctx.strokeStyle = '#33302a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + dx, cy - dy);
  ctx.lineTo(cx - dx, cy + dy);
  ctx.stroke();
}

// --- backdrop -------------------------------------------------------------------------------------

let backdrop = null;

function buildStatic() {
  backdrop = document.createElement('canvas');
  backdrop.width = Math.max(1, Math.round(W * DPR));
  backdrop.height = Math.max(1, Math.round(H * DPR));
  const g = backdrop.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  const paper = g.createLinearGradient(0, 0, 0, H);
  paper.addColorStop(0, '#efe9db');
  paper.addColorStop(0.72, '#eae3d2');
  paper.addColorStop(1, '#e2dac6');
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);

  const glow = g.createRadialGradient(W * 0.62, H * 0.2, 30, W * 0.62, H * 0.2, W * 0.5);
  glow.addColorStop(0, 'rgba(255,240,205,0.55)');
  glow.addColorStop(1, 'rgba(255,240,205,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  // hatchy charcoal sky marks
  g.strokeStyle = 'rgba(80,72,58,0.10)';
  g.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const y = 60 + i * 26;
    const x = W * 0.68 + Math.random() * 90;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 90 + Math.random() * 130, y + (Math.random() - 0.5) * 6);
    g.stroke();
  }

  // distant treeline on the horizon
  g.fillStyle = 'rgba(84,76,58,0.20)';
  g.beginPath();
  g.moveTo(0, GROUND);
  for (let x = 0; x <= W; x += 46) {
    g.quadraticCurveTo(x + 23, GROUND - 8 - Math.random() * 20, x + 46, GROUND);
  }
  g.closePath();
  g.fill();

  const band = g.createLinearGradient(0, GROUND, 0, H);
  band.addColorStop(0, '#dcd3bd');
  band.addColorStop(1, '#d0c6ac');
  g.fillStyle = band;
  g.fillRect(0, GROUND, W, H - GROUND);
  g.strokeStyle = 'rgba(70,62,44,0.4)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, GROUND + 1);
  g.lineTo(W, GROUND + 1);
  g.stroke();
}

// --- frame loop -------------------------------------------------------------------------------------

let pointer = null;
let hoverT = -1; // seconds since the pointer arrived over the stage; -1 = parked
let hx = 640;
let hy = GROUND - SKID_DROP * HELI_SCALE - 8;
let bank = 0;
let last = 0;

const PARK_CLEAR = 8; // px of air under the runners while parked

// The machine's own small pass, on the hover clock: lift into the low hover, hold it,
// then climb to the high pass and stay. All durations are seconds.
function passClearance(s) {
  if (s <= 0) return PARK_CLEAR;
  const ease = (f) => f * f * (3 - 2 * f);
  if (s <= PASS_LIFT) return PARK_CLEAR + (CLEAR_MIN - PARK_CLEAR) * ease(s / PASS_LIFT);
  if (s <= PASS_HOLD) return CLEAR_MIN;
  if (s <= PASS_HIGH) {
    return CLEAR_MIN + (HIGH_CLEAR - CLEAR_MIN) * ease((s - PASS_HOLD) / (PASS_HIGH - PASS_HOLD));
  }
  return HIGH_CLEAR;
}

function frame(nowMs) {
  const t = nowMs / 1000; // one clock, converted to seconds once, here
  const dt = Math.min(0.08, Math.max(0.001, t - last));
  last = t;

  let tx = 640;
  let ty = GROUND - SKID_DROP * HELI_SCALE - 8;
  let rotorTarget = 0;
  let intensity = 0;
  if (pointer) {
    hoverT += dt; // the pass runs on its own clock from the pointer's arrival
    const clearance = passClearance(hoverT);
    tx = clamp(pointer.x, X_MIN, 1130);
    ty = clamp(GROUND - SKID_DROP * HELI_SCALE - clearance, 160, GROUND - SKID_DROP * HELI_SCALE - 8);
    rotorTarget = ROTOR_TOP;
    intensity = Math.pow(clamp01((BLAST_RANGE - clearance) / BLAST_RANGE), 1.7);
  }
  const k = 1 - Math.exp(-FOLLOW * dt);
  const px = hx;
  hx += (tx - hx) * k;
  hy += (ty - hy) * k;
  const vx = (hx - px) / dt;
  bank += (clamp(vx * 0.0026, -0.3, 0.3) - bank) * Math.min(1, dt * 5);
  rotorSpd += (rotorTarget - rotorSpd) * Math.min(1, dt * 1.3);
  spin += rotorSpd * dt;
  const flying = rotorSpd > 8;
  const bob = flying ? Math.sin(t * 1.9) * 4 : 0;
  const by = hy + bob;

  updateDust(dt, hx, intensity, flying);

  const radius = 170 + 260 * intensity;
  const sigma = radius * 0.55;
  for (const blade of blades) {
    const dx = blade.x - hx;
    const fall = Math.exp(-(dx * dx) / (2 * sigma * sigma));
    const target = (flying ? Math.min(1, intensity * 1.3) : 0) * fall * (dx < 0 ? -1 : 1);
    const rate = Math.abs(target) > Math.abs(blade.bend) ? 9 : 2.2;
    blade.bend += (target - blade.bend) * Math.min(1, dt * rate);
  }

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(backdrop, 0, 0, W, H);

  const clearanceNow = Math.max(0, GROUND - (by + SKID_DROP * HELI_SCALE));
  ctx.globalAlpha = 0.2 * clamp01(1 - clearanceNow / 520);
  ctx.fillStyle = '#4a4335';
  ctx.beginPath();
  ctx.ellipse(hx + 10, GROUND + 12, Math.max(60, 250 - clearanceNow * 0.15), 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  drawChurn(hx, intensity, flying);
  for (const blade of blades) drawBlade(blade);
  drawDust();

  ctx.save();
  ctx.translate(hx, by);
  ctx.rotate(bank);
  ctx.scale(HELI_SCALE, HELI_SCALE);
  ctx.drawImage(heliCanvas, -HUB.x, -HUB.y, HELI_W, HELI_H);
  drawMainRotor();
  drawTailRotor();
  ctx.restore();

  chipRpm.textContent = String(Math.round(rotorSpd * 9.55)).padStart(3, '0');
  chipAlt.textContent = (clearanceNow * 0.016).toFixed(2);
  chipBlast.textContent = String(Math.round(Math.min(1, intensity * 1.25) * 100)).padStart(3, '0');

  requestAnimationFrame(frame);
}

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  buildStatic();
  buildGrass();
}

window.addEventListener('pointermove', (event) => {
  const r = stage.getBoundingClientRect();
  const over =
    event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
  if (over) {
    if (!pointer) hoverT = 0; // fresh arrival starts the pass over
    pointer = { x: event.clientX, y: event.clientY };
  } else {
    pointer = null; // off the stage: land again
    hoverT = -1;
  }
});
new ResizeObserver(resize).observe(stage);
resize();

requestAnimationFrame(frame);
