/**
 * Condensation wipe.
 *
 * The glass is a persistent canvas painted once with fog: a cool gradient, grain from
 * noise.png, and heavier condensation gathered in the corners and along the sill. The
 * pointer erases the fog with two soft destination-out brush stamps (a wide faint pass and
 * a tighter core), and every so often the wet brush releases a droplet that runs down the
 * glass, erasing a thin trail as it falls. A coarse cell mask remembers which ground is
 * already clear so droplets only spawn on wiped glass, and a few drop on their own every
 * second or so. A whisper of fog re-condenses over everything, very slowly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BRUSH_CORE = 66;      // px radius of the main eraser pass
const BRUSH_SOFT = 128;     // px radius of the faint wide pass
const STEP = 11;            // px between brush stamps along the pointer path
const DRIP_CHANCE = 0.05;   // chance per stamp that the wet brush releases a droplet
const DRIP_R = 3.2;         // resting radius of a droplet head
const DRIP_SPEED0 = 30;     // px/s when a droplet releases
const DRIP_ACCEL = 300;     // px/s^2 of gravitational pull
const DRIP_MAX = 430;       // px/s terminal speed
const AMBIENT_EVERY = 1.5;  // seconds between droplets that release on their own
const MASK_CELL = 24;       // px per cell of the wiped-ground mask
const REFOG_ALPHA = 0.01;   // fog opacity that re-condenses per second
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('.scene');
const fog = document.querySelector('[data-fog]');
const fx = document.querySelector('[data-fx]');
const fctx = fog.getContext('2d');
const xctx = fx.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let cols = 1;
let rows = 1;
let mask = new Uint8Array(1);
let wipeList = [];
let drips = [];
let noiseReady = false;
let touched = false;
let last = null;
let ambient = 0.8;

function makeRadialSprite(radius, stops) {
  const size = Math.ceil(radius * 2);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(radius, radius, 0, radius, radius, radius);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const brushCore = makeRadialSprite(BRUSH_CORE, [[0, 'rgba(0,0,0,0.9)'], [0.55, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]);
const brushSoft = makeRadialSprite(BRUSH_SOFT, [[0, 'rgba(0,0,0,0.3)'], [1, 'rgba(0,0,0,0)']]);
const DRIP_ERASE_R = DRIP_R * 2.4;
const brushDrip = makeRadialSprite(DRIP_ERASE_R, [[0, 'rgba(0,0,0,0.95)'], [0.6, 'rgba(0,0,0,0.55)'], [1, 'rgba(0,0,0,0)']]);
const bead = makeRadialSprite(9, [[0, 'rgba(214,229,240,0.6)'], [0.5, 'rgba(153,177,196,0.5)'], [0.78, 'rgba(94,122,145,0.42)'], [1, 'rgba(94,122,145,0)']]);

const noise = new Image();
noise.src = '/assets/noise.png';
noise.addEventListener('load', () => {
  noiseReady = true;
  if (!touched) paintFog();
});

function cornerGlow(x, y) {
  const r = 340;
  const g = fctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(240,246,251,0.5)');
  g.addColorStop(1, 'rgba(240,246,251,0)');
  fctx.fillStyle = g;
  fctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function paintFog() {
  fctx.globalCompositeOperation = 'source-over';
  fctx.globalAlpha = 1;
  fctx.clearRect(0, 0, w, h);
  const g = fctx.createLinearGradient(0, 0, w * 0.25, h);
  g.addColorStop(0, 'rgba(228,236,242,0.95)');
  g.addColorStop(0.5, 'rgba(208,221,231,0.92)');
  g.addColorStop(1, 'rgba(190,206,219,0.95)');
  fctx.fillStyle = g;
  fctx.fillRect(0, 0, w, h);
  if (noiseReady) {
    fctx.globalAlpha = 0.16;
    fctx.drawImage(noise, 0, 0, w, h);
    fctx.globalAlpha = 0.12;
    fctx.drawImage(noise, -w * 0.22, h * 0.28, w * 1.35, h * 1.35);
    fctx.globalAlpha = 1;
  }
  cornerGlow(0, 0);
  cornerGlow(w, 0);
  cornerGlow(0, h);
  cornerGlow(w, h);
  const strip = fctx.createLinearGradient(0, 0, 0, 130);
  strip.addColorStop(0, 'rgba(238,245,250,0.35)');
  strip.addColorStop(1, 'rgba(238,245,250,0)');
  fctx.fillStyle = strip;
  fctx.fillRect(0, 0, w, 130);
  const sill = fctx.createLinearGradient(0, h - 110, 0, h);
  sill.addColorStop(0, 'rgba(233,241,247,0)');
  sill.addColorStop(1, 'rgba(233,241,247,0.45)');
  fctx.fillStyle = sill;
  fctx.fillRect(0, h - 110, w, 110);
}

function markCell(x, y) {
  const cx = (x / MASK_CELL) | 0;
  const cy = (y / MASK_CELL) | 0;
  if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return;
  const idx = cy * cols + cx;
  if (!mask[idx]) {
    mask[idx] = 1;
    wipeList.push(idx);
  }
}

function wipeAt(x, y) {
  fctx.globalCompositeOperation = 'destination-out';
  fctx.drawImage(brushSoft, x - BRUSH_SOFT, y - BRUSH_SOFT, BRUSH_SOFT * 2, BRUSH_SOFT * 2);
  fctx.drawImage(brushCore, x - BRUSH_CORE, y - BRUSH_CORE, BRUSH_CORE * 2, BRUSH_CORE * 2);
  fctx.globalCompositeOperation = 'source-over';
  markCell(x, y);
}

function eraseDrip(x, y) {
  fctx.globalCompositeOperation = 'destination-out';
  fctx.drawImage(brushDrip, x - DRIP_ERASE_R, y - DRIP_ERASE_R, DRIP_ERASE_R * 2, DRIP_ERASE_R * 2);
  fctx.globalCompositeOperation = 'source-over';
}

function spawnDrip(x, y) {
  drips.push({
    x,
    y,
    v: DRIP_SPEED0 * (0.7 + Math.random() * 0.6),
    r: DRIP_R * (0.8 + Math.random() * 0.7),
    ph: Math.random() * Math.PI * 2,
  });
}

window.addEventListener('pointermove', (e) => {
  const r = scene.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  touched = true;
  if (!last) {
    last = { x, y };
    return;
  }
  const d = Math.hypot(x - last.x, y - last.y);
  const steps = Math.max(1, Math.ceil(d / STEP));
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const sx = last.x + (x - last.x) * k;
    const sy = last.y + (y - last.y) * k;
    wipeAt(sx, sy);
    if (Math.random() < DRIP_CHANCE) spawnDrip(sx + (Math.random() - 0.5) * 22, sy + 4);
  }
  last = { x, y };
});

function resize() {
  w = Math.max(1, scene.clientWidth);
  h = Math.max(1, scene.clientHeight);
  fog.width = Math.round(w * DPR);
  fog.height = Math.round(h * DPR);
  fx.width = fog.width;
  fx.height = fog.height;
  fctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  xctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(w / MASK_CELL);
  rows = Math.ceil(h / MASK_CELL);
  mask = new Uint8Array(cols * rows);
  wipeList = [];
  drips = [];
  last = null;
  paintFog();
}
new ResizeObserver(resize).observe(scene);
resize();

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  const t = now / 1000;

  // a whisper of condensation returns, very slowly
  fctx.globalCompositeOperation = 'source-over';
  fctx.fillStyle = `rgba(205,218,229,${(REFOG_ALPHA * dt).toFixed(5)})`;
  fctx.fillRect(0, 0, w, h);

  // droplets that release on their own, from already-wiped ground
  ambient += dt;
  if (ambient >= AMBIENT_EVERY) {
    ambient = 0;
    if (wipeList.length) {
      const idx = wipeList[(Math.random() * wipeList.length) | 0];
      spawnDrip((idx % cols) * MASK_CELL + Math.random() * MASK_CELL, ((idx / cols) | 0) * MASK_CELL + Math.random() * MASK_CELL);
    }
  }

  // droplets fall and carve thin trails (interpolated so slow frames stay continuous)
  for (let i = drips.length - 1; i >= 0; i--) {
    const d = drips[i];
    d.v = Math.min(DRIP_MAX, d.v + DRIP_ACCEL * dt);
    const nx = d.x + Math.sin(t * 2.4 + d.ph) * 16 * dt;
    const ny = d.y + d.v * dt;
    const seg = Math.max(1, Math.ceil((ny - d.y) / 6));
    for (let s = 1; s <= seg; s++) {
      const k = s / seg;
      eraseDrip(d.x + (nx - d.x) * k, d.y + (ny - d.y) * k);
    }
    d.x = nx;
    d.y = ny;
    markCell(d.x, d.y);
    if (d.y > h - 10) drips.splice(i, 1);
  }

  // droplet beads on the top layer
  xctx.clearRect(0, 0, w, h);
  for (const d of drips) {
    const s = (d.r / 3.2) * 18;
    xctx.drawImage(bead, d.x - s / 2, d.y - s / 2, s, s);
    xctx.fillStyle = 'rgba(255,255,255,0.55)';
    xctx.beginPath();
    xctx.arc(d.x - s * 0.14, d.y - s * 0.16, Math.max(0.8, s * 0.1), 0, Math.PI * 2);
    xctx.fill();
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
