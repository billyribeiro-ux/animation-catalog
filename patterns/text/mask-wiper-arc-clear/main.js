/**
 * Wiper arc clear. The headline is drawn crisp on a canvas; a persistent offscreen fog layer
 * sits over it and two windscreen wipers erase annular sectors from that layer with
 * destination-out fills. Each pass only removes part of the fog, so the type comes back in
 * sharper stripes; then a squall rolls the fog in again and the cycle repeats. Motion is
 * integrated in wall-clock sub-steps so the swath stays continuous even at low frame rates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE = 'WEATHER ALLOWS';
const SUB = 'slipped mooring 14:02 — made port 17:40';
const CYCLE = 11; // seconds per fog-and-clear cycle
const PASSES_FROM = 0.9; // cycle second the wiping starts
const PASSES_TO = 6.9; // cycle second the wiping ends
const SWEEP_PERIOD = 1.5; // seconds for one out-and-back sweep (two passes)
const SWEEP_MIN = 0.34; // left wiper's lowest angle, radians from the horizontal
const SWEEP_MAX = 1.62; // left wiper's highest angle
const PASS_ALPHA = 0.52; // share of fog each pass removes
const BLADE_W = 14; // blade body height in px — sets how wide one crossing's swath is
const SUBSTEP = 0.005; // seconds per integration sub-step — fine enough that slivers overlap
const FOG_RGB = '60, 74, 86';
const FOG_MAX = 0.9; // peak opacity of the rain veil — the type ghosts through faintly
const REFOG_FROM = 8.6; // cycle second the squall starts rolling back in
const WARM_START = 2.4; // cycle seconds already elapsed on load, so the page opens mid-wipe
// ---------------------------------------------------------------------------------------------

const HALF = SWEEP_PERIOD / 2; // one pass
const MID = (SWEEP_MIN + SWEEP_MAX) / 2;
const AMP = (SWEEP_MAX - SWEEP_MIN) / 2;
const PARK = SWEEP_MIN + 0.05;
const TOTAL_PASSES = Math.round(((PASSES_TO - PASSES_FROM) / SWEEP_PERIOD) * 2);

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const meterValue = document.querySelector('[data-meter-value]');
const meterBar = document.querySelector('[data-meter-bar]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 0;
let H = 0;
let bgGrad = null;
const fog = document.createElement('canvas');
const fctx = fog.getContext('2d');

function resize() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fog.width = canvas.width;
  fog.height = canvas.height;
  fctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#e9eff3');
  bgGrad.addColorStop(0.55, '#dfe9ef');
  bgGrad.addColorStop(1, '#d4e1e9');
  fctx.fillStyle = `rgba(${FOG_RGB}, ${FOG_MAX})`;
  fctx.fillRect(0, 0, W, H);
}
window.addEventListener('resize', resize);
resize();

const smooth = (x) => {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
};

// Fog density ramp: full during the squall head, rising again in the re-fog tail.
function fogRamp(t) {
  if (t >= REFOG_FROM) return smooth((t - REFOG_FROM) / 1.8);
  if (t <= PASSES_FROM) return 1;
  return 0;
}

// Left wiper angle; the right one mirrors it. Blends in and out of the parked angle.
function bladeAngle(t) {
  let a = PARK;
  if (t >= PASSES_FROM && t <= PASSES_TO) {
    const phase = ((t - PASSES_FROM) / SWEEP_PERIOD) * Math.PI * 2;
    const sweep = MID + AMP * Math.sin(phase);
    const s = smooth((t - PASSES_FROM) / 0.3);
    a = PARK + (sweep - PARK) * s;
  } else if (t > PASSES_TO && t < PASSES_TO + 0.45) {
    const phase = ((PASSES_TO - PASSES_FROM) / SWEEP_PERIOD) * Math.PI * 2;
    const sweep = MID + AMP * Math.sin(phase);
    a = sweep + (PARK - sweep) * smooth((t - PASSES_TO) / 0.45);
  }
  return a;
}

function eraseSector(px, py, a0, a1, len, alpha) {
  if (Math.abs(a1 - a0) < 0.0004) return;
  fctx.globalCompositeOperation = 'destination-out';
  fctx.globalAlpha = alpha;
  fctx.beginPath();
  fctx.arc(px, py, len, a0, a1, a1 < a0);
  fctx.arc(px, py, 26, a1, a0, a0 < a1);
  fctx.closePath();
  fctx.fill();
  fctx.globalAlpha = 1;
  fctx.globalCompositeOperation = 'source-over';
}

function drawBlade(px, py, angle, len) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.fillStyle = '#1d232a';
  ctx.fillRect(6, -2, 24, 4); // arm
  ctx.fillStyle = '#161b20';
  ctx.beginPath();
  ctx.roundRect(28, -7, len - 28, 14, 7); // blade body
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(30, -7, len - 34, 2);
  ctx.fillStyle = '#0a0d10';
  ctx.fillRect(30, 0, len - 34, 2); // rubber
  ctx.fillStyle = '#22292f';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2); // hub
  ctx.fill();
  ctx.fillStyle = '#39424c';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCopy() {
  const hs = Math.round(H * 0.155);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#1d2a36';
  ctx.font = `800 ${hs}px "Mona Sans Var", "Inter Var", system-ui, sans-serif`;
  ctx.fillText(HEADLINE, W / 2, H * 0.45);
  const ss = Math.max(12, Math.round(H * 0.024));
  ctx.fillStyle = 'rgba(29, 42, 54, 0.8)';
  ctx.font = `500 ${ss}px "Inter Var", system-ui, sans-serif`;
  ctx.fillText(SUB, W / 2, H * 0.45 + hs * 0.42);
  ctx.fillStyle = 'rgba(29, 42, 54, 0.3)';
  const ruleW = Math.min(W * 0.3, 320);
  ctx.fillRect(W / 2 - ruleW / 2, H * 0.45 + hs * 0.72, ruleW, 1);
}

function drawStreaks(t) {
  ctx.strokeStyle = 'rgba(235, 242, 247, 0.25)'; // light rain lines, visible on the dark veil
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const x = (i * 197.3) % W;
    const y = (((t * (420 + ((i * 53) % 300)) + i * 137) % (H + 240)) - 120);
    const len = 46 + ((i * 29) % 90);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4, y + len);
  }
  ctx.stroke();
}

function drawSheen(t) {
  const x = (((t - PASSES_TO) * 260) % (W + 500)) - (W + 500) / 2;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-0.24);
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  ctx.fillRect(x, -H, 130, H * 2);
  ctx.restore();
}

function visibility(t) {
  if (t <= PASSES_FROM) return 1 - FOG_MAX;
  if (t <= PASSES_TO) {
    const k = Math.min(TOTAL_PASSES, Math.floor((t - PASSES_FROM) / HALF));
    return 1 - FOG_MAX * Math.pow(1 - PASS_ALPHA, k);
  }
  const clear = 1 - FOG_MAX * Math.pow(1 - PASS_ALPHA, TOTAL_PASSES);
  if (t >= REFOG_FROM) return clear + (1 - FOG_MAX - clear) * fogRamp(t);
  return Math.min(clear, 0.95);
}

let lastShown = -1;
function updateMeter(t) {
  const vis = Math.round(visibility(t) * 100);
  if (vis === lastShown) return;
  lastShown = vis;
  meterValue.textContent = `${String(vis).padStart(3, '0')}%`;
  meterBar.style.width = `${Math.max(4, vis)}%`;
}

let prev = performance.now() / 1000;
let simT = 0;
integrate(WARM_START); // replay the cycle's pre-load seconds so the pane opens mid-wipe

function integrate(dt) {
  const steps = Math.max(1, Math.ceil(dt / SUBSTEP));
  const h = dt / steps;
  const len = H * 1.06;
  const rRef = len * 0.6; // radius at which one full crossing removes exactly PASS_ALPHA
  const pivots = [
    { x: W * 0.085, y: H * 1.05 },
    { x: W * 0.915, y: H * 1.05 },
  ];
  for (let i = 0; i < steps; i++) {
    const t0 = (simT + i * h) % CYCLE;
    const t1 = (simT + (i + 1) * h) % CYCLE;
    if (t1 < t0) continue; // cycle wrap
    if (t0 < PASSES_FROM || t0 > PASSES_TO) continue;
    const a0 = bladeAngle(t0);
    const a1 = bladeAngle(t1);
    // Charge each sliver a share of one pass in proportion to the blade's travel, so the
    // slivers covering a point sum to exactly one PASS_ALPHA removal per crossing —
    // independent of frame rate (dwell at the sweep ends adds no travel, so no extra erase).
    const alpha = 1 - Math.pow(1 - PASS_ALPHA, (Math.abs(a1 - a0) * rRef) / BLADE_W);
    // Canvas y points down, so a blade pivoted below the bottom edge must sweep in the
    // negative half-plane (upward); the right one mirrors across the vertical centre line.
    eraseSector(pivots[0].x, pivots[0].y, -a0, -a1, len, alpha);
    eraseSector(pivots[1].x, pivots[1].y, Math.PI + a0, Math.PI + a1, len, alpha);
  }
  simT += dt;
}

function render(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.25, Math.max(0, now - prev));
  prev = now;
  integrate(dt);
  const t = simT % CYCLE;

  const ramp = fogRamp(t);
  if (ramp > 0) {
    fctx.fillStyle = `rgba(${FOG_RGB}, ${(FOG_MAX * ramp).toFixed(3)})`;
    fctx.fillRect(0, 0, W, H);
  }

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  drawCopy();
  ctx.drawImage(fog, 0, 0, W, H);
  drawStreaks(simT);
  if (t > PASSES_TO + 0.45 && t < REFOG_FROM) drawSheen(t);

  const len = H * 1.06;
  const left = bladeAngle(t);
  drawBlade(W * 0.085, H * 1.05, -left, len);
  drawBlade(W * 0.915, H * 1.05, Math.PI + left, len);
  updateMeter(t);
  requestAnimationFrame(render);
}

let started = false;
function start() {
  if (started) return;
  started = true;
  prev = performance.now() / 1000;
  requestAnimationFrame(render);
}
document.fonts.load('800 100px "Mona Sans Var"').then(start).catch(start);
document.fonts.load('500 16px "Inter Var"').then(start).catch(start);
setTimeout(start, 900);
