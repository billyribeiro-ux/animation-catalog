/**
 * Elastic tether badge.
 *
 * Couples a floating badge to a fixed anchor point with a spring-damper solver and renders a
 * curved SVG tether whose control point lags behind the badge on its own harmonic spring,
 * producing natural sag at rest and bowing whip oscillation when stretched by the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REST_LENGTH = 138; // px hanging distance below the anchor at rest
const PULL_RATIO = 0.68; // share of pointer distance transferred to the tethered badge
const MAX_STRETCH = 460; // px maximum tether extension from anchor
const BADGE_STIFFNESS = 115; // spring stiffness pulling badge toward equilibrium
const BADGE_DAMPING = 10.5; // lower damping yields lively elastic oscillation
const CORD_STIFFNESS = 180; // spring stiffness on the tether's midpoint bow
const CORD_DAMPING = 9.5; // damping on the tether cord's transverse sway
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const anchorEl = document.querySelector('[data-anchor]');
const badgeEl = document.querySelector('[data-badge]');
const badgeSub = document.querySelector('[data-badge-sub]');
const telemetry = document.querySelector('[data-telemetry]');
const svg = document.querySelector('[data-svg]');
const cordPath = document.querySelector('[data-cord]');
const shadowPath = document.querySelector('[data-shadow]');
const midDot = document.querySelector('[data-mid]');

const anchor = { x: 0, y: 0 };
const pointer = { x: 0, y: 0, active: false };
const badge = { x: 0, y: 0, vx: 0, vy: 0, rot: 0 };
const ctrl = { x: 0, y: 0, vx: 0, vy: 0 };

function measure() {
  const stageRect = stage.getBoundingClientRect();
  const aRect = anchorEl.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
  anchor.x = aRect.left - stageRect.left + aRect.width * 0.5;
  anchor.y = aRect.top - stageRect.top + aRect.height * 0.5;
  if (!pointer.active && badge.x === 0 && badge.y === 0) {
    badge.x = anchor.x + 26;
    badge.y = anchor.y + REST_LENGTH;
    ctrl.x = anchor.x + 60;
    ctrl.y = anchor.y + REST_LENGTH * 0.58;
  }
}

measure();
window.addEventListener('resize', measure);

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const elapsed = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const time = now / 1000;

  // Target equilibrium balances anchor tension against pointer pull.
  let goalX = anchor.x + 26 + Math.sin(time * 1.4) * 8;
  let goalY = anchor.y + REST_LENGTH + Math.cos(time * 1.1) * 5;

  if (pointer.active) {
    const dx = pointer.x - anchor.x;
    const dy = pointer.y - anchor.y;
    const dist = Math.hypot(dx, dy);
    const stretch = Math.min(MAX_STRETCH, dist * PULL_RATIO);
    const scale = dist > 0.001 ? stretch / dist : 0;
    goalX = anchor.x + dx * scale;
    goalY = anchor.y + dy * scale;
  }

  const steps = Math.max(1, Math.ceil(elapsed / 0.016));
  const dt = elapsed / steps;

  for (let s = 0; s < steps; s++) {
    const ax = (goalX - badge.x) * BADGE_STIFFNESS - badge.vx * BADGE_DAMPING;
    const ay = (goalY - badge.y) * BADGE_STIFFNESS - badge.vy * BADGE_DAMPING;
    badge.vx += ax * dt;
    badge.vy += ay * dt;
    badge.x += badge.vx * dt;
    badge.y += badge.vy * dt;

    // Cord control point bows with gravity sag at rest and perpendicular tension under stretch.
    const midX = (anchor.x + badge.x) * 0.5;
    const midY = (anchor.y + badge.y) * 0.5;
    const chordX = badge.x - anchor.x;
    const chordY = badge.y - anchor.y;
    const chordLen = Math.hypot(chordX, chordY) || 1;
    const tautness = Math.min(1, chordLen / MAX_STRETCH);
    const sag = (1 - tautness * 0.65) * 54;
    const wave = Math.sin(time * 4.2) * (6 + tautness * 14);
    const nx = -chordY / chordLen;
    const ny = chordX / chordLen;

    const cGoalX = midX + nx * (wave + 24 * (1 - tautness * 0.3));
    const cGoalY = midY + sag + ny * wave;

    const cax = (cGoalX - ctrl.x) * CORD_STIFFNESS - ctrl.vx * CORD_DAMPING;
    const cay = (cGoalY - ctrl.y) * CORD_STIFFNESS - ctrl.vy * CORD_DAMPING;
    ctrl.vx += cax * dt;
    ctrl.vy += cay * dt;
    ctrl.x += ctrl.vx * dt;
    ctrl.y += ctrl.vy * dt;
  }

  const stretchPx = Math.hypot(badge.x - anchor.x, badge.y - anchor.y);
  const angleDeg = Math.max(-24, Math.min(24, ((badge.x - anchor.x) / 360) * -22 + badge.vx * 0.012));
  badge.rot += (angleDeg - badge.rot) * Math.min(1, elapsed * 14);

  const d = `M ${anchor.x.toFixed(1)} ${anchor.y.toFixed(1)} Q ${ctrl.x.toFixed(1)} ${ctrl.y.toFixed(1)} ${badge.x.toFixed(1)} ${badge.y.toFixed(1)}`;
  const dShadow = `M ${anchor.x.toFixed(1)} ${(anchor.y + 12).toFixed(1)} Q ${ctrl.x.toFixed(1)} ${(ctrl.y + 16).toFixed(1)} ${badge.x.toFixed(1)} ${(badge.y + 14).toFixed(1)}`;
  cordPath.setAttribute('d', d);
  shadowPath.setAttribute('d', dShadow);

  // Midpoint on the quadratic Bézier curve at t = 0.5.
  const bx = 0.25 * anchor.x + 0.5 * ctrl.x + 0.25 * badge.x;
  const by = 0.25 * anchor.y + 0.5 * ctrl.y + 0.25 * badge.y;
  midDot.setAttribute('cx', bx.toFixed(1));
  midDot.setAttribute('cy', by.toFixed(1));

  gsap.set(badgeEl, { x: badge.x, y: badge.y, rotation: badge.rot });

  const stateLabel = pointer.active ? 'TAUT' : 'SLACK';
  telemetry.textContent = `STRETCH ${String(Math.round(stretchPx)).padStart(3, '0')} PX · ${stateLabel}`;
  badgeSub.textContent = `${pointer.active ? 'PULLED' : 'ANCHORED'} · ${badge.rot.toFixed(0)}°`;
});
