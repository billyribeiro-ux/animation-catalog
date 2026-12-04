/**
 * Verlet cloth flag. A grid of points is integrated with position-based dynamics and held
 * together by distance constraints; the wind force that ripples it is read from the scroll
 * velocity, so the strength and the direction of the breeze follow the visitor's scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 30; // cloth columns, hoist to fly end
const ROWS = 20; // cloth rows
const WIND_AMBIENT = 320; // base breeze force that keeps the cloth alive at rest
const WIND_GAIN = 2600; // extra force once the velocity multiplier reaches 1
const WIND_CLAMP = 1.6; // cap on the velocity multiplier
const VEL_REF = 2600; // px/s of scroll velocity that counts as a gale
const VEL_DECAY = 2.4; // how fast the remembered breeze fades, per second
const GRAVITY = 900; // downward force on every point
const ITERATIONS = 3; // constraint relaxation passes per substep
const DT = 1 / 120; // physics substep
const MAX_STEPS = 8; // substeps per rendered frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-wind]');
const fill = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let cloth = null;

function buildCloth() {
  const clothW = Math.min(width * 0.46, height * 0.72, 640);
  const clothH = clothW * 0.62;
  const anchorX = Math.max(width * 0.42, 330);
  const anchorY = height * 0.26;
  const spacingX = clothW / COLS;
  const spacingY = clothH / ROWS;
  const points = [];
  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      const x = anchorX + c * spacingX;
      const y = anchorY + r * spacingY;
      points.push({ x, y, z: 0, ox: x, oy: y, oz: 0, pin: c === 0 });
    }
  }
  const links = [];
  const at = (r, c) => r * (COLS + 1) + c;
  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      if (c < COLS) links.push([at(r, c), at(r, c + 1), spacingX]);
      if (r < ROWS) links.push([at(r, c), at(r + 1, c), spacingY]);
      if (c < COLS && r < ROWS) links.push([at(r, c), at(r + 1, c + 1), Math.hypot(spacingX, spacingY)]);
    }
  }
  return { points, links, clothW, clothH, anchorX, anchorY };
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cloth = buildCloth();
}

const wind = { strength: WIND_AMBIENT, vel: 0, target: 0, time: 0 };

function step(dt) {
  const { points, links } = cloth;
  wind.time += dt;
  wind.vel += (wind.target - wind.vel) * Math.min(1, dt * 3.5);
  wind.target *= Math.exp(-dt * VEL_DECAY);
  const dir = wind.vel < -60 ? -1 : 1;
  const boost = Math.min(WIND_CLAMP, Math.abs(wind.vel) / VEL_REF);
  wind.strength = (WIND_AMBIENT + boost * WIND_GAIN) * dir;
  const t = wind.time;
  const speed = 2.4 + boost * 3.4;
  for (const p of points) {
    if (p.pin) continue;
    const travel = p.x * 0.016 - t * speed * dir;
    const gust = 0.62 + 0.5 * Math.sin(travel) * Math.sin(p.y * 0.02 + t * 1.9);
    const ax = wind.strength * gust;
    const ay = -GRAVITY + wind.strength * 0.24 * Math.sin(travel * 1.35 + p.y * 0.028);
    const az = wind.strength * 0.55 * Math.sin(travel * 0.8 + 1.7) * (0.25 + (p.x - cloth.anchorX) / cloth.clothW);
    const nx = p.x + (p.x - p.ox) * 0.985 + ax * dt * dt;
    const ny = p.y + (p.y - p.oy) * 0.985 + ay * dt * dt;
    const nz = p.z + (p.z - p.oz) * 0.985 + az * dt * dt;
    p.ox = p.x;
    p.oy = p.y;
    p.oz = p.z;
    p.x = nx;
    p.y = ny;
    p.z = nz;
  }
  for (let k = 0; k < ITERATIONS; k++) {
    for (const [a, b, rest] of links) {
      const pa = points[a];
      const pb = points[b];
      if (pa.pin && pb.pin) continue;
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dz = pb.z - pa.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
      const diff = (d - rest) / d;
      if (pa.pin) {
        pb.x -= dx * diff;
        pb.y -= dy * diff;
        pb.z -= dz * diff;
      } else if (pb.pin) {
        pa.x += dx * diff;
        pa.y += dy * diff;
        pa.z += dz * diff;
      } else {
        const h = diff * 0.5;
        pa.x += dx * h;
        pa.y += dy * h;
        pa.z += dz * h;
        pb.x -= dx * h;
        pb.y -= dy * h;
        pb.z -= dz * h;
      }
    }
  }
}

function render() {
  const { points, clothW, clothH, anchorX, anchorY } = cloth;
  ctx.clearRect(0, 0, width, height);

  // Pole and finial.
  const capY = anchorY - 26;
  ctx.fillStyle = '#241d15';
  ctx.fillRect(anchorX - 3, capY, 6, height - capY);
  ctx.beginPath();
  ctx.arc(anchorX, capY, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#b8451a';
  ctx.fill();

  // Cloth: one shaded quad per cell, lit by the out-of-plane component of its normal.
  const aspect = clothW / clothH;
  const at = (r, c) => points[r * (COLS + 1) + c];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p00 = at(r, c);
      const p10 = at(r, c + 1);
      const p11 = at(r + 1, c + 1);
      const p01 = at(r + 1, c);
      const e1x = p10.x - p00.x;
      const e1y = p10.y - p00.y;
      const e1z = p10.z - p00.z;
      const e2x = p01.x - p00.x;
      const e2y = p01.y - p00.y;
      const e2z = p01.z - p00.z;
      const cx = e1y * e2z - e1z * e2y;
      const cy = e1z * e2x - e1x * e2z;
      const cz = e1x * e2y - e1y * e2x;
      const len = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1;
      const facing = cz / len;
      const light = Math.max(0.34, Math.min(1.18, 0.66 + facing * 0.62));
      const u = (c + 0.5) / COLS;
      const v = (r + 0.5) / ROWS;
      const dx = (u - 0.62) * aspect;
      const dy = v - 0.44;
      const disc = Math.exp(-(dx * dx + dy * dy) / 0.026);
      const fr = 166 + disc * 80;
      const fg = 44 + disc * 192;
      const fb = 30 + disc * 184;
      ctx.fillStyle = `rgb(${Math.round(fr * light)}, ${Math.round(fg * light)}, ${Math.round(fb * light)})`;
      ctx.beginPath();
      ctx.moveTo(p00.x, p00.y);
      ctx.lineTo(p10.x, p10.y);
      ctx.lineTo(p11.x, p11.y);
      ctx.lineTo(p01.x, p01.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  const ms = (Math.abs(wind.strength) / 240).toFixed(1);
  readout.textContent = `WIND ${ms} m/s ${wind.strength < 0 ? '←' : '→'}`;
}

const state = { p: 0 };

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1.1,
    onUpdate(self) {
      wind.target = gsap.utils.clamp(-26000, 26000, self.getVelocity());
      gsap.set(fill, { scaleX: self.progress });
      state.p = self.progress;
    },
  },
}).to(state, { p: 1, duration: 1 }, 0);

window.addEventListener('resize', resize);
resize();
render();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const steps = Math.min(MAX_STEPS, Math.max(1, Math.round(dt / DT)));
  for (let i = 0; i < steps; i++) step(DT);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
