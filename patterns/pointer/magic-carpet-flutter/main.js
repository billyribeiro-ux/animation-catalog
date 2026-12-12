/**
 * Magic carpet flutter. A woven kilim with real mass chases the pointer on a damped
 * spring over a dusk city. Velocity banks it into a roll and pitch, a travelling
 * flutter wave pitches and ripples the weave, the end tassels trail the turn, and
 * everything settles into a flat bobbing hover when the pointer rests.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STIFF = 16; // spring stiffness pulling the carpet toward the pointer
const DAMP = 7; // spring damping; lower values chase and overshoot longer
const ROLL_MAX = 0.42; // deepest bank a fast sweep can roll the carpet into (radians)
const WAVE_BASE = 5; // flutter amplitude while the carpet hovers still (px)
const WAVE_TRAVEL = 24; // extra flutter amplitude at full sweep speed (px)
const FRINGE_LEN = 22; // tassel strand length (px)
const OFFSET_X = 18; // the carpet parks this far right of the pointer
const OFFSET_Y = 48; // and this far below it, so the weave clears the copy block
// ---------------------------------------------------------------------------------------------

const CARPET_W = 620;
const CARPET_H = 300;
const NU = 9;
const NV = 5;
const STAR_SAFE = { x: 40, y: 36, w: 500, h: 290 }; // no stars inside the copy block

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const staticCanvas = document.createElement('canvas');
const sctx = staticCanvas.getContext('2d');

let W = 1;
let H = 1;
let DPR = 1;
let beacons = [];
let clock0 = performance.now();
let lastT = 0;
const now = () => (performance.now() - clock0) / 1000;

const pointer = { x: 640, y: 360 };
let cx = pointer.x + OFFSET_X;
let cy = pointer.y + OFFSET_Y;
let vx = 0;
let vy = 0;
let roll = 0;
let pitch = 0;
let yaw = 0;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const xs = new Float32Array(NU * NV);
const ys = new Float32Array(NU * NV);
const lights = new Float32Array(NU * NV);

function buildStatic() {
  staticCanvas.width = Math.round(W * DPR);
  staticCanvas.height = Math.round(H * DPR);
  const c = sctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#241a3c');
  sky.addColorStop(0.42, '#4a2a52');
  sky.addColorStop(0.66, '#8a4656');
  sky.addColorStop(0.82, '#c96f4a');
  sky.addColorStop(0.95, '#eda05f');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  const glow = c.createRadialGradient(W * 0.6, 540, 20, W * 0.6, 540, 320);
  glow.addColorStop(0, 'rgba(255,190,110,0.4)');
  glow.addColorStop(1, 'rgba(255,190,110,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 80; i++) {
    const x = rnd() * W;
    const y = rnd() * 280;
    if (x > STAR_SAFE.x && x < STAR_SAFE.x + STAR_SAFE.w && y < STAR_SAFE.y + STAR_SAFE.h) continue;
    c.globalAlpha = 0.3 + rnd() * 0.5;
    c.fillStyle = '#f4e8d8';
    c.beginPath();
    c.arc(x, y, 0.8 + rnd() * 1.1, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  c.fillStyle = '#f8ecd2';
  c.beginPath();
  c.arc(1085, 118, 34, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#241a3c';
  c.beginPath();
  c.arc(1072, 110, 30, 0, Math.PI * 2);
  c.fill();
  const towers = [];
  c.fillStyle = '#41284e';
  let x = -20;
  while (x < W) {
    const bw = 70 + rnd() * 110;
    const bh = 120 + rnd() * 160;
    c.fillRect(x, H - bh, bw, bh);
    x += bw + 8 + rnd() * 30;
  }
  x = -30;
  while (x < W) {
    const bw = 80 + rnd() * 120;
    const bh = 170 + rnd() * 240;
    towers.push({ x, top: H - bh, w: bw, h: bh });
    c.fillStyle = '#1e1530';
    c.fillRect(x, H - bh, bw, bh);
    x += bw + 14 + rnd() * 36;
  }
  for (const t of towers) {
    for (let gx = t.x + 8; gx < t.x + t.w - 10; gx += 16) {
      for (let gy = t.top + 10; gy < H - 24; gy += 22) {
        if (rnd() < 0.28) {
          c.fillStyle = rnd() < 0.2 ? 'rgba(255,217,160,0.95)' : 'rgba(242,178,99,0.8)';
          c.fillRect(gx, gy, 5, 8);
        }
      }
    }
    if (t.h > 300 && beacons.length < 3) {
      c.strokeStyle = '#1e1530';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(t.x + t.w / 2, t.top);
      c.lineTo(t.x + t.w / 2, t.top - 42);
      c.stroke();
      beacons.push({ x: t.x + t.w / 2, y: t.top - 44 });
    }
  }
  const haze = c.createLinearGradient(0, 520, 0, 660);
  haze.addColorStop(0, 'rgba(237,160,95,0)');
  haze.addColorStop(0.5, 'rgba(237,160,95,0.14)');
  haze.addColorStop(1, 'rgba(237,160,95,0)');
  c.fillStyle = haze;
  c.fillRect(0, 520, W, 140);
}

function drawCarpet(t, speed, bob, amp) {
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  for (let j = 0; j < NV; j++) {
    for (let i = 0; i < NU; i++) {
      const u = i / (NU - 1);
      const v = j / (NV - 1);
      const lx = (u - 0.5) * CARPET_W;
      const ly = (v - 0.5) * CARPET_H * 0.62;
      let z = Math.sin(u * 7.2 - t * 5.2 + v * 2.4) * amp * (0.5 + 0.5 * v);
      if (i === 0 || i === NU - 1) z += Math.sin(t * 3.1 + v * 2.2) * amp * 0.4;
      const id = j * NU + i;
      xs[id] = cx + lx * cosYaw + z * 0.3 * sinYaw;
      ys[id] = cy + bob + ly * Math.cos(roll) + z * 0.85 + lx * Math.sin(pitch) * 0.5;
      lights[id] = clamp(0.66 + 0.3 * (z / (amp * 1.4)) - Math.abs(roll) * 0.25, 0.34, 1);
    }
  }
  // underside silhouette gives the weave thickness
  ctx.fillStyle = 'rgba(15,8,28,0.4)';
  ctx.beginPath();
  for (let i = 0; i < NU; i++) {
    const id = i;
    if (i === 0) ctx.moveTo(xs[id], ys[id] + 14);
    else ctx.lineTo(xs[id], ys[id] + 14);
  }
  for (let i = NU - 1; i >= 0; i--) {
    const id = (NV - 1) * NU + i;
    ctx.lineTo(xs[id], ys[id] + 14);
  }
  ctx.closePath();
  ctx.fill();

  const borderA = [226, 213, 184];
  const borderB = [122, 81, 56];
  const madder = [165, 56, 46];
  const indigo = [44, 58, 110];
  const accent = [217, 142, 63];
  for (let j = 0; j < NV - 1; j++) {
    for (let i = 0; i < NU - 1; i++) {
      const a = j * NU + i;
      const b = a + 1;
      const d = a + NU;
      const e = d + 1;
      const mx = (xs[a] + xs[b] + xs[d] + xs[e]) / 4;
      const my = (ys[a] + ys[b] + ys[d] + ys[e]) / 4;
      const px = [xs[a], xs[b], xs[e], xs[d]].map((x) => mx + (x - mx) * 1.04);
      const py = [ys[a], ys[b], ys[e], ys[d]].map((y) => my + (y - my) * 1.04);
      const edge = j === 0 || j === NV - 2;
      const base = edge ? (i % 2 ? borderA : borderB) : madder;
      const k = (lights[a] + lights[b] + lights[d] + lights[e]) / 4;
      ctx.fillStyle = `rgb(${(base[0] * k) | 0},${(base[1] * k) | 0},${(base[2] * k) | 0})`;
      ctx.beginPath();
      ctx.moveTo(px[0], py[0]);
      ctx.lineTo(px[1], py[1]);
      ctx.lineTo(px[2], py[2]);
      ctx.lineTo(px[3], py[3]);
      ctx.closePath();
      ctx.fill();
      if (!edge && (i + j) % 2 === 0) {
        ctx.fillStyle = `rgb(${(indigo[0] * k) | 0},${(indigo[1] * k) | 0},${(indigo[2] * k) | 0})`;
        ctx.beginPath();
        ctx.moveTo(mx, my + (py[0] - my) * 0.52);
        ctx.lineTo(mx + (px[1] - mx) * 0.52, my);
        ctx.lineTo(mx, my + (py[2] - my) * 0.52);
        ctx.lineTo(mx + (px[3] - mx) * 0.52, my);
        ctx.closePath();
        ctx.fill();
      } else if (!edge && i % 4 === 2 && j === 2) {
        ctx.fillStyle = `rgb(${(accent[0] * k) | 0},${(accent[1] * k) | 0},${(accent[2] * k) | 0})`;
        ctx.beginPath();
        ctx.moveTo(mx, my + (py[0] - my) * 0.3);
        ctx.lineTo(mx + (px[1] - mx) * 0.3, my);
        ctx.lineTo(mx, my + (py[2] - my) * 0.3);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  ctx.strokeStyle = 'rgba(40,20,20,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let j = 0; j < NV; j++) {
    for (let i = 0; i < NU; i++) {
      const id = j * NU + i;
      if (i === 0) ctx.moveTo(xs[id], ys[id]);
      else ctx.lineTo(xs[id], ys[id]);
    }
  }
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      const id = j * NU + i;
      if (j === 0) ctx.moveTo(xs[id], ys[id]);
      else ctx.lineTo(xs[id], ys[id]);
    }
  }
  ctx.stroke();

  for (const end of [0, NU - 1]) {
    for (let k = 0; k < 12; k++) {
      const f = k / 11;
      const pos = f * (NV - 1);
      const j0 = Math.floor(pos);
      const j1 = Math.min(NV - 1, j0 + 1);
      const fq = pos - j0;
      const bx = xs[j0 * NU + end] * (1 - fq) + xs[j1 * NU + end] * fq;
      const by = ys[j0 * NU + end] * (1 - fq) + ys[j1 * NU + end] * fq;
      const sway = Math.sin(t * 4 + k * 1.7) * 4;
      const tx = bx - vx * 0.055 + sway * 0.5;
      const ty = by + FRINGE_LEN + Math.sin(t * 5.2 + k) * amp * 0.3 + sway;
      ctx.strokeStyle = k % 2 ? 'rgba(226,213,184,0.85)' : 'rgba(122,81,56,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + (tx - bx) * 0.3, by + FRINGE_LEN * 0.55, tx, ty);
      ctx.stroke();
    }
  }
}

function frame() {
  const t = now();
  const dt = Math.min(0.033, Math.max(0.001, t - lastT));
  lastT = t;
  const tx = pointer.x + OFFSET_X;
  const ty = pointer.y + OFFSET_Y;
  const steps = 2;
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    vx += (STIFF * (tx - cx) - DAMP * vx) * h;
    vy += (STIFF * (ty - cy) - DAMP * vy) * h;
    cx += vx * h;
    cy += vy * h;
  }
  const speed = Math.hypot(vx, vy);
  roll += (clamp(-vx * 0.0016, -ROLL_MAX, ROLL_MAX) - roll) * Math.min(1, 8 * dt);
  pitch += (clamp(vy * 0.0013, -0.22, 0.22) - pitch) * Math.min(1, 8 * dt);
  yaw += (clamp(vx * 0.0005, -0.16, 0.16) - yaw) * Math.min(1, 6 * dt);
  const amp = WAVE_BASE + WAVE_TRAVEL * Math.pow(Math.min(1, speed / 650), 0.8);
  const bob = Math.sin(t * 1.3) * 5;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(staticCanvas, 0, 0, W, H);
  beacons.forEach((b, i) => {
    ctx.globalAlpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + i * 2));
    ctx.fillStyle = '#e2543a';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });
  if (speed > 150) {
    const a = Math.min(0.3, ((speed - 150) / 500) * 0.3);
    ctx.strokeStyle = `rgba(255,228,190,${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const ly = (k - 2) * 30 * Math.cos(roll);
      const x1 = cx - vx * 0.1 - (k % 2) * 26;
      const y1 = cy + bob + ly;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - (60 + speed * 0.08), y1);
    }
    ctx.stroke();
  }
  drawCarpet(t, speed, bob, amp);
  requestAnimationFrame(frame);
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  beacons = [];
  buildStatic();
}

window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});
window.addEventListener('resize', layout);
layout();
document.fonts.ready.then(buildStatic);
requestAnimationFrame(frame);
