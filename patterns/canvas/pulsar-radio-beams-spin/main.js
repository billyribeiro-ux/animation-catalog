/**
 * Pulsar lighthouse.
 *
 * A tilted dipole spins about the star: two beams (blitted from one rotated gradient cone)
 * and a family of dipole field lines turn with it. Whenever a beam crosses the fixed sight
 * line, the star flares, an expanding ring is emitted, and a radio-intensity trace scrolling
 * along the bottom of the frame records the pulse — two per revolution.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_PERIOD = 2.6;    // seconds per rotation
const TILT = 0.66;          // radians the dipole axis starts away from the sight line
const STAR = [0.4, 0.44];   // star position as a fraction of the frame
const BEAM_REACH = 1.05;    // beam length, fraction of min(w, h)
const BEAM_SPREAD = 0.34;   // beam width at the far end, fraction of its length
const FIELD_SIZES = [0.55, 0.95, 1.45, 2.0]; // dipole loop sizes
const FIELD_BASE = 0.24;    // loop scale, fraction of min(w, h)
const FIELD_SEG = 26;       // segments per field line
const FIELD_TH0 = 0.45;     // colatitude where a field line leaves the pole
const SIGHT = Math.PI / 2;  // the direction the "telescope" looks from
const STROBE_POW = 26;      // sharpness of the lighthouse flash
const RING_LIFE = 0.7;      // seconds a flare ring lives
const TRACE_SAMPLES = 220;  // width of the radio trace
const TRACE_DX = 2.6;       // px between trace samples at 720p
const STAR_COUNT = 130;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let starX = 0;
let starY = 0;
let beamLen = 1;
let beamGrad = null;
let bgGrad = null;

function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const GLOW_SPRITE = makeGlow(200, [
  [0, 'rgba(240, 250, 255, 0.95)'],
  [0.2, 'rgba(150, 220, 255, 0.4)'],
  [1, 'rgba(150, 220, 255, 0)'],
]);

const stars = new Float32Array(STAR_COUNT * 4);
for (let i = 0; i < STAR_COUNT; i++) {
  stars[i * 4] = Math.random();
  stars[i * 4 + 1] = Math.random();
  stars[i * 4 + 2] = Math.random() * TAU;
  stars[i * 4 + 3] = 0.4 + Math.random() * 1.6;
}

const trace = new Float32Array(TRACE_SAMPLES);
let traceHead = 0;
const rings = [];
for (let i = 0; i < 5; i++) rings.push({ age: -1, strength: 0 });
let lastRing = -1;

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.65, Math.min(1.3, Math.min(w / 1280, h / 720)));
  starX = STAR[0] * w;
  starY = STAR[1] * h;
  beamLen = Math.min(w, h) * BEAM_REACH;
  beamGrad = ctx.createLinearGradient(0, 0, beamLen, 0);
  beamGrad.addColorStop(0, 'rgba(180, 240, 255, 0.5)');
  beamGrad.addColorStop(0.45, 'rgba(140, 205, 255, 0.16)');
  beamGrad.addColorStop(1, 'rgba(120, 190, 255, 0)');
  bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#030407');
  bgGrad.addColorStop(1, '#0a0e18');
}

function strobe(angle) {
  const d = Math.cos(angle - SIGHT);
  return d > 0 ? Math.pow(d, STROBE_POW) : 0;
}

// Prefill the trace with the pulses the star emitted "before" the page opened.
for (let k = 0; k < TRACE_SAMPLES; k++) {
  const past = -((TRACE_SAMPLES - 1 - k) / 60);
  const spin = (past / SPIN_PERIOD) * TAU + TILT;
  trace[k] = Math.min(1, strobe(spin) + strobe(spin + Math.PI)) * 0.9 + 0.05;
}

function draw(t, dt) {
  const spin = (t / SPIN_PERIOD) * TAU + TILT;
  const s1 = strobe(spin);
  const s2 = strobe(spin + Math.PI);
  const flash = Math.min(1, s1 + s2);

  trace[traceHead] = flash * 0.9 + (Math.random() - 0.5) * 0.05;
  traceHead = (traceHead + 1) % TRACE_SAMPLES;

  if (flash > 0.5 && t - lastRing > 0.35) {
    lastRing = t;
    let slot = null;
    for (const r of rings) {
      if (r.age < 0) {
        slot = r;
        break;
      }
    }
    if (!slot) slot = rings[0];
    slot.age = 0;
    slot.strength = flash;
  }
  for (const r of rings) {
    if (r.age < 0) continue;
    r.age += dt;
    if (r.age > RING_LIFE) r.age = -1;
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#cfe0f4';
  for (let i = 0; i < STAR_COUNT; i++) {
    const k = i * 4;
    const tw = 0.5 + 0.5 * Math.sin(t * stars[k + 3] + stars[k + 2]);
    ctx.globalAlpha = 0.12 + 0.32 * tw;
    const s = stars[k + 3] > 1.4 ? 2 : 1;
    ctx.fillRect(stars[k] * w, stars[k + 1] * h, s, s);
  }

  // Dipole field lines, drawn in the plane of the screen around the tilted axis.
  const axX = Math.cos(spin);
  const axY = Math.sin(spin);
  const ppX = -axY;
  const ppY = axX;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(126, 200, 255, 0.15)';
  ctx.lineWidth = 1;
  const fieldMin = Math.min(w, h);
  for (let f = 0; f < FIELD_SIZES.length; f++) {
    const L = FIELD_SIZES[f] * FIELD_BASE * fieldMin;
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      for (let k = 0; k <= FIELD_SEG; k++) {
        const th = FIELD_TH0 + (Math.PI - 2 * FIELD_TH0) * (k / FIELD_SEG);
        const st = Math.sin(th);
        const r = L * st * st;
        const zz = r * Math.cos(th);
        const rho = side * r * st;
        const X = starX + zz * axX + rho * ppX;
        const Y = starY + zz * axY + rho * ppY;
        if (k === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      ctx.stroke();
    }
  }

  // Radio-intensity trace.
  const x0 = w * 0.06;
  const yBase = h * 0.87;
  const amp = 54 * u;
  ctx.strokeStyle = 'rgba(140, 190, 220, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, yBase);
  ctx.lineTo(x0 + TRACE_SAMPLES * TRACE_DX * u, yBase);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110, 231, 255, 0.9)';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  for (let k = 0; k < TRACE_SAMPLES; k++) {
    const v = Math.max(0, trace[(traceHead + k) % TRACE_SAMPLES]);
    const X = x0 + k * TRACE_DX * u;
    const Y = yBase - v * amp;
    if (k === 0) ctx.moveTo(X, Y);
    else ctx.lineTo(X, Y);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(91, 122, 144, 0.85)';
  ctx.font = `500 ${Math.round(11 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText('RADIO INTENSITY — TWO PULSES PER REVOLUTION', x0, yBase + 22 * u);

  ctx.globalCompositeOperation = 'lighter';

  // The twin beams.
  for (let b = 0; b < 2; b++) {
    const s = b === 0 ? s1 : s2;
    ctx.save();
    ctx.translate(starX, starY);
    ctx.rotate(spin + b * Math.PI);
    ctx.globalAlpha = 0.13 + 0.8 * s;
    ctx.fillStyle = beamGrad;
    const sp = beamLen * BEAM_SPREAD * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, -9 * u);
    ctx.quadraticCurveTo(beamLen * 0.55, -sp, beamLen, -sp);
    ctx.lineTo(beamLen, sp);
    ctx.quadraticCurveTo(beamLen * 0.55, sp, 0, 9 * u);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Flare rings on each pulse.
  for (const r of rings) {
    if (r.age < 0) continue;
    const p = r.age / RING_LIFE;
    ctx.globalAlpha = (1 - p) * 0.35 * r.strength;
    ctx.strokeStyle = '#9fe8ff';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.arc(starX, starY, (18 + p * 300) * u, 0, TAU);
    ctx.stroke();
  }

  // The star itself.
  const gs = (120 + flash * 70) * u;
  ctx.globalAlpha = 0.55 + 0.45 * flash;
  ctx.drawImage(GLOW_SPRITE, starX - gs / 2, starY - gs / 2, gs, gs);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(starX, starY, (5 + flash * 2.5) * u, 0, TAU);
  ctx.fill();
  if (flash > 0.05) {
    ctx.globalAlpha = flash * 0.7;
    ctx.strokeStyle = '#dffbff';
    ctx.lineWidth = 1.2 * u;
    const gl = (34 + flash * 26) * u;
    ctx.beginPath();
    ctx.moveTo(starX - gl, starY);
    ctx.lineTo(starX + gl, starY);
    ctx.moveTo(starX, starY - gl);
    ctx.lineTo(starX, starY + gl);
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

let last = 0;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  draw(t, dt);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
