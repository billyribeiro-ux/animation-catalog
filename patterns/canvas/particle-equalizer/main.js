/**
 * Particle equalizer: 28 frequency bands driven by a procedural rhythmic spectrum, composed of
 * stacked luminous particles, gravity-falling peak beads, and airborne bouncing sparks launched
 * by upward velocity impulses. Integrated in fixed sub-steps synced to wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BANDS = 28; // number of equalizer columns
const ROWS_MAX = 22; // maximum stacked particle beads per column
const BPM = 124; // rhythmic tempo driving the synthetic spectrum
const GRAVITY = 2.6; // downward acceleration in normalized height units / s^2
const BOUNCE = 0.56; // restitution coefficient when sparks hit a column top
const SPARK_POOL = 420; // pool of airborne bouncing particles
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const dbEl = document.querySelector('[data-db]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;

// Pre-bake 8 glowing bead sprites across the cyan -> violet -> magenta -> amber spectrum.
const HUES = [184, 198, 220, 255, 290, 326, 352, 24];
const glowSprites = HUES.map((h) => {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  grad.addColorStop(0, `hsla(${h}, 95%, 76%, 0.95)`);
  grad.addColorStop(0.35, `hsla(${h}, 92%, 58%, 0.42)`);
  grad.addColorStop(1, `hsla(${h}, 90%, 50%, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 48, 48);
  return c;
});

const bandLevel = new Float32Array(BANDS);
const bandPrev = new Float32Array(BANDS);
const peakY = new Float32Array(BANDS);
const peakVy = new Float32Array(BANDS);

// Pre-allocated bouncing spark pool.
const spBand = new Int16Array(SPARK_POOL);
const spX = new Float32Array(SPARK_POOL); // offset from band center (-1..1)
const spY = new Float32Array(SPARK_POOL); // normalized height (0..1.4)
const spVx = new Float32Array(SPARK_POOL);
const spVy = new Float32Array(SPARK_POOL);
const spLife = new Float32Array(SPARK_POOL);
const spMaxLife = new Float32Array(SPARK_POOL);
let spCursor = 0;

let seed = 4099;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Procedural multi-band audio spectrum synthesis (sub-bass kick, mid melody, snare & hi-hat).
function targetBandLevel(band, t) {
  const u = band / (BANDS - 1);
  const beat = (t * BPM) / 60;
  const kickPhase = beat % 1;
  const kick = Math.exp(-kickPhase * 7.5) * Math.exp(-((u / 0.24) ** 2));

  const snarePhase = (beat + 0.5) % 2;
  const snare = Math.exp(-snarePhase * 9.0) * Math.exp(-(((u - 0.52) / 0.22) ** 2));

  const melodyCenter = 0.28 + 0.36 * (0.5 + 0.5 * Math.sin(t * 1.65));
  const melody = (0.45 + 0.35 * Math.sin(t * 4.2 + band * 0.45)) * Math.exp(-(((u - melodyCenter) / 0.16) ** 2));

  const shimmerCenter = 0.78 + 0.12 * Math.sin(t * 3.1);
  const shimmer = (0.3 + 0.35 * Math.abs(Math.sin(t * 8.4 + band * 1.1))) * Math.exp(-(((u - shimmerCenter) / 0.16) ** 2));

  const floorWave = 0.16 + 0.11 * Math.sin(t * 2.4 + band * 0.32);
  return Math.max(0.08, Math.min(0.96, floorWave + kick * 0.78 + snare * 0.58 + melody * 0.55 + shimmer * 0.5));
}

function emitSpark(band, y, boost) {
  const idx = spCursor;
  spCursor = (spCursor + 1) % SPARK_POOL;
  spBand[idx] = band;
  spX[idx] = (rand() - 0.5) * 0.7;
  spY[idx] = y;
  spVx[idx] = (rand() - 0.5) * 0.55;
  spVy[idx] = 0.55 + boost * 1.35 + rand() * 0.55;
  spMaxLife[idx] = 0.65 + rand() * 0.85;
  spLife[idx] = spMaxLife[idx];
}

let simTime = 0;
function stepPhysics(dt) {
  simTime += dt;
  for (let b = 0; b < BANDS; b++) {
    bandPrev[b] = bandLevel[b];
    const target = targetBandLevel(b, simTime);
    const rate = target > bandLevel[b] ? 22 : 6.5;
    bandLevel[b] += (target - bandLevel[b]) * Math.min(1, rate * dt);

    const riseVel = (bandLevel[b] - bandPrev[b]) / Math.max(0.001, dt);

    // Peak cap bead bounces upward when struck by a rising column.
    if (bandLevel[b] >= peakY[b]) {
      peakY[b] = bandLevel[b];
      peakVy[b] = Math.max(peakVy[b], Math.min(1.35, riseVel * 0.52 + 0.22));
      if (riseVel > 0.42) {
        emitSpark(b, bandLevel[b] + 0.02, Math.min(0.7, riseVel * 0.28));
      }
    } else {
      peakVy[b] -= GRAVITY * 0.75 * dt;
      peakY[b] += peakVy[b] * dt;
      if (peakY[b] < bandLevel[b]) {
        peakY[b] = bandLevel[b];
        peakVy[b] = Math.abs(peakVy[b]) * BOUNCE;
      }
    }
  }

  // Integrate airborne bouncing sparks.
  for (let i = 0; i < SPARK_POOL; i++) {
    if (spLife[i] <= 0) continue;
    spLife[i] -= dt;
    spVy[i] -= GRAVITY * dt;
    spX[i] += spVx[i] * dt;
    spY[i] += spVy[i] * dt;

    const b = spBand[i];
    const floorY = bandLevel[b] + 0.02;
    if (spY[i] < floorY && spVy[i] < 0) {
      spY[i] = floorY;
      spVy[i] = Math.abs(spVy[i]) * BOUNCE + 0.14;
      spVx[i] *= 0.85;
    }
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
}

const HZ_LABELS = ['32 Hz', '64', '125', '250', '500', '1 kHz', '2 kHz', '4 kHz', '8 kHz', '16 kHz'];

function render() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#090b12';
  ctx.fillRect(0, 0, width, height);

  const marginX = Math.round(width * 0.055);
  const baseY = Math.round(height * 0.87);
  const maxH = Math.round(height * 0.52);
  const spanW = width - marginX * 2;
  const colStep = spanW / BANDS;
  const cellH = maxH / ROWS_MAX;

  // Subtle studio reference grid lines.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 1;
  for (let g = 0; g <= 4; g++) {
    const gy = Math.round(baseY - (g / 4) * maxH) + 0.5;
    ctx.beginPath();
    ctx.moveTo(marginX, gy);
    ctx.lineTo(width - marginX, gy);
    ctx.stroke();
  }

  // Frequency axis scale beneath the baseline.
  ctx.fillStyle = '#606b82';
  ctx.font = `500 ${Math.round(10.5 * unit)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i < HZ_LABELS.length; i++) {
    const lx = marginX + (i / (HZ_LABELS.length - 1)) * spanW;
    ctx.fillText(HZ_LABELS[i], lx, baseY + 16 * unit);
  }

  // Equalizer columns made of stacked luminous particles + mirror floor reflections.
  ctx.globalCompositeOperation = 'lighter';
  let sumEnergy = 0;
  for (let b = 0; b < BANDS; b++) {
    const level = bandLevel[b];
    sumEnergy += level;
    const cx = marginX + (b + 0.5) * colStep;
    const activeRows = Math.max(1, Math.round(level * ROWS_MAX));
    const hueIdx = Math.min(HUES.length - 1, Math.floor((b / BANDS) * HUES.length));
    const sprite = glowSprites[hueIdx];
    const hue = HUES[hueIdx];
    const dotR = Math.min(colStep * 0.3, cellH * 0.36);

    for (let r = 0; r < activeRows; r++) {
      const py = baseY - (r + 0.5) * cellH;
      const ratio = r / ROWS_MAX;
      const glowSz = dotR * (3.6 + ratio * 1.4);
      ctx.globalAlpha = 0.28 + ratio * 0.45;
      ctx.drawImage(sprite, cx - glowSz * 0.5, py - glowSz * 0.5, glowSz, glowSz);

      ctx.globalAlpha = 0.72 + ratio * 0.28;
      ctx.fillStyle = `hsl(${hue}, 95%, ${56 + ratio * 24}%)`;
      ctx.beginPath();
      ctx.arc(cx, py, dotR * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle glossy floor reflection below baseline.
    const reflRows = Math.min(3, activeRows);
    for (let r = 0; r < reflRows; r++) {
      const ry = baseY + (r + 0.7) * cellH * 0.72;
      ctx.globalAlpha = (0.14 - r * 0.04) * level;
      ctx.fillStyle = `hsl(${hue}, 90%, 62%)`;
      ctx.beginPath();
      ctx.arc(cx, ry, dotR * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bouncing peak-hold particle hovering above each column.
    const capY = baseY - peakY[b] * maxH - dotR * 1.4;
    const capGlow = dotR * 5.2;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(sprite, cx - capGlow * 0.5, capY - capGlow * 0.5, capGlow, capGlow);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, capY, dotR * 0.66, 0, Math.PI * 2);
    ctx.fill();
  }

  // Free-flying bouncing sparks arcing above the spectrum.
  for (let i = 0; i < SPARK_POOL; i++) {
    if (spLife[i] <= 0) continue;
    const b = spBand[i];
    const frac = spLife[i] / spMaxLife[i];
    const hueIdx = Math.min(HUES.length - 1, Math.floor((b / BANDS) * HUES.length));
    const cx = marginX + (b + 0.5 + spX[i]) * colStep;
    const cy = baseY - spY[i] * maxH;
    const r = (1.8 + frac * 2.4) * unit;

    ctx.globalAlpha = frac * 0.72;
    ctx.drawImage(glowSprites[hueIdx], cx - r * 4, cy - r * 4, r * 8, r * 8);
    ctx.globalAlpha = frac;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  const avg = sumEnergy / BANDS;
  const db = (-18 + avg * 18).toFixed(1);
  dbEl.textContent = `${db} dB`;
}

// Warm up physics so the opening frame already shows mid-flight bouncing particles.
for (let i = 0; i < 110; i++) stepPhysics(1 / 60);

let lastNow = performance.now();
function loop(now) {
  const wallDt = Math.min(0.35, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  const step = 1 / 60;
  let rem = wallDt;
  while (rem > 0.0001) {
    const dt = Math.min(step, rem);
    stepPhysics(dt);
    rem -= dt;
  }
  render();
  requestAnimationFrame(loop);
}

new ResizeObserver(layout).observe(hero);
layout();
render();
requestAnimationFrame(loop);
