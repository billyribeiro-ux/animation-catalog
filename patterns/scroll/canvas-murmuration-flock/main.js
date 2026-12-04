/**
 * A starling murmuration driven by scroll.
 *
 * Three hundred boids run the classic cohesion / alignment / separation rules every frame.
 * Scroll progress does not move the birds directly — it moves their *destination*: chapter
 * one blends their targets into a loose drifting band, chapter two into a turning vortex
 * ring, chapter three into a fixed rising chevron. The sky, the sinking sun and the ridge
 * are also keyed to progress, so the whole dusk travels with the scroll while the flock
 * behaves like birds. The sim runs on requestAnimationFrame, so the gate should capture as
 * soon as a scroll jump lands rather than waiting for a still frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FLOCK = 300; // number of boids
const PERCEPTION = 54; // px: cohesion and alignment radius
const SEP_RADIUS = 22; // px: separation radius
const MAX_SPEED = 195; // px/s in the loose chapters
const FORM_SPEED = 115; // px/s ceiling while holding the formation
const CRUISE = 190; // px/s target speed toward a target
const MAX_FORCE = 360; // px/s^2 steering budget
const W_COHESION = 0.9;
const W_ALIGNMENT = 1.0;
const W_SEPARATION = 1.7;
const VORTEX_R = 0.21; // vortex ring radius as a fraction of min(w, h)
const WINDOWS = [[-0.06, 0.3], [0.36, 0.62], [0.7, 1.06]]; // caption visibility windows
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const captions = [...document.querySelectorAll('[data-caption]')];
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let width = 2;
let height = 2;
let ridge = null;

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smooth01 = (t) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

// Boid state, plus a per-bird depth for size and dimness.
const px = new Float32Array(FLOCK);
const py = new Float32Array(FLOCK);
const vx = new Float32Array(FLOCK);
const vy = new Float32Array(FLOCK);
const depth = new Float32Array(FLOCK);

function seedFlock() {
  for (let i = 0; i < FLOCK; i++) {
    px[i] = width * (0.2 + Math.random() * 0.6);
    py[i] = height * (0.3 + Math.random() * 0.3);
    const a = Math.random() * TAU;
    vx[i] = Math.cos(a) * 60;
    vy[i] = Math.sin(a) * 30;
    depth[i] = 0.6 + Math.random() * 0.75;
  }
}

function chapterWeights(p) {
  const x = p * 2;
  const w0 = 1 - smooth01(x);
  const w2 = smooth01(x - 1);
  return [w0, 1 - w0 - w2, w2];
}

// Weighted blend of the three chapter destinations for bird i.
function targetFor(i, p, w) {
  const bandX = width * 0.5 + Math.sin(p * 4.6 + i * 0.213) * width * 0.3;
  const bandY = height * 0.42 + Math.sin(i * 0.531 + p * 6.4) * height * 0.16;
  const ang = (i / FLOCK) * TAU + p * TAU * 1.5;
  const rv = Math.min(width, height) * VORTEX_R;
  const vorX = width * 0.55 + Math.cos(ang) * rv;
  const vorY = height * 0.45 + Math.sin(ang) * rv * 0.85;
  const s1 = Math.min(width * 0.62, height * 0.6);
  const gx = ((i / FLOCK) * 2 - 1) * 0.46;
  const gy = Math.abs(gx) * 0.5 - 0.14;
  const formX = width * 0.5 + gx * s1;
  const formY = height * 0.4 + gy * s1;
  return [
    w[0] * bandX + w[1] * vorX + w[2] * formX,
    w[0] * bandY + w[1] * vorY + w[2] * formY,
  ];
}

const steer = (out, dx, dy, speed, vx_i, vy_i) => {
  const d = Math.hypot(dx, dy) || 1;
  const sx = (dx / d) * speed - vx_i;
  const sy = (dy / d) * speed - vy_i;
  const m = Math.hypot(sx, sy) || 1;
  const f = Math.min(1, MAX_FORCE / m);
  out[0] += sx * f;
  out[1] += sy * f;
};

function simulate(dt, p) {
  const w = chapterWeights(p);
  const maxSpeed = MAX_SPEED + (FORM_SPEED - MAX_SPEED) * w[2];
  const perception = PERCEPTION * (1 - w[2] * 0.45); // pack tighter while holding the shape
  const sepRadius = SEP_RADIUS * (1 - w[2] * 0.4);
  const perception2 = perception * perception;
  const sep2 = sepRadius * sepRadius;
  const force = [0, 0];
  for (let i = 0; i < FLOCK; i++) {
    let count = 0;
    let cxs = 0;
    let cys = 0;
    let axs = 0;
    let ays = 0;
    let sxs = 0;
    let sys = 0;
    for (let j = 0; j < FLOCK; j++) {
      if (j === i) continue;
      const dx = px[j] - px[i];
      const dy = py[j] - py[i];
      const d2 = dx * dx + dy * dy;
      if (d2 > perception2) continue;
      count++;
      cxs += dx;
      cys += dy;
      axs += vx[j];
      ays += vy[j];
      if (d2 < sep2 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        sxs -= (dx / d) * (1 - d / sepRadius);
        sys -= (dy / d) * (1 - d / sepRadius);
      }
    }
    force[0] = 0;
    force[1] = 0;
    const cruise = CRUISE * (0.8 + depth[i] * 0.3);
    if (count > 0) {
      steer(force, cxs / count, cys / count, cruise, vx[i], vy[i]);
      force[0] *= W_COHESION;
      force[1] *= W_COHESION;
      const alX = axs / count;
      const alY = ays / count;
      const alM = Math.hypot(alX, alY) || 1;
      force[0] += ((alX / alM) * cruise - vx[i]) * W_ALIGNMENT * 1.6;
      force[1] += ((alY / alM) * cruise - vy[i]) * W_ALIGNMENT * 1.6;
    }
    steer(force, sxs, sys, cruise, vx[i], vy[i]);
    force[0] *= W_SEPARATION;
    force[1] *= W_SEPARATION;
    const [tx, ty] = targetFor(i, p, w);
    steer(force, tx - px[i], ty - py[i], cruise, vx[i], vy[i]);
    force[0] *= 4.2;
    force[1] *= 4.2;

    // Soft bounds.
    if (px[i] < 50) force[0] += (50 - px[i]) * 6;
    if (px[i] > width - 50) force[0] -= (px[i] - (width - 50)) * 6;
    if (py[i] < 60) force[1] += (60 - py[i]) * 6;
    if (py[i] > height * 0.8) force[1] -= (py[i] - height * 0.8) * 6;

    vx[i] += force[0] * dt;
    vy[i] += force[1] * dt;
    const sp = Math.hypot(vx[i], vy[i]) || 1;
    const cap = Math.min(maxSpeed * (0.75 + depth[i] * 0.35), maxSpeed);
    if (sp > cap) {
      vx[i] = (vx[i] / sp) * cap;
      vy[i] = (vy[i] / sp) * cap;
    } else if (sp < 42) {
      vx[i] = (vx[i] / sp) * 42;
      vy[i] = (vy[i] / sp) * 42;
    }
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;
  }
}

// Sky colours at dusk start and night end, lerped by progress.
const SKY = {
  top: [[35, 46, 77], [16, 23, 43]],
  mid: [[110, 90, 114], [64, 52, 74]],
  hor: [[232, 154, 102], [150, 84, 58]],
};
const mixRGB = (pair, t) => {
  const a = pair[0];
  const b = pair[1];
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
};

function drawSky(p) {
  const horizonY = height * 0.78;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, mixRGB(SKY.top, p));
  grad.addColorStop(0.55, mixRGB(SKY.mid, p));
  grad.addColorStop(1, mixRGB(SKY.hor, p));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Sun sinking toward the ridge.
  const sunX = width * 0.74;
  const sunY = horizonY - 64 + p * 46;
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 110);
  glow.addColorStop(0, 'rgba(255, 214, 150, 0.4)');
  glow.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 110, sunY - 110, 220, 220);
  ctx.globalAlpha = 0.9 - p * 0.3;
  ctx.fillStyle = '#ffe9c8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 24, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Reed-bed ridge.
  if (ridge) {
    ctx.fillStyle = '#12151f';
    ctx.fill(ridge);
  }
}

function drawFlock() {
  const near = new Path2D();
  const far = new Path2D();
  for (let i = 0; i < FLOCK; i++) {
    const z = depth[i];
    const head = Math.atan2(vy[i], vx[i]);
    const noseX = px[i] + Math.cos(head) * 4 * z;
    const noseY = py[i] + Math.sin(head) * 4 * z;
    const len = 6.5 * z;
    const l1 = head + Math.PI - 0.55;
    const l2 = head + Math.PI + 0.55;
    const path = z > 0.95 ? near : far;
    path.moveTo(noseX, noseY);
    path.lineTo(px[i] + Math.cos(l1) * len, py[i] + Math.sin(l1) * len);
    path.moveTo(noseX, noseY);
    path.lineTo(px[i] + Math.cos(l2) * len, py[i] + Math.sin(l2) * len);
  }
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = '#0d1119';
  ctx.stroke(near);
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.3;
  ctx.stroke(far);
  ctx.globalAlpha = 1;
}

function buildRidge() {
  ridge = new Path2D();
  const horizonY = height * 0.78;
  ridge.moveTo(0, height);
  ridge.lineTo(0, horizonY + 6);
  for (let x = 0; x <= width; x += 40) {
    const y =
      horizonY +
      14 +
      Math.sin(x * 0.006 + 1.3) * 10 +
      Math.sin(x * 0.017 + 4.1) * 5;
    ridge.lineTo(x, y);
  }
  ridge.lineTo(width, height);
  ridge.closePath();
}

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildRidge();
}

// Faint guides that make each chapter's destination legible while the flock travels.
function drawGuides(p) {
  const w = chapterWeights(p);
  const alpha = Math.max(w[1], w[2]) * 0.35;
  if (alpha < 0.02) return;
  ctx.save();
  ctx.strokeStyle = `rgba(240, 217, 174, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 8]);
  if (w[1] > 0.02) {
    const rv = Math.min(width, height) * VORTEX_R;
    ctx.beginPath();
    ctx.ellipse(width * 0.55, height * 0.45, rv, rv * 0.85, 0, 0, TAU);
    ctx.stroke();
  }
  if (w[2] > 0.02) {
    const s1 = Math.min(width * 0.62, height * 0.6);
    ctx.beginPath();
    for (let k = 0; k <= 40; k++) {
      const gx = ((k / 40) * 2 - 1) * 0.46;
      const gy = Math.abs(gx) * 0.5 - 0.14;
      const x = width * 0.5 + gx * s1;
      const y = height * 0.4 + gy * s1;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

let progress = 0;
let lastNow = 0;
function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  simulate(dt, progress);
  drawSky(progress);
  drawGuides(progress);
  drawFlock();
  requestAnimationFrame(frame);
}

function updateCaptions(p) {
  for (let i = 0; i < captions.length; i++) {
    const a = WINDOWS[i][0];
    const b = WINDOWS[i][1];
    const fin = smooth01((p - a) / 0.06);
    const fout = 1 - smooth01((p - b) / 0.08);
    const alpha = Math.min(fin, fout);
    const el = captions[i];
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha > 0.001 ? 'visible' : 'hidden';
    el.style.transform = `translate3d(0, ${((1 - fin) * 12).toFixed(1)}px, 0)`;
  }
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
    updateCaptions(progress);
    fill.style.transform = `scaleX(${progress.toFixed(4)})`;
  },
});

window.addEventListener('resize', layout);
layout();
seedFlock();
requestAnimationFrame((now) => {
  lastNow = now;
  requestAnimationFrame(frame);
});
