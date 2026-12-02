/**
 * Magnetic divider: full-width SVG horizontal rules bow elastically toward the pointer using a
 * damped spring quadratic Bezier curve. While the pointer lingers near a rule, a gentle harmonic
 * sway keeps the tension visibly alive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PULL_RADIUS = 175; // vertical px distance within which a rule senses the cursor
const MAX_BEND = 62; // maximum px vertical deflection at the control point
const STIFFNESS = 115; // spring stiffness for elastic pull and release
const DAMPING = 9.5; // spring damping coefficient
const SWAY_AMP = 14; // subtle harmonic sway amplitude while magnetized (px)
const SWAY_SPEED = 4.2; // harmonic sway angular frequency (rad/s)
// ---------------------------------------------------------------------------------------------

const surface = document.querySelector('[data-surface]');
const readout = document.querySelector('[data-readout]');
const rows = [...document.querySelectorAll('[data-row]')];
const SVG_MID_Y = 67;

const dividers = [...document.querySelectorAll('[data-divider]')].map((slot) => ({
  slot,
  path: slot.querySelector('[data-line]'),
  node: slot.querySelector('[data-node]'),
  rect: slot.getBoundingClientRect(),
  bendY: 0,
  velY: 0,
  anchorX: 0.5,
  pullRatio: 0,
}));

const pointer = {
  active: false,
  x: window.innerWidth * 0.5,
  y: -999,
  hoverTime: 0,
};

function measure() {
  for (const item of dividers) {
    item.rect = item.slot.getBoundingClientRect();
  }
}

function drawDivider(item, nowSec) {
  const w = Math.max(1, item.rect.width);
  const cx = Math.max(24, Math.min(w - 24, item.anchorX * w));
  const cy = SVG_MID_Y + item.bendY;
  // Quadratic curve passes through (cx, SVG_MID_Y + bendY * 0.5) at t = 0.5
  item.path.setAttribute('d', `M 0 ${SVG_MID_Y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${w.toFixed(1)} ${SVG_MID_Y}`);

  const tension = Math.min(1, Math.abs(item.bendY) / MAX_BEND);
  const strokeWidth = (1.5 + tension * 1.8).toFixed(2);
  item.path.setAttribute('stroke-width', strokeWidth);
  item.path.setAttribute('stroke', tension > 0.14 ? '#c84722' : '#171512');

  const midCurveY = SVG_MID_Y + item.bendY * 0.5;
  item.node.setAttribute('cx', cx.toFixed(1));
  item.node.setAttribute('cy', midCurveY.toFixed(1));
  item.node.setAttribute('r', (3.2 + tension * 3.2).toFixed(2));
  item.node.setAttribute('opacity', tension > 0.08 ? Math.min(1, tension * 1.4).toFixed(2) : '0');
  return Math.abs(item.bendY * 0.5);
}

surface.addEventListener('pointerenter', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.hoverTime = 0;
});

surface.addEventListener('pointermove', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

surface.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(measure).observe(surface);
window.addEventListener('scroll', measure, { passive: true });
measure();

let lastMs = performance.now();

function frame(nowMs) {
  const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  const nowSec = nowMs / 1000;

  if (pointer.active) pointer.hoverTime += dt;

  // Sub-step spring physics so low-fps software rendering remains stable and snappy.
  const substeps = Math.max(1, Math.ceil(dt / 0.016));
  const stepDt = dt / substeps;

  let peakPx = 0;
  let activeCount = 0;

  for (let i = 0; i < dividers.length; i++) {
    const item = dividers[i];
    const lineY = item.rect.top + item.rect.height * 0.5;
    let targetBend = 0;
    let targetAnchor = item.anchorX;

    if (pointer.active) {
      const dy = pointer.y - lineY;
      const absDy = Math.abs(dy);
      if (absDy < PULL_RADIUS) {
        const proximity = 1 - absDy / PULL_RADIUS;
        const sign = dy >= 0 ? 1 : -1;
        // Ensure a strong clear bow even when pointer sits close to the center of the adjacent row.
        const basePull = sign * Math.sin(proximity * Math.PI * 0.5) * MAX_BEND;
        const sway = Math.sin(pointer.hoverTime * SWAY_SPEED + i * 1.3) * SWAY_AMP * proximity;
        const xDrift = Math.cos(pointer.hoverTime * 2.1 + i) * 0.08 * proximity;
        targetBend = basePull + sway;
        targetAnchor = Math.max(0.08, Math.min(0.92, (pointer.x - item.rect.left) / Math.max(1, item.rect.width) + xDrift));
        activeCount++;
      }
    }

    item.anchorX += (targetAnchor - item.anchorX) * (1 - Math.exp(-10 * dt));

    for (let s = 0; s < substeps; s++) {
      const accel = (targetBend - item.bendY) * STIFFNESS - item.velY * DAMPING;
      item.velY += accel * stepDt;
      item.bendY += item.velY * stepDt;
    }

    const visualPx = drawDivider(item, nowSec);
    if (visualPx > peakPx) peakPx = visualPx;
  }

  for (const row of rows) {
    const rect = row.getBoundingClientRect();
    const isNear = pointer.active && pointer.y >= rect.top - 16 && pointer.y <= rect.bottom + 16;
    row.classList.toggle('is-near', isNear);
  }

  readout.textContent =
    activeCount > 0
      ? `${peakPx.toFixed(1).padStart(4, '0')} px · MAGNETIZED`
      : '00.0 px · IDLE';

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
