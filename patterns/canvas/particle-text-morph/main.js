/**
 * Particle text morph: 800 micro-particles sample two bold geometric words offscreen and
 * smoothly morph between them with vortex scatter impulses and spring-damped arrival.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['FORM', 'FLOW']; // words cycled by the particle swarm
const PARTICLE_COUNT = 800; // number of micro-particles forming each word
const CYCLE_HALF_SEC = 2.1; // seconds per word morph cycle
const FIRST_SWITCH_SEC = 0.55; // early initial morph so motion is clear soon after load
const SPRING_K = 46; // spring stiffness pulling particles to letter targets
const DAMPING = 7.4; // velocity damping coefficient for smooth overshoot-free settle
const IMPULSE = 360; // tangential burst speed applied when switching words
const PARTICLE_RADIUS = 2.35; // micro-particle radius in CSS pixels
const BG_COLOR = '#0c0d11';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const wordEl = document.querySelector('[data-word]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let targetSets = [[], []];
let activeWordIdx = 0;
let lastSwitchCount = -1;
let simTime = 0;
let ready = false;

let seed = 7919;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-allocated flat particle state arrays for zero-allocation animation frames.
const px = new Float32Array(PARTICLE_COUNT);
const py = new Float32Array(PARTICLE_COUNT);
const vx = new Float32Array(PARTICLE_COUNT);
const vy = new Float32Array(PARTICLE_COUNT);
const tx = new Float32Array(PARTICLE_COUNT);
const ty = new Float32Array(PARTICLE_COUNT);
const pSize = new Float32Array(PARTICLE_COUNT);
const pPhase = new Float32Array(PARTICLE_COUNT);

for (let i = 0; i < PARTICLE_COUNT; i++) {
  pSize[i] = PARTICLE_RADIUS * (0.72 + rand() * 0.65);
  pPhase[i] = rand() * Math.PI * 2;
}

const sampleCanvas = document.createElement('canvas');
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

function sampleWord(word) {
  const sw = 480;
  const sh = 200;
  sampleCanvas.width = sw;
  sampleCanvas.height = sh;
  sampleCtx.clearRect(0, 0, sw, sh);
  sampleCtx.fillStyle = '#ffffff';
  sampleCtx.textAlign = 'center';
  sampleCtx.textBaseline = 'middle';
  sampleCtx.font = '800 132px "Mona Sans Var", sans-serif';
  sampleCtx.fillText(word, sw / 2, sh / 2 + 6);

  const data = sampleCtx.getImageData(0, 0, sw, sh).data;
  const candidates = [];
  const step = 3;
  for (let y = 0; y < sh; y += step) {
    for (let x = 0; x < sw; x += step) {
      if (data[(y * sw + x) * 4 + 3] > 140) {
        candidates.push([x / sw - 0.5, y / sh - 0.5]);
      }
    }
  }

  // Uniformly pick PARTICLE_COUNT well-spaced coordinates across the word silhouette.
  const pts = new Array(PARTICLE_COUNT);
  const total = Math.max(1, candidates.length);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const idx = Math.floor((i * total) / PARTICLE_COUNT);
    const [nx, ny] = candidates[idx % total] || [0, 0];
    pts[i] = [nx, ny];
  }
  return pts;
}

function assignTargets(wordIndex, applyBurst) {
  activeWordIdx = wordIndex;
  const pts = targetSets[wordIndex];
  const wordW = Math.min(width * 0.78, 920);
  const wordH = wordW * (200 / 480);
  const cx = width * 0.5;
  const cy = height * 0.49;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const [nx, ny] = pts[i];
    tx[i] = cx + nx * wordW;
    ty[i] = cy + ny * wordH;

    if (applyBurst) {
      const dx = px[i] - cx;
      const dy = py[i] - cy;
      const dist = Math.hypot(dx, dy) + 1;
      const swirl = (i % 2 === 0 ? 1 : -1) * IMPULSE * (0.45 + ((i * 37) % 100) / 140);
      vx[i] += (-dy / dist) * swirl + (dx / dist) * IMPULSE * 0.25;
      vy[i] += (dx / dist) * swirl + (dy / dist) * IMPULSE * 0.25;
    }
  }

  const label = WORDS[wordIndex];
  stateEl.textContent = `Target · ${label}`;
  wordEl.textContent = label;
}

function snapToTargets() {
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    px[i] = tx[i];
    py[i] = ty[i];
    vx[i] = 0;
    vy[i] = 0;
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (ready) {
    assignTargets(activeWordIdx, false);
  }
}

function stepPhysics(dt, now) {
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    // Subtle harmonic hover keeps settled glyphs gently alive.
    const driftX = Math.cos(now * 2.1 + pPhase[i]) * 1.4;
    const driftY = Math.sin(now * 2.4 + pPhase[i]) * 1.4;
    const ax = (tx[i] + driftX - px[i]) * SPRING_K - vx[i] * DAMPING;
    const ay = (ty[i] + driftY - py[i]) * SPRING_K - vy[i] * DAMPING;
    vx[i] += ax * dt;
    vy[i] += ay * dt;
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;
  }
}

function render(now) {
  if (!ready) return;

  // Determine how many morph switches should have occurred by wall-clock `now`.
  const switchCount = now < FIRST_SWITCH_SEC ? 0 : 1 + Math.floor((now - FIRST_SWITCH_SEC) / CYCLE_HALF_SEC);
  if (switchCount !== lastSwitchCount) {
    lastSwitchCount = switchCount;
    assignTargets(switchCount % WORDS.length, switchCount > 0);
  }

  // Advance spring physics in stable wall-clock substeps.
  const subDt = 1 / 60;
  const elapsed = Math.min(0.45, Math.max(0, now - simTime));
  const steps = Math.max(1, Math.round(elapsed / subDt));
  const dt = elapsed / steps;
  for (let s = 0; s < steps; s++) {
    stepPhysics(dt, simTime + (s + 1) * dt);
  }
  simTime = now;

  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal guide lines framing the word band.
  const bandH = Math.min(width * 0.78, 920) * (200 / 480) * 0.62;
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width * 0.055, height * 0.49 - bandH);
  ctx.lineTo(width * 0.945, height * 0.49 - bandH);
  ctx.moveTo(width * 0.055, height * 0.49 + bandH);
  ctx.lineTo(width * 0.945, height * 0.49 + bandH);
  ctx.stroke();

  // Draw all 800 micro-particles; fast mid-flight particles glow warm orange, settled ones gleam ivory.
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const speed = Math.hypot(vx[i], vy[i]);
    const heat = Math.min(1, speed / 340);

    if (heat > 0.12) {
      // Short velocity streak while particles are mid-morph.
      ctx.strokeStyle = `rgba(255, 118, 62, ${(heat * 0.45).toFixed(2)})`;
      ctx.lineWidth = pSize[i] * 0.9;
      ctx.beginPath();
      ctx.moveTo(px[i], py[i]);
      ctx.lineTo(px[i] - vx[i] * 0.028, py[i] - vy[i] * 0.028);
      ctx.stroke();
    }

    const r = Math.round(244 + heat * 11);
    const g = Math.round(241 - heat * 131);
    const b = Math.round(234 - heat * 176);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.beginPath();
    ctx.arc(px[i], py[i], pSize[i] * (1 + heat * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
}

async function init() {
  try {
    await document.fonts.load('800 132px "Mona Sans Var"');
  } catch {
    // Fallback to system sans if font loading rejects.
  }
  targetSets = WORDS.map((w) => sampleWord(w));
  ready = true;
  layout();
  assignTargets(0, false);
  snapToTargets();
  lastSwitchCount = 0;
  render(0);

  const start = performance.now();
  function frame(now) {
    render((now - start) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
init();
