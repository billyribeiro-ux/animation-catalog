/**
 * Persistence-of-vision hologram fan. Three blade arms carry a rail of leds; as the rotor
 * spins, every led flashes the colour of the photograph at its own polar address. Flashes
 * land in an afterglow buffer that decays between frames, so the arcs smear into one stable
 * round image — the way a real POV fan shows a photo hovering in mid-air. Motion is
 * integrated in wall-clock sub-steps so the sweep stays correct even when frames are slow.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLADES = 3; // spinning blade arms
const LEDS = 78; // leds per blade = radial resolution
const RPM = 240; // rotor speed
const AFTERGLOW = 7; // per-second decay of the persistence buffer
const MAX_SWEEP = 0.24; // radians of arc one led covers per sub-step
const SAMPLE = 256; // resolution of the sampled photograph
const DIP_CYCLE = 3.4; // seconds between successive blade dips
const WARMUP = 2.4; // seconds of spin simulated before the first paint
// -----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-fan]');
const rpmReadout = document.querySelector('[data-rpm]');
const lockReadout = document.querySelector('[data-lock]');
const ctx = canvas.getContext('2d');
const glow = document.createElement('canvas');
const gctx = glow.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let R = 100;
let backdrop = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  glow.width = canvas.width;
  glow.height = canvas.height;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.lineCap = 'round';
  gctx.lineCap = 'round';
  cx = width * 0.66;
  cy = height * 0.52;
  R = Math.min(width * 0.3, height * 0.37);
  backdrop = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.6);
  backdrop.addColorStop(0, 'rgba(36, 50, 64, 0.85)');
  backdrop.addColorStop(0.55, 'rgba(18, 26, 36, 0.32)');
  backdrop.addColorStop(1, 'rgba(6, 7, 10, 0)');
}
new ResizeObserver(layout).observe(hero);
layout();

// The photograph, cover-fit into a square we sample in polar coordinates.
const sampler = document.createElement('canvas');
sampler.width = SAMPLE;
sampler.height = SAMPLE;
const sctx = sampler.getContext('2d', { willReadFrequently: true });
let pixels = null;

function sampleAt(angle, radial) {
  const half = SAMPLE / 2 - 1;
  const px = Math.min(SAMPLE - 1, Math.max(0, Math.round(SAMPLE / 2 + Math.cos(angle) * radial * half)));
  const py = Math.min(SAMPLE - 1, Math.max(0, Math.round(SAMPLE / 2 + Math.sin(angle) * radial * half)));
  const i = (py * SAMPLE + px) * 4;
  return [pixels[i], pixels[i + 1], pixels[i + 2]];
}

let angle = 0;

// One blade's leds dip briefly on a slow cycle, like a dying driver channel.
function bladeDim(now, blade) {
  const cyc = ((now % DIP_CYCLE) / DIP_CYCLE) * BLADES;
  const index = Math.floor(cyc);
  const phase = cyc - index;
  if (index === blade && phase < 0.09) return 0.35 + (phase / 0.09) * 0.65;
  return 1;
}

function integrate(now, dt) {
  const omega = (RPM * TAU) / 60;
  const flicker = 0.9 + 0.1 * Math.sin(now * 41);
  const sweepTotal = omega * dt;
  const substeps = Math.max(1, Math.min(34, Math.ceil(sweepTotal / MAX_SWEEP)));
  const step = sweepTotal / substeps;
  const ledWidth = (R / LEDS) * 1.3;
  for (let s = 0; s < substeps; s++) {
    const from0 = angle;
    angle += step;
    for (let b = 0; b < BLADES; b++) {
      const offset = (b * TAU) / BLADES;
      const dim = bladeDim(now, b) * flicker;
      const from = from0 + offset;
      const to = from + step;
      const mid = from + step / 2;
      for (let i = 0; i < LEDS; i++) {
        const radial = (i + 0.7) / LEDS;
        const [r, g, bl] = sampleAt(mid, radial);
        const boost = (0.5 + 0.5 * radial) * dim * 1.15;
        gctx.strokeStyle = `rgb(${Math.min(255, r * boost) | 0}, ${Math.min(255, g * boost) | 0}, ${Math.min(255, bl * boost) | 0})`;
        gctx.lineWidth = ledWidth;
        gctx.beginPath();
        gctx.arc(cx, cy, radial * R, from, to);
        gctx.stroke();
      }
    }
  }
}

// The opaque arms block their slice of the afterglow as they pass.
function eraseArms() {
  gctx.globalCompositeOperation = 'destination-out';
  for (let b = 0; b < BLADES; b++) {
    gctx.save();
    gctx.translate(cx, cy);
    gctx.rotate(angle + (b * TAU) / BLADES);
    gctx.beginPath();
    gctx.roundRect(R * 0.05, -6, R - R * 0.07, 12, 6);
    gctx.fill();
    gctx.restore();
  }
  gctx.globalCompositeOperation = 'source-over';
}

function decay(dt) {
  gctx.globalCompositeOperation = 'destination-out';
  gctx.fillStyle = `rgba(0, 0, 0, ${1 - Math.exp(-dt * AFTERGLOW)})`;
  gctx.fillRect(0, 0, width, height);
  gctx.globalCompositeOperation = 'source-over';
}

function drawHardware() {
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(glow, 0, 0, width, height);

  for (let b = 0; b < BLADES; b++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + (b * TAU) / BLADES);
    ctx.fillStyle = 'rgba(8, 10, 14, 0.96)';
    ctx.beginPath();
    ctx.roundRect(R * 0.06, -4.5, R - R * 0.08, 9, 4.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(110, 231, 216, 0.2)';
    ctx.fillRect(R * 0.1, -5.6, R - R * 0.14, 1.4);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.09, 0, TAU);
  ctx.fillStyle = '#0a0c10';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(110, 231, 216, 0.35)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 2.5, 0, TAU);
  ctx.fillStyle = '#6ee7d8';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, R + 8, 0, TAU);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// Pre-roll the rotor so the disc is fully formed in the first captured frame.
function spin(seconds) {
  const step = MAX_SWEEP / ((RPM * TAU) / 60);
  const steps = Math.ceil(seconds / step);
  for (let i = 0; i < steps; i++) {
    decay(step);
    integrate(i * step, step);
    eraseArms();
  }
}

const photo = new Image();
photo.src = '/assets/abstract-01.jpg';
photo.onload = () => {
  const side = Math.min(photo.width, photo.height);
  sctx.drawImage(photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side, 0, 0, SAMPLE, SAMPLE);
  pixels = sctx.getImageData(0, 0, SAMPLE, SAMPLE).data;
  spin(WARMUP);
  previous = performance.now();
  requestAnimationFrame(frame);
};

let previous = performance.now();
let readoutClock = 1;

function frame(now) {
  const dt = Math.min(0.12, (now - previous) / 1000);
  previous = now;
  const t = now / 1000;

  decay(dt);
  integrate(t, dt);
  eraseArms();
  drawHardware();

  readoutClock += dt;
  if (readoutClock > 0.14) {
    readoutClock = 0;
    rpmReadout.textContent = String(Math.round(RPM + Math.sin(t * 0.8) * 7));
    lockReadout.textContent = `${(97.4 + Math.sin(t * 1.7) * 1.6).toFixed(1)}%`;
  }

  requestAnimationFrame(frame);
}
