/**
 * Ripple water surface: a discrete 2D wave-equation heightfield refracts a submerged architectural
 * tile floor and adds directional specular highlights along each wave slope.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SIM_W = 288; // simulation columns (16:9 scaled up smoothly to the viewport)
const SIM_H = 162; // simulation rows
const DAMPING = 0.985; // wave energy retention per 60 Hz substep
const REFRACT = 16; // pixel refraction strength from local surface slope
const SPECULAR = 0.72; // sunlight highlight intensity along tilted wave crests
const DROP_RADIUS = 5.2; // radius of each pointer disturbance in grid cells
const DROP_STRENGTH = 1.85; // impulse height injected when sweeping the pointer
const PULSE_INTERVAL = 0.38; // seconds between gentle standing ripples while hovered
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-water]');
const ctx = canvas.getContext('2d', { alpha: false });
const stateEl = document.querySelector('[data-state]');
const coordEl = document.querySelector('[data-coord]');
const energyEl = document.querySelector('[data-energy]');

canvas.width = SIM_W;
canvas.height = SIM_H;

const size = SIM_W * SIM_H;
let prev = new Float32Array(size);
let curr = new Float32Array(size);
let next = new Float32Array(size);

// Paint the submerged architectural pool bed once so refraction bends straight lines clearly.
const bedCanvas = document.createElement('canvas');
bedCanvas.width = SIM_W;
bedCanvas.height = SIM_H;
const bctx = bedCanvas.getContext('2d');

const bgGrad = bctx.createRadialGradient(SIM_W * 0.56, SIM_H * 0.42, 12, SIM_W * 0.5, SIM_H * 0.5, SIM_W * 0.72);
bgGrad.addColorStop(0, '#1f6a70');
bgGrad.addColorStop(0.45, '#11444c');
bgGrad.addColorStop(1, '#072027');
bctx.fillStyle = bgGrad;
bctx.fillRect(0, 0, SIM_W, SIM_H);

// Crisp ceramic tile grid with warm limestone grout lines.
const tile = 18;
bctx.strokeStyle = 'rgba(182, 232, 226, 0.26)';
bctx.lineWidth = 1;
for (let x = tile * 0.5; x < SIM_W; x += tile) {
  bctx.beginPath();
  bctx.moveTo(x + 0.5, 0);
  bctx.lineTo(x + 0.5, SIM_H);
  bctx.stroke();
}
for (let y = tile * 0.5; y < SIM_H; y += tile) {
  bctx.beginPath();
  bctx.moveTo(0, y + 0.5);
  bctx.lineTo(SIM_W, y + 0.5);
  bctx.stroke();
}

// Alternating subtle warm stone inset tiles for richer refraction cues.
for (let gx = 0; gx < Math.ceil(SIM_W / tile); gx++) {
  for (let gy = 0; gy < Math.ceil(SIM_H / tile); gy++) {
    if ((gx + gy) % 3 === 0) {
      bctx.fillStyle = 'rgba(116, 209, 201, 0.08)';
      bctx.fillRect(gx * tile + 10, gy * tile + 10, tile - 2, tile - 2);
    }
  }
}

// Submerged brass architectural compass inlays.
const cx = SIM_W * 0.52;
const cy = SIM_H * 0.49;
bctx.strokeStyle = 'rgba(232, 198, 134, 0.46)';
bctx.lineWidth = 1.4;
[22, 46, 70].forEach((r) => {
  bctx.beginPath();
  bctx.arc(cx, cy, r, 0, Math.PI * 2);
  bctx.stroke();
});
bctx.strokeStyle = 'rgba(232, 198, 134, 0.34)';
bctx.lineWidth = 1;
bctx.beginPath();
bctx.moveTo(cx - 88, cy);
bctx.lineTo(cx + 88, cy);
bctx.moveTo(cx, cy - 68);
bctx.lineTo(cx, cy + 68);
bctx.stroke();

// Secondary submerged terracotta stripe bands near the lower-left and upper-right.
bctx.fillStyle = 'rgba(236, 178, 118, 0.2)';
bctx.fillRect(SIM_W * 0.24, SIM_H * 0.66, 46, 6);
bctx.fillRect(SIM_W * 0.24, SIM_H * 0.72, 30, 3);
bctx.fillRect(SIM_W * 0.72, SIM_H * 0.24, 42, 4);

const bedData = bctx.getImageData(0, 0, SIM_W, SIM_H).data;
const frameImg = ctx.createImageData(SIM_W, SIM_H);
const out = frameImg.data;

const pointer = { x: -1, y: -1, lastX: -1, lastY: -1, inside: false, pulseClock: 0 };

function stampRipple(gx, gy, radius, strength) {
  const r = Math.ceil(radius);
  const r2 = radius * radius;
  const x0 = Math.max(2, Math.floor(gx - r));
  const x1 = Math.min(SIM_W - 3, Math.ceil(gx + r));
  const y0 = Math.max(2, Math.floor(gy - r));
  const y1 = Math.min(SIM_H - 3, Math.ceil(gy + r));
  for (let y = y0; y <= y1; y++) {
    const dy = y - gy;
    const row = y * SIM_W;
    for (let x = x0; x <= x1; x++) {
      const dx = x - gx;
      const d2 = dx * dx + dy * dy;
      if (d2 < r2) {
        const falloff = 0.5 * (1 + Math.cos(Math.PI * Math.sqrt(d2) / radius));
        curr[row + x] += strength * falloff;
      }
    }
  }
}

function toGrid(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / Math.max(1, rect.width)) * (SIM_W - 1),
    y: ((clientY - rect.top) / Math.max(1, rect.height)) * (SIM_H - 1),
  };
}

stage.addEventListener('pointermove', (event) => {
  const g = toGrid(event.clientX, event.clientY);
  if (!pointer.inside || pointer.lastX < 0) {
    stampRipple(g.x, g.y, DROP_RADIUS * 1.25, DROP_STRENGTH * 1.2);
  } else {
    const dist = Math.hypot(g.x - pointer.lastX, g.y - pointer.lastY);
    const steps = Math.max(1, Math.min(18, Math.ceil(dist / 2.4)));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      stampRipple(
        pointer.lastX + (g.x - pointer.lastX) * t,
        pointer.lastY + (g.y - pointer.lastY) * t,
        DROP_RADIUS,
        DROP_STRENGTH * 0.42,
      );
    }
  }
  pointer.x = g.x;
  pointer.y = g.y;
  pointer.lastX = g.x;
  pointer.lastY = g.y;
  pointer.inside = true;
  pointer.pulseClock = 0;
  stateEl.textContent = 'Surface · Disturbed';
  coordEl.textContent = `${String(Math.round((g.x / SIM_W) * 100)).padStart(3, '0')}, ${String(Math.round((g.y / SIM_H) * 100)).padStart(3, '0')}`;
});

stage.addEventListener('pointerleave', () => {
  pointer.inside = false;
  pointer.lastX = -1;
  stateEl.textContent = 'Surface · Settling';
});

function stepWave() {
  for (let y = 1; y < SIM_H - 1; y++) {
    const row = y * SIM_W;
    for (let x = 1; x < SIM_W - 1; x++) {
      const i = row + x;
      const val = ((curr[i - 1] + curr[i + 1] + curr[i - SIM_W] + curr[i + SIM_W]) * 0.5 - prev[i]) * DAMPING;
      next[i] = val;
    }
  }
  const tmp = prev;
  prev = curr;
  curr = next;
  next = tmp;
}

function renderWater() {
  let energy = 0;
  for (let y = 0; y < SIM_H; y++) {
    const row = y * SIM_W;
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < SIM_H - 1 ? y + 1 : SIM_H - 1;
    for (let x = 0; x < SIM_W; x++) {
      const i = row + x;
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < SIM_W - 1 ? x + 1 : SIM_W - 1;
      const dx = curr[row + xp] - curr[row + xm];
      const dy = curr[yp * SIM_W + x] - curr[ym * SIM_W + x];
      energy += Math.abs(curr[i]);

      const sx = Math.max(0, Math.min(SIM_W - 1, Math.round(x + dx * REFRACT)));
      const sy = Math.max(0, Math.min(SIM_H - 1, Math.round(y + dy * REFRACT)));
      const srcIdx = (sy * SIM_W + sx) * 4;
      const dstIdx = i * 4;

      // Directional sunlit crest & shaded trough compressed softly so tile refraction stays crisp.
      const rawSlope = (-dx * 0.72 - dy * 0.69) * SPECULAR;
      const slopeLight = Math.tanh(rawSlope * 0.55) * 1.65;
      const glint = slopeLight > 0 ? slopeLight * 42 + slopeLight * slopeLight * 28 : slopeLight * 36;
      const caustic = Math.min(44, (dx * dx + dy * dy) * 9);

      out[dstIdx] = Math.max(0, Math.min(255, bedData[srcIdx] + glint * 0.82 + caustic * 0.55));
      out[dstIdx + 1] = Math.max(0, Math.min(255, bedData[srcIdx + 1] + glint * 1.0 + caustic * 0.85));
      out[dstIdx + 2] = Math.max(0, Math.min(255, bedData[srcIdx + 2] + glint * 1.05 + caustic * 0.82));
      out[dstIdx + 3] = 255;
    }
  }
  ctx.putImageData(frameImg, 0, 0);
  energyEl.textContent = (energy / size).toFixed(2);
}

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

// Render calm initial frame immediately before first animation tick.
renderWater();

function frame(now) {
  const dt = Math.min(0.14, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  accumulator += dt;

  if (pointer.inside) {
    pointer.pulseClock += dt;
    if (pointer.pulseClock >= PULSE_INTERVAL) {
      pointer.pulseClock -= PULSE_INTERVAL;
      stampRipple(pointer.x, pointer.y, DROP_RADIUS * 1.15, DROP_STRENGTH * 1.25);
    }
  }

  let substeps = 0;
  while (accumulator >= STEP && substeps < 8) {
    stepWave();
    accumulator -= STEP;
    substeps++;
  }
  renderWater();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
