/**
 * Pendulum swing wipe transition.
 *
 * A heavy turned-brass pendulum bob hangs on a long arm from an ink-and-brass pivot at top
 * centre. Clicking releases the bob from the left of its arc (−40°): it swings through dead
 * centre (revealing the cream new page in its wake along the arm's line), reaches the right
 * apex (+42°) to complete the wipe, and damps back to rest at centre (0°).
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_ANGLE = -40; // degrees left of plumb where the bob waits before release
const PEAK_ANGLE = 42; // degrees right of plumb reached at the end of the wipe stroke
const SWEEP_DURATION = 1.48; // seconds for the main left-to-right wiping swing
const SETTLE_DURATION = 0.48; // seconds to damp back to rest at 0°
const ARM_RATIO = 0.68; // arm length as a fraction of viewport height
const BOB_RADIUS = 54; // radius of the brass bob in CSS pixels
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const newView = document.querySelector('[data-new-view]');
const trigger = document.querySelector('[data-trigger]');
const readout = document.querySelector('[data-readout]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  angle: START_ANGLE, // current pendulum angle in degrees (negative = left, positive = right)
  wipe: 0, // 0 = old ochre page, 1 = full cream new page
  page: 0, // 0 = ochre, 1 = cream
};

let width = window.innerWidth;
let height = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let activeTimeline = null;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  render();
}

/**
 * Compute an angular wipe polygon whose moving seam tracks the pendulum arm's line
 * from the pivot across the viewport, reaching 100% coverage as wipe approaches 1.
 */
function applyWipeClip(wipe) {
  if (wipe <= 0.001) {
    newView.style.clipPath = 'polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)';
    return;
  }
  if (wipe >= 0.999) {
    newView.style.clipPath = 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
    return;
  }

  const pivotX = width * 0.5;
  const pivotY = 44;

  // Map wipe (0..1) smoothly so at wipe=0.5 the seam is vertical (0°) right through the bob
  const thetaDeg = START_ANGLE + (PEAK_ANGLE - START_ANGLE) * wipe;
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const sinT = Math.sin(thetaRad);
  const cosT = Math.cos(thetaRad);

  // Also ease the top-edge anchor from left corner to right corner so no corner lags behind
  const topEdgeX = Math.max(0, Math.min(width, pivotX + (wipe - 0.5) * width * 2.1));
  const rayLen = Math.hypot(width, height) * 1.4;
  const endX = pivotX + sinT * rayLen;
  const endY = pivotY + cosT * rayLen;

  const pTop = `${((topEdgeX / width) * 100).toFixed(2)}% 0%`;
  const pPivot = `${((pivotX / width) * 100).toFixed(2)}% ${((pivotY / height) * 100).toFixed(2)}%`;
  const pEnd = `${((endX / width) * 100).toFixed(2)}% ${((endY / height) * 100).toFixed(2)}%`;

  if (endX <= width) {
    newView.style.clipPath = `polygon(0% 0%, ${pTop}, ${pPivot}, ${pEnd}, 0% 100%)`;
  } else {
    newView.style.clipPath = `polygon(0% 0%, ${pTop}, ${pPivot}, ${pEnd}, 100% 100%, 0% 100%)`;
  }
}

function drawPendulum() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const pivotX = width * 0.5;
  const pivotY = 44;
  const armLen = Math.min(480, height * ARM_RATIO);
  const rad = (state.angle * Math.PI) / 180;
  const bobX = pivotX + Math.sin(rad) * armLen;
  const bobY = pivotY + Math.cos(rad) * armLen;

  // 1. Calibrated ink-and-brass arc track behind the bob's path
  const arcRadius = armLen;
  const aStart = Math.PI * 0.5 - (46 * Math.PI) / 180;
  const aEnd = Math.PI * 0.5 + (46 * Math.PI) / 180;

  ctx.save();
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, arcRadius, aStart, aEnd);
  ctx.strokeStyle = 'rgba(21, 20, 18, 0.24)';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(pivotX, pivotY, arcRadius, aStart, aEnd);
  ctx.strokeStyle = 'rgba(212, 166, 74, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Degree ticks along the ink arc
  for (let deg = -40; deg <= 40; deg += 10) {
    const tRad = (deg * Math.PI) / 180;
    const isMajor = deg === 0 || Math.abs(deg) === 40;
    const r0 = arcRadius - (isMajor ? 10 : 6);
    const r1 = arcRadius + (isMajor ? 10 : 6);
    ctx.beginPath();
    ctx.moveTo(pivotX + Math.sin(tRad) * r0, pivotY + Math.cos(tRad) * r0);
    ctx.lineTo(pivotX + Math.sin(tRad) * r1, pivotY + Math.cos(tRad) * r1);
    ctx.strokeStyle = isMajor ? 'rgba(21, 20, 18, 0.72)' : 'rgba(21, 20, 18, 0.34)';
    ctx.lineWidth = isMajor ? 2 : 1;
    ctx.stroke();
  }
  ctx.restore();

  // 2. Top-centre dark ink escutcheon bridge & brass pivot bearing
  ctx.save();
  ctx.fillStyle = '#151412';
  ctx.beginPath();
  ctx.roundRect(pivotX - 72, 14, 144, 44, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 166, 74, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 3. Long dark-ink & brass pendulum arm with subtle shadow
  ctx.save();
  ctx.shadowColor = 'rgba(21, 20, 18, 0.35)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;

  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(bobX, bobY);
  ctx.strokeStyle = '#151412';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Brass inlay spine down the centre of the ink rod
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(bobX, bobY);
  ctx.strokeStyle = '#d4a64a';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Pivot brass cap
  const pivGrad = ctx.createRadialGradient(pivotX - 4, pivotY - 4, 2, pivotX, pivotY, 15);
  pivGrad.addColorStop(0, '#f8e1a0');
  pivGrad.addColorStop(0.55, '#c9973b');
  pivGrad.addColorStop(1, '#6d4b12');
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 14, 0, Math.PI * 2);
  ctx.fillStyle = pivGrad;
  ctx.fill();
  ctx.strokeStyle = '#151412';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 4. Heavy turned brass bob framed in an ink bezel
  ctx.save();
  ctx.translate(bobX, bobY);
  ctx.rotate(-rad);

  // Soft cast shadow
  ctx.save();
  ctx.shadowColor = 'rgba(21, 20, 18, 0.42)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 8;
  ctx.shadowOffsetY = 14;

  // Plumb rating nut below the bob
  ctx.beginPath();
  ctx.moveTo(-7, BOB_RADIUS - 2);
  ctx.lineTo(7, BOB_RADIUS - 2);
  ctx.lineTo(0, BOB_RADIUS + 20);
  ctx.closePath();
  ctx.fillStyle = '#151412';
  ctx.fill();

  // Outer ink bezel
  ctx.beginPath();
  ctx.arc(0, 0, BOB_RADIUS + 6, 0, Math.PI * 2);
  ctx.fillStyle = '#151412';
  ctx.fill();
  ctx.restore();

  // Turned brass body
  const bobGrad = ctx.createRadialGradient(
    -BOB_RADIUS * 0.34,
    -BOB_RADIUS * 0.34,
    BOB_RADIUS * 0.08,
    0,
    0,
    BOB_RADIUS
  );
  bobGrad.addColorStop(0, '#fff0be');
  bobGrad.addColorStop(0.28, '#e3b85d');
  bobGrad.addColorStop(0.68, '#b37e24');
  bobGrad.addColorStop(1, '#5e3f0e');

  ctx.beginPath();
  ctx.arc(0, 0, BOB_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = bobGrad;
  ctx.fill();

  // Concentric lathe grooves on the brass face
  for (const r of [BOB_RADIUS * 0.82, BOB_RADIUS * 0.62, BOB_RADIUS * 0.34]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(21, 20, 18, 0.22)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  // Centre brass jewel boss
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#151412';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-1.5, -1.5, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f5d88a';
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function render() {
  applyWipeClip(state.wipe);
  drawPendulum();
  const deg = Math.round(state.angle);
  const sign = deg < 0 ? '−' : deg > 0 ? '+' : '';
  readout.textContent = `${sign}${String(Math.abs(deg)).padStart(2, '0')}°`;
}

function playTransition() {
  if (activeTimeline) activeTimeline.kill();

  if (state.page === 0) {
    if (reduced) {
      state.angle = 0;
      state.wipe = 1;
      state.page = 1;
      trigger.textContent = 'Reset to Movement I';
      render();
      return;
    }

    // Forward swing: starts at -40°, passes 0° at ~1.0s (half wiped), peaks at +42° at 1.48s,
    // then damps back cleanly to rest at 0° by 1.96s with the new cream page whole.
    activeTimeline = gsap.timeline({
      onUpdate: render,
      onComplete() {
        state.page = 1;
        trigger.textContent = 'Reset to Movement I';
      },
    });

    activeTimeline
      .to(
        state,
        {
          angle: 0,
          wipe: 0.5,
          duration: SWEEP_DURATION * 0.68,
          ease: 'power2.in',
        },
        0
      )
      .to(
        state,
        {
          angle: PEAK_ANGLE,
          wipe: 1,
          duration: SWEEP_DURATION * 0.32,
          ease: 'power2.out',
        },
        SWEEP_DURATION * 0.68
      )
      .to(
        state,
        {
          angle: 0,
          duration: SETTLE_DURATION,
          ease: 'power3.out',
        },
        SWEEP_DURATION
      );
  } else {
    // Return to Movement I so visitors can replay the transition
    if (reduced) {
      state.angle = START_ANGLE;
      state.wipe = 0;
      state.page = 0;
      trigger.textContent = 'Release pendulum';
      render();
      return;
    }

    activeTimeline = gsap.timeline({
      onUpdate: render,
      onComplete() {
        state.page = 0;
        trigger.textContent = 'Release pendulum';
      },
    });

    activeTimeline.to(
      state,
      {
        angle: START_ANGLE,
        wipe: 0,
        duration: 1.1,
        ease: 'power2.inOut',
      },
      0
    );
  }
}

trigger.addEventListener('click', playTransition);
window.addEventListener('resize', resize);
resize();
