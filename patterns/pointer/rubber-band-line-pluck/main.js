/**
 * Rubber band line pluck: a horizontal taut string catches and bends smoothly as the
 * pointer crosses it, then snaps free past the release threshold into damped harmonic
 * oscillation with standing-wave overtone echoes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRING_Y_RATIO = 0.42; // vertical placement of the horizontal string (0..1)
const MARGIN_RATIO = 0.075; // left/right anchor inset as a fraction of viewport width
const SNAP_DIST = 112; // vertical pull distance in pixels before the string snaps free
const CATCH_BAND = 42; // vertical distance where an approaching pointer catches the string
const OSC_FREQ = 3.4; // damped harmonic oscillation frequency in Hz
const OSC_DECAY = 0.62; // exponential decay rate per second after plucking
const BEND_SMOOTH = 16; // smoothing speed while actively bending the string
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const stateEl = document.querySelector('[data-state]');
const deflectEl = document.querySelector('[data-deflect]');
const energyEl = document.querySelector('[data-energy]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let leftX = 80;
let rightX = 1200;
let baseY = 300;

const string = {
  grabbed: false,
  pullX: 0.5, // normalized 0..1 along string span
  pullY: 0, // current bend offset in px
  targetPullX: 0.5,
  targetPullY: 0,
  // Harmonic oscillation state (wall-clock anchored for framerate independence)
  pluckAmp: 0,
  pluckTime: 0,
  pluckX: 0.5,
  pluckSign: 1,
};

const pointer = { x: 0, y: 0, prevY: 0, hasPrev: false, inside: false };

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  leftX = width * MARGIN_RATIO;
  rightX = width * (1 - MARGIN_RATIO);
  baseY = height * STRING_Y_RATIO;
}

function triggerPluck(amp, normX, nowSec) {
  string.grabbed = false;
  string.pluckAmp = Math.max(46, Math.min(138, Math.abs(amp) * 1.12));
  string.pluckSign = amp >= 0 ? 1 : -1;
  string.pluckX = Math.max(0.14, Math.min(0.86, normX));
  string.pluckTime = nowSec;
  string.pullY = 0;
  string.targetPullY = 0;
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const nowSec = performance.now() / 1000;

  const span = Math.max(1, rightX - leftX);
  const normX = Math.max(0.08, Math.min(0.92, (x - leftX) / span));
  const withinX = x >= leftX && x <= rightX;
  const dy = y - baseY;

  if (!pointer.hasPrev) {
    pointer.prevY = y;
    pointer.hasPrev = true;
  }

  const crossed =
    withinX &&
    ((pointer.prevY <= baseY && y >= baseY) || (pointer.prevY >= baseY && y <= baseY));

  if (!string.grabbed) {
    if (withinX && (crossed || Math.abs(dy) < CATCH_BAND)) {
      if (Math.abs(dy) <= SNAP_DIST) {
        string.grabbed = true;
        string.pluckAmp = 0;
        string.targetPullX = normX;
        string.targetPullY = dy;
      } else {
        // Fast whip straight across triggers an immediate pluck
        triggerPluck(Math.sign(dy) * SNAP_DIST, normX, nowSec);
      }
    }
  } else {
    if (!withinX || Math.abs(dy) > SNAP_DIST) {
      triggerPluck(Math.sign(dy || string.pullY || 1) * Math.max(Math.abs(string.pullY), SNAP_DIST * 0.9), string.pullX, nowSec);
    } else {
      string.targetPullX = normX;
      string.targetPullY = dy;
    }
  }

  pointer.x = x;
  pointer.y = y;
  pointer.prevY = y;
  pointer.inside = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.inside = false;
  pointer.hasPrev = false;
  if (string.grabbed) {
    triggerPluck(string.pullY, string.pullX, performance.now() / 1000);
  }
});

function sampleCurveY(t, cx, cy, overtonePhase, overtoneAmp) {
  // Quadratic Bézier deflection shifted cleanly by anchor ratio cx
  const quad = 4 * t * (1 - t);
  const skew = Math.exp(-(((t - cx) / 0.36) ** 2));
  const primary = cy * (quad * 0.55 + skew * 0.45) * Math.sin(t * Math.PI);
  const harmonic2 = Math.sin(t * Math.PI * 2) * overtoneAmp * Math.sin(overtonePhase * 2);
  return baseY + primary + harmonic2;
}

function strokeString(cx, cy, overtonePhase, overtoneAmp, strokeStyle, lineWidth) {
  const steps = 64;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = leftX + (rightX - leftX) * t;
    const y = sampleCurveY(t, cx, cy, overtonePhase, overtoneAmp);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function render(nowSec, dt) {
  ctx.clearRect(0, 0, width, height);

  // Subtle acoustic scale ruler ticks along the resting axis
  ctx.save();
  ctx.strokeStyle = 'rgba(24, 23, 28, 0.08)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(leftX, baseY);
  ctx.lineTo(rightX, baseY);
  ctx.stroke();
  ctx.setLineDash([]);

  const divisions = 16;
  for (let i = 0; i <= divisions; i++) {
    const tx = leftX + ((rightX - leftX) * i) / divisions;
    const major = i % 4 === 0;
    const tickH = major ? 12 : 6;
    ctx.strokeStyle = major ? 'rgba(24, 23, 28, 0.22)' : 'rgba(24, 23, 28, 0.1)';
    ctx.beginPath();
    ctx.moveTo(tx, baseY - tickH);
    ctx.lineTo(tx, baseY + tickH);
    ctx.stroke();
  }
  ctx.restore();

  let currentY = 0;
  let currentX = 0.5;
  let env = 0;
  let phase = 0;

  if (string.grabbed) {
    const k = 1 - Math.exp(-BEND_SMOOTH * dt);
    string.pullX += (string.targetPullX - string.pullX) * k;
    string.pullY += (string.targetPullY - string.pullY) * k;
    currentX = string.pullX;
    currentY = string.pullY;
    env = Math.abs(currentY);
    stateEl.textContent = 'Tensioned';
  } else if (string.pluckAmp > 0.3) {
    const elapsed = Math.max(0, nowSec - string.pluckTime);
    const decay = Math.exp(-OSC_DECAY * elapsed);
    env = string.pluckAmp * decay;
    if (env < 0.35) {
      string.pluckAmp = 0;
      env = 0;
      stateEl.textContent = 'Taut';
    } else {
      phase = elapsed * Math.PI * 2 * OSC_FREQ;
      currentX = string.pluckX;
      currentY = env * string.pluckSign * Math.cos(phase);
      stateEl.textContent = 'Vibrating';
    }
  } else {
    stateEl.textContent = 'Taut';
  }

  // If vibrating, draw standing-wave harmonic envelope & phase-shifted resonance echoes
  if (!string.grabbed && env > 1.5) {
    const steps = 64;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = leftX + (rightX - leftX) * t;
      const yTop = sampleCurveY(t, currentX, -env * 0.92, 0, 0);
      if (i === 0) ctx.moveTo(x, yTop);
      else ctx.lineTo(x, yTop);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const x = leftX + (rightX - leftX) * t;
      const yBot = sampleCurveY(t, currentX, env * 0.92, 0, 0);
      ctx.lineTo(x, yBot);
    }
    ctx.closePath();
    const fillAlpha = Math.min(0.14, (env / 120) * 0.14);
    ctx.fillStyle = `rgba(212, 73, 31, ${fillAlpha.toFixed(3)})`;
    ctx.fill();
    ctx.restore();

    // Motion-echo harmonic overtones so oscillation reads clearly even in a single frame
    const echoes = [-0.65, -0.32, 0.35];
    for (const shift of echoes) {
      const echoY = env * string.pluckSign * Math.cos(phase + shift);
      strokeString(
        currentX,
        echoY,
        phase + shift,
        env * 0.16,
        `rgba(212, 73, 31, ${(0.22 * Math.min(1, env / 40)).toFixed(3)})`,
        1.35
      );
    }
  }

  // Tension guide line from rest axis to contact point when actively bent
  if (string.grabbed && Math.abs(currentY) > 4) {
    const contactX = leftX + (rightX - leftX) * currentX;
    const contactY = sampleCurveY(currentX, currentX, currentY, 0, 0);
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 73, 31, 0.32)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(contactX, baseY);
    ctx.lineTo(contactX, contactY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#d4491f';
    ctx.beginPath();
    ctx.arc(contactX, contactY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Primary taut / bent / vibrating string
  const energyRatio = Math.min(1, env / SNAP_DIST);
  const mainColor = energyRatio > 0.04 ? '#d4491f' : '#18171c';
  strokeString(currentX, currentY, phase, !string.grabbed ? env * 0.14 : 0, mainColor, 2.4 + energyRatio * 0.9);

  // Machined anchor pins at both ends
  for (const ax of [leftX, rightX]) {
    ctx.fillStyle = '#f5f2eb';
    ctx.strokeStyle = '#18171c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ax, baseY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = energyRatio > 0.05 ? '#d4491f' : '#18171c';
    ctx.beginPath();
    ctx.arc(ax, baseY, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const sign = currentY >= 0 ? '+' : '';
  deflectEl.textContent = `${sign}${currentY.toFixed(1)}px`;
  energyEl.textContent = `${Math.round(energyRatio * 100)}%`;
}

new ResizeObserver(resize).observe(stage);
resize();
render(performance.now() / 1000, 0.016);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
  last = now;
  render(now / 1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
