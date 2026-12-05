/**
 * Slalom carve driven by scroll.
 *
 * Scroll progress is the skier's distance down a top-down slalom course. The carve line is
 * a pure function of distance (a smooth S through every gate), so the gates, the groove in
 * the snow, the skier's edge angle and the spray fan around the skis can all be redrawn at
 * any progress. Snow sparkle keeps shimmering off the clock so the scene never freezes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GATES = 22;
const GATE_START = 620; // world units down the course of the first gate
const GATE_SPACING = 520; // world units between gates
const GATE_HALF = 118; // half the gate opening
const COURSE_AMPLITUDE = 290; // how far the gate line swings each side of centre
const COURSE_END_PAD = 820; // world units past the last gate to the finish
const SKIER_START = 260; // world distance of the skier at progress 0
const TRAIL_LENGTH = 880; // world units of carve groove kept in the snow
const SNOW = '#dbe6ef';
const SNOW_SHADE = '#c3d3e2';
const INK = '#22303c';
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gateEl = document.querySelector('[data-gate]');
const runEl = document.querySelector('[data-run]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const state = { p: 0 };
let width = 1;
let height = 1;
let scale = 1;
let centreX = 0;
let skierScreenY = 0;
let blotches = [];
let sparkles = [];
let trees = [];

const COURSE_END = GATE_START + (GATES - 1) * GATE_SPACING + COURSE_END_PAD;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoother = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function layout() {
  width = Math.max(1, canvas.clientWidth);
  height = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = clamp(Math.min(width / 950, height / 760), 0.5, 1.35);
  centreX = width / 2;
  skierScreenY = height * 0.62;

  const random = mulberry32(5);
  blotches = [];
  for (let index = 0; index < 46; index++) {
    blotches.push({ x: random(), y: random() * 256, rx: 24 + random() * 90, ry: 14 + random() * 46 });
  }
  sparkles = [];
  for (let index = 0; index < 110; index++) {
    sparkles.push({ x: random() * width, y: random() * height, tw: random() * 6.28, r: 0.7 + random() * 1.4 });
  }
  trees = [];
  for (let d = 120; d < COURSE_END + 900; d += 90 + random() * 130) {
    const side = random() < 0.5 ? -1 : 1;
    trees.push({ d, x: side * (452 + random() * 150), s: 16 + random() * 22 });
  }
}

const gateDistance = (gate) => GATE_START + gate * GATE_SPACING;
const gateX = (gate) => (gate % 2 === 0 ? -1 : 1) * COURSE_AMPLITUDE * (0.74 + 0.26 * Math.sin(gate * 0.83));

// The carve line: world x of the ski at distance d. Straight until the first gate, then a
// smooth S-curve from every gate to the next.
function pathX(d) {
  if (d <= gateDistance(0)) return 0;
  const last = GATES - 1;
  if (d >= gateDistance(last)) {
    const t = smoother((d - gateDistance(last)) / (COURSE_END - gateDistance(last)));
    return gateX(last) * (1 - t) + gateX(last) * 0.35 * t;
  }
  let gate = 0;
  while (gate < last - 1 && d >= gateDistance(gate + 1)) gate++;
  const t = smoother((d - gateDistance(gate)) / GATE_SPACING);
  return gateX(gate) + (gateX(gate + 1) - gateX(gate)) * t;
}

// Edge angle: world x change per unit of distance travelled.
const carveAt = (d) => (pathX(d + 9) - pathX(d - 9)) / 18;

const worldY = (d) => skierScreenY - (d - skierDistance()) * scale;
function skierDistance() {
  return SKIER_START + state.p * (COURSE_END - SKIER_START);
}

function drawSnow() {
  ctx.fillStyle = SNOW;
  ctx.fillRect(0, 0, width, height);
  // Rolling blotches anchored to the slope so the snow visibly climbs past.
  const offset = ((-skierDistance() * scale) % 256 + 256) % 256;
  ctx.fillStyle = SNOW_SHADE;
  for (const blotch of blotches) {
    let y = (blotch.y + offset) % 256;
    while (y < height) {
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.ellipse(blotch.x * width, y, blotch.rx, blotch.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      y += 256;
    }
  }
  ctx.globalAlpha = 1;

  // Shading into the tree walls on both sides.
  const wallShade = ctx.createLinearGradient(0, 0, width, 0);
  wallShade.addColorStop(0, 'rgba(96, 128, 152, 0.4)');
  wallShade.addColorStop(0.14, 'rgba(96, 128, 152, 0)');
  wallShade.addColorStop(0.86, 'rgba(96, 128, 152, 0)');
  wallShade.addColorStop(1, 'rgba(96, 128, 152, 0.4)');
  ctx.fillStyle = wallShade;
  ctx.fillRect(0, 0, width, height);
}

function drawTrees() {
  const range = height / scale + 400;
  const dSkier = skierDistance();
  ctx.fillStyle = '#2b434c';
  for (const tree of trees) {
    const delta = tree.d - dSkier;
    if (delta < -range || delta > range) continue;
    const x = centreX + tree.x * scale;
    const y = worldY(tree.d);
    const s = tree.s * scale;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.42, y);
    ctx.lineTo(x, y - s * 1.7);
    ctx.lineTo(x + s * 0.42, y);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - s * 0.34, y - s * 0.9);
    ctx.lineTo(x, y - s * 2.1);
    ctx.lineTo(x + s * 0.34, y - s * 0.9);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGates() {
  const dSkier = skierDistance();
  const first = clamp(Math.floor((dSkier - 140 - GATE_START) / GATE_SPACING) - 1, 0, GATES - 1);
  const last = clamp(Math.ceil((dSkier + height / scale + GATE_START) / GATE_SPACING) + 1, 0, GATES - 1);
  const nextGate = clamp(Math.ceil((dSkier - GATE_START) / GATE_SPACING), 0, GATES - 1);
  for (let gate = first; gate <= last; gate++) {
    const y = worldY(gateDistance(gate));
    if (y < -60 || y > height + 60) continue;
    const passed = dSkier > gateDistance(gate) + 70;
    const isNext = gate === nextGate && !passed;
    const color = gate % 2 === 0 ? '#2b5fd9' : '#d94f2b';
    const alpha = passed ? 0.32 : 1;
    ctx.globalAlpha = alpha;
    for (const side of [-1, 1]) {
      const x = centreX + (gateX(gate) + side * GATE_HALF) * scale;
      // Pole base and pennant flying downhill.
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x, y, 5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y - 1);
      ctx.lineTo(x, y - 30 * scale);
      ctx.lineTo(x + side * 20 * scale, y - 23 * scale);
      ctx.closePath();
      ctx.fill();
      if (isNext) {
        ctx.strokeStyle = 'rgba(20, 30, 40, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(x, y, 22 * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.globalAlpha = 1;
  }
}

function drawTrail() {
  const dSkier = skierDistance();
  const steps = 64;
  for (let index = 0; index < steps; index++) {
    const d = dSkier - index * (TRAIL_LENGTH / steps);
    if (d < SKIER_START * 0.4) break;
    const fade = 1 - index / steps;
    const angle = Math.atan(carveAt(d) * 1);
    const x = centreX + pathX(d) * scale;
    const y = worldY(d);
    ctx.globalAlpha = fade * 0.6;
    ctx.fillStyle = '#6f96b5';
    const nx = Math.cos(angle) * 7;
    const ny = Math.sin(angle) * 7;
    ctx.beginPath();
    ctx.arc(x + nx, y + ny, 2.4, 0, Math.PI * 2);
    ctx.arc(x - nx, y - ny, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSkier(now) {
  const dSkier = skierDistance();
  const carve = carveAt(dSkier);
  const angle = Math.atan(carve);
  const x = centreX + pathX(dSkier) * scale;
  const y = skierScreenY;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  // Two skis, rolled onto their edges with the carve.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#141f28';
  ctx.beginPath();
  ctx.roundRect(-30, -13, 60, 7, 3.5);
  ctx.roundRect(-30, 6, 60, 7, 3.5);
  ctx.fill();
  ctx.restore();

  // Spray fan: stronger the harder the edge bites, flickering off the clock.
  const intensity = clamp((Math.abs(carve) - 0.06) / 0.42, 0, 1);
  if (intensity > 0.03) {
    const side = Math.sign(carve) || 1;
    const tailX = x - sin * 28;
    const tailY = y - cos * 28;
    for (let index = 0; index < 52; index++) {
      const seed = index * 12.9898;
      const r1 = Math.abs(Math.sin(seed)) % 1;
      const r2 = Math.abs(Math.sin(seed * 1.7 + 4.1)) % 1;
      const spread = side * (0.85 + r1 * 1.15);
      const reach = (14 + r2 * 58) * intensity * scale;
      const jitter = Math.sin(now * 0.012 + index * 2.1) * 2.4;
      const dirX = sin + cos * spread;
      const dirY = cos - sin * spread;
      const px = tailX + dirX * reach + jitter;
      const py = tailY + dirY * reach;
      ctx.globalAlpha = intensity * (0.22 + r1 * 0.4);
      ctx.fillStyle = r2 > 0.6 ? '#ffffff' : '#9dc2dd';
      ctx.beginPath();
      ctx.arc(px, py, 1.5 + r2 * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Racer: jacket, helmet, poles.
  ctx.fillStyle = '#d94f2b';
  ctx.beginPath();
  ctx.arc(x, y, 11 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2731';
  ctx.beginPath();
  ctx.arc(x + sin * 4, y - cos * 4, 5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#31414e';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * 8 * scale, y);
    ctx.lineTo(x + side * 17 * scale, y + 18 * scale);
    ctx.stroke();
  }
}

function drawSparkles(now) {
  ctx.fillStyle = '#ffffff';
  for (let index = 0; index < sparkles.length; index++) {
    const sparkle = sparkles[index];
    const glow = Math.sin(now * 0.002 + sparkle.tw);
    if (glow < 0.2) continue;
    ctx.globalAlpha = (glow - 0.2) * 0.6;
    ctx.beginPath();
    ctx.arc(sparkle.x, sparkle.y, sparkle.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFinish() {
  const dSkier = skierDistance();
  const y = worldY(COURSE_END - 140);
  if (y < -80 || y > height + 80) return;
  const half = 330 * scale;
  const cell = 14 * scale;
  const cols = Math.ceil((half * 2) / cell);
  for (let cIndex = 0; cIndex < cols; cIndex++) {
    for (let rowIndex = 0; rowIndex < 2; rowIndex++) {
      ctx.fillStyle = (cIndex + rowIndex) % 2 === 0 ? '#182430' : '#f2f6fa';
      ctx.fillRect(centreX - half + cIndex * cell, y - (1 - rowIndex) * cell, cell, cell);
    }
  }
}

function draw(now) {
  drawSnow();
  drawFinish();
  drawTrees();
  drawGates();
  drawTrail();
  drawSkier(now);
  drawSparkles(now);
}

function updateReadout(p) {
  const dSkier = skierDistance();
  const gate = clamp(Math.floor((dSkier - GATE_START) / GATE_SPACING) + 1, 1, GATES);
  gateEl.textContent = String(gate).padStart(2, '0');
  runEl.textContent = `${Math.round(p * 100)}%`;
  gsap.set(fillEl, { scaleX: p });
}

new ResizeObserver(layout).observe(canvas.parentElement);
layout();

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    state.p = self.progress;
    updateReadout(self.progress);
  },
});
updateReadout(state.p);

function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
