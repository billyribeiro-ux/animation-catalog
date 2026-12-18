/**
 * Whip crack wave. A braided bullwhip lies across a dust arena, coiled once near its middle.
 * Pressing the stage (or a brisk cursor flick) sends a transverse wave running down the line:
 * the hump travels from grip to cracker and its amplitude swells as the braid thins, until
 * the wavefront reaches the nylon cracker and it breaks — a white flash, an expanding shock
 * ring, sparks, and the line settling back to its coil. Taper physics is the star: the same
 * hump that lifts the thick butt a few pixels flings the thin tip clear off the ground.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_MS = 1050;       // travel time of the wavefront from grip to cracker
const HUMP_WIDTH = 0.13;    // width of the travelling hump, in shares of whip length
const TIP_SWELL = 2.3;      // how much the amplitude swells toward the thin end
const LIFT_PX = 96;         // base hump height at full power
const RIPPLE = 0.22;        // trailing undulation behind the wavefront
const RING_MS = 1150;       // life of the shock ring
const CORE_MS = 430;        // life of the white flash core
const N = 110;              // points along the whip
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-chip]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let W = 1;
let H = 1;
let bg = null;

// Control points of the laid-out whip: propped grip, a floor run, one coil, then the tail.
const COIL = [
  [150, 330], [252, 402], [340, 470], [444, 486], [548, 478], [626, 428], [600, 352],
  [510, 352], [466, 424], [526, 478], [612, 486], [734, 480], [868, 470], [994, 460],
  [1084, 452], [1140, 448],
];

function catmullRom(pts, per) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

function resample(pts, n) {
  const d = [0];
  for (let i = 1; i < pts.length; i++) {
    d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = d[d.length - 1];
  const out = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const target = (i / (n - 1)) * total;
    while (j < d.length - 2 && d[j + 1] < target) j++;
    const f = (target - d[j]) / (d[j + 1] - d[j] || 1);
    out.push({
      x: pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f,
      y: pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f,
      s: i / (n - 1),
    });
  }
  return out;
}

// Rest pose, mapped onto the viewport.
let REST = [];
function buildRest() {
  REST = resample(catmullRom(COIL, 24), N).map((p) => ({ x: (p.x / 1280) * W, y: (p.y / 720) * H, s: p.s }));
}

const CHUNKS = [
  { from: 0.0, to: 0.09, w: 16, color: '#4a2c18' },
  { from: 0.09, to: 0.3, w: 11, color: '#a5764a' },
  { from: 0.3, to: 0.52, w: 8, color: '#b5855a' },
  { from: 0.52, to: 0.72, w: 5.5, color: '#c29365' },
  { from: 0.72, to: 0.9, w: 3.6, color: '#cfa071' },
  { from: 0.9, to: 1.001, w: 2.6, color: '#f2e7d4' },
];

const wave = { t0: -1e9, power: 1, crack: null };
let lastFire = -1e9;

function fire(power) {
  const now = performance.now();
  if (now - lastFire < 600) return;
  lastFire = now;
  wave.t0 = now;
  wave.power = power;
  wave.crack = null;
  chip.textContent = 'WAVE RUNNING · 0%';
}

function buildBg() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const ground = g.createLinearGradient(0, 0, 0, H);
  ground.addColorStop(0, '#2a1a10');
  ground.addColorStop(0.7, '#1c1209');
  ground.addColorStop(1, '#120b06');
  g.fillStyle = ground;
  g.fillRect(0, 0, W, H);
  const spot = g.createRadialGradient(W * 0.47, H * 0.6, 20, W * 0.47, H * 0.6, H * 0.52);
  spot.addColorStop(0, 'rgba(255, 231, 196, 0.16)');
  spot.addColorStop(1, 'rgba(255, 231, 196, 0)');
  g.fillStyle = spot;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(240, 220, 190, 0.05)';
  g.fillRect(0, H * 0.66, W, H * 0.2);
  g.fillStyle = 'rgba(240, 220, 190, 0.1)';
  g.fillRect(0, H * 0.665, W, 1.5);
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 1.05);
  vg.addColorStop(0, 'rgba(10, 5, 2, 0)');
  vg.addColorStop(1, 'rgba(10, 5, 2, 0.66)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildRest();
  buildBg();
}

function strokeChunk(from, to, width, color, P) {
  const i0 = Math.max(0, Math.round(from * (N - 1)));
  const i1 = Math.min(N - 1, Math.round(to * (N - 1)));
  if (i1 <= i0) return;
  ctx.beginPath();
  ctx.moveTo(P[i0].x, P[i0].y);
  for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(P[i].x, P[i].y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function render(now) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  const S2 = H / 720;

  const u = (now - wave.t0) / WAVE_MS;
  let wf = 0;
  if (u >= 0 && u < 2.8) wf = Math.min(1.06, Math.pow(Math.max(0, u), 1.35) * 1.06);
  const amp = (s) => 0.22 + TIP_SWELL * Math.pow(s, 1.7);

  // lift per point
  const P = REST.map((p) => {
    let lift = 0;
    if (wf > 0) {
      const g = Math.exp(-(((p.s - wf) / HUMP_WIDTH) ** 2));
      lift += LIFT_PX * wave.power * amp(p.s) * g;
      if (p.s < wf) {
        lift += LIFT_PX * RIPPLE * wave.power * amp(p.s) * Math.sin((wf - p.s) * 22 - u * 14) * Math.exp(-(wf - p.s) * 2.6);
      }
    }
    if (wave.crack) lift *= Math.exp(-(now - wave.crack.t0) / 500);
    return { x: p.x, y: p.y - lift, s: p.s };
  });

  // the live readout follows the wavefront while it runs
  if (wf > 0 && !wave.crack && u < 2.8) {
    const pct = Math.round(Math.min(1, wf / 0.99) * 100);
    const text = `WAVE RUNNING · ${pct}%`;
    if (chip.textContent !== text) chip.textContent = text;
  }

  // crack fires when the wavefront reaches the cracker
  if (wf >= 0.99 && !wave.crack) {
    wave.crack = { t0: now, x: P[N - 1].x, y: P[N - 1].y };
    chip.textContent = 'CRACK · RING EXPANDING';
  }
  if (wave.crack && now - wave.crack.t0 > 1300 && now - wave.crack.t0 < 1e6) {
    chip.textContent = 'SETTLING · CHALK DUST FALLING';
  }
  if (u >= 2.8) {
    wave.t0 = -1e9;
    wave.crack = null;
    chip.textContent = 'LINE AT REST · GRIP SET';
  }

  // stand under the grip
  const grip = REST[0];
  const floorY = (486 / 720) * H;
  ctx.strokeStyle = '#3a2314';
  ctx.lineWidth = 7 * S2;
  ctx.beginPath();
  ctx.moveTo(grip.x - 34 * S2, floorY);
  ctx.lineTo(grip.x, grip.y + 6 * S2);
  ctx.lineTo(grip.x + 34 * S2, floorY);
  ctx.stroke();

  // ground shadow of the laid line (stays put while the whip lifts off it)
  ctx.globalAlpha = 0.2;
  strokeChunk(0, 1, 22 * S2, 'rgba(12, 6, 2, 0.5)', REST);
  ctx.globalAlpha = 0.32;
  strokeChunk(0, 1, 9 * S2, 'rgba(12, 6, 2, 0.6)', REST);
  ctx.globalAlpha = 1;

  // the whip itself
  for (const c of CHUNKS) strokeChunk(c.from, c.to, c.w * S2, c.color, P);
  for (const c of CHUNKS.slice(1, 5)) strokeChunk(c.from, c.to, c.w * 0.38 * S2, 'rgba(74, 44, 24, 0.55)', P);
  // collar between handle and braid
  const collar = P[Math.round(0.09 * (N - 1))];
  ctx.fillStyle = '#2e1c10';
  ctx.beginPath();
  ctx.arc(collar.x, collar.y, 9 * S2, 0, TAU);
  ctx.fill();

  // crack effects
  if (wave.crack) {
    const age = now - wave.crack.t0;
    const { x, y } = wave.crack;
    const q = age / RING_MS;
    if (q < 1) {
      ctx.strokeStyle = `rgba(255, 252, 244, ${(1 - q) * 0.9})`;
      ctx.lineWidth = (3.5 * (1 - q) + 0.8) * S2;
      ctx.beginPath();
      ctx.arc(x, y, (20 + q * 170) * S2, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 252, 244, ${(1 - q) * 0.4})`;
      ctx.lineWidth = 2 * S2;
      ctx.beginPath();
      ctx.arc(x, y, (8 + q * 96) * S2, 0, TAU);
      ctx.stroke();
    }
    const q2 = age / CORE_MS;
    if (q2 < 1) {
      ctx.fillStyle = `rgba(255, 255, 252, ${(1 - q2) * 0.95})`;
      ctx.beginPath();
      ctx.arc(x, y, (10 + q2 * 18) * S2, 0, TAU);
      ctx.fill();
      const q3 = age / 350;
      if (q3 < 1) {
        ctx.strokeStyle = `rgba(255, 252, 244, ${(1 - q3) * 0.9})`;
        ctx.lineWidth = 1.6 * S2;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + 0.4;
          const r0 = (12 + q3 * 26) * S2;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
          ctx.lineTo(x + Math.cos(a) * (r0 + 14 * S2 * (1 - q3)), y + Math.sin(a) * (r0 + 14 * S2 * (1 - q3)));
          ctx.stroke();
        }
      }
    }
    const glow = Math.exp(-age / 900) * 0.9;
    if (glow > 0.03) {
      ctx.fillStyle = `rgba(255, 252, 244, ${glow})`;
      ctx.beginPath();
      ctx.arc(P[N - 1].x, P[N - 1].y, 5 * S2, 0, TAU);
      ctx.fill();
    }
    const q4 = age / 240;
    if (q4 < 1) {
      ctx.fillStyle = `rgba(255, 252, 244, ${0.12 * (1 - q4)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
}

let prev = performance.now();
function frame(now) {
  prev = now;
  render(now);
  requestAnimationFrame(frame);
}

stage.addEventListener('click', () => fire(1));

let lastMove = { t: 0, x: 0, y: 0, fast: false };
window.addEventListener('pointermove', (e) => {
  const now = performance.now();
  const dt = now - lastMove.t;
  if (dt > 0 && dt < 120) {
    const speed = Math.hypot(e.clientX - lastMove.x, e.clientY - lastMove.y) / (dt / 1000);
    if (speed > 2600) {
      if (lastMove.fast) fire(Math.max(0.8, Math.min(1.15, speed / 2800)));
      lastMove.fast = true;
    } else {
      lastMove.fast = false;
    }
  } else {
    lastMove.fast = false;
  }
  lastMove.t = now;
  lastMove.x = e.clientX;
  lastMove.y = e.clientY;
});

window.addEventListener('resize', layout);
layout();
render(performance.now());
requestAnimationFrame(frame);
