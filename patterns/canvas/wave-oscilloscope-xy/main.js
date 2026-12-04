/**
 * XY-mode oscilloscope. Channel A drives x, channel B drives y; the ratio is 3:2 and the
 * phase between the channels drifts slowly, so the beam draws a Lissajous figure that
 * rotates through ellipses, bows ties and pretzels. The phosphor trail is a pure function
 * of the clock: the last TRAIL seconds of the beam's path are re-stroked every frame in
 * alpha-graded groups, freshest last, with a bright live dot at the beam position.
 */

// --- Tunables ---------------------------------------------------------------------------------
const F0 = 0.85; // base frequency of both channels, Hz
const RATIO_X = 3; // channel A multiples of the base
const RATIO_Y = 2; // channel B multiples of the base
const DRIFT = 0.08; // phase drift between the channels, cycles per second
const TRAIL = 1.15; // seconds of phosphor persistence
const GROUPS = 9; // alpha-graded segments the trail is re-stroked in
const STEP = 1 / 220; // seconds between trail samples
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const wrapper = document.querySelector('[data-screen]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseValue = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let radius = 0;
let beamX = 0;
let beamY = 0;

function layout() {
  W = Math.max(1, wrapper.clientWidth);
  H = Math.max(1, wrapper.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W / 2;
  cy = H / 2;
  radius = Math.min(W, H) * 0.44;
}

function beam(t) {
  const dPhase = TAU * DRIFT * t;
  const ax = 0.62 + 0.18 * Math.sin(TAU * 0.041 * t);
  const ay = 0.72 + 0.14 * Math.sin(TAU * 0.053 * t + 1.3);
  beamX = cx + ax * radius * Math.sin(TAU * RATIO_X * F0 * t + dPhase);
  beamY = cy - ay * radius * Math.sin(TAU * RATIO_Y * F0 * t);
}

function graticule() {
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(125, 255, 176, 0.1)';
  ctx.beginPath();
  for (let i = 1; i < 10; i++) {
    const x = (W * i) / 10;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let i = 1; i < 8; i++) {
    const y = (H * i) / 8;
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125, 255, 176, 0.28)';
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, H);
  ctx.moveTo(0, cy);
  ctx.lineTo(W, cy);
  ctx.stroke();
  // fine ticks along the centre axes
  ctx.strokeStyle = 'rgba(125, 255, 176, 0.2)';
  ctx.beginPath();
  for (let i = -5; i <= 5; i++) {
    if (i === 0) continue;
    const d = (radius * 2 * i) / 5;
    ctx.moveTo(cx + d / 2, cy - 4);
    ctx.lineTo(cx + d / 2, cy + 4);
    ctx.moveTo(cx - 4, cy + d / 2);
    ctx.lineTo(cx + 4, cy + d / 2);
  }
  ctx.stroke();
}

function frame(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, W, H);
  graticule();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const start = t - TRAIL;
  for (let g = 0; g < GROUPS; g++) {
    const g0 = start + (TRAIL * g) / GROUPS;
    const g1 = start + (TRAIL * (g + 1)) / GROUPS;
    const fresh = (g + 1) / GROUPS;
    const a = 0.04 + Math.pow(fresh, 1.7) * 0.5;
    ctx.strokeStyle = `rgba(125, 255, 176, ${a.toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let ts = g0; ts < g1; ts += STEP) {
      beam(ts);
      ctx.lineTo(beamX, beamY);
    }
    beam(g1);
    ctx.lineTo(beamX, beamY);
    ctx.stroke();
    if (g === GROUPS - 1) {
      // a soft bloom under the freshest pass
      ctx.strokeStyle = 'rgba(125, 255, 176, 0.1)';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  // live beam
  beam(t);
  ctx.beginPath();
  ctx.arc(beamX, beamY, 6, 0, TAU);
  ctx.fillStyle = 'rgba(190, 255, 214, 0.22)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(beamX, beamY, 2.2, 0, TAU);
  ctx.fillStyle = '#eafff2';
  ctx.fill();

  if (phaseValue) {
    const deg = Math.round(((((DRIFT * t) % 1) + 1) % 1) * 360);
    phaseValue.textContent = `${String(deg).padStart(3, '0')}°`;
  }
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
