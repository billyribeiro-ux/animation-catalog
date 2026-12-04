/**
 * Pull-to-refresh with an elastic indicator. Dragging down rubber-bands the feed (an
 * asymptotic resistance curve, so the pull gets stiffer the further it goes) and reveals a
 * well whose arc stretches with the pull. Past the arm point the arc closes into a charge
 * ring and spins. Releasing while armed runs the refresh cycle; releasing earlier snaps
 * back on an underdamped spring, which is what gives the gesture its elastic character.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PULL = 150; // px of feed travel the rubber band asymptotes to
const ARM_AT = 70; // rendered pull that arms the refresh
const STIFFNESS = 170; // spring stiffness of the rendered pull
const DAMPING = 15; // spring damping; underdamped for the elastic snap-back
const SPIN_SPEED = 340; // deg/s of the charged ring
const REFRESH_MS = 1500; // duration of the refresh cycle
const SWEEP_MAX = 78; // arc sweep (of pathLength 100) when charged
// ---------------------------------------------------------------------------------------------

const app = document.querySelector('[data-app]');
const well = document.querySelector('[data-well]');
const ringSvg = document.querySelector('[data-ringsvg]');
const arcGroup = document.querySelector('[data-arcg]');
const arc = document.querySelector('[data-arc]');
const label = document.querySelector('[data-wlabel]');
const cards = document.querySelector('[data-cards]');
const note = document.querySelector('[data-note]');

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const rubber = (dy) => MAX_PULL * (1 - 1 / (dy / MAX_PULL + 1));

let dragging = false;
let startY = 0;
let targetPull = 0; // where the spring wants to go (drag distance or 0)
let pull = 0; // rendered pull
let vel = 0;
let armed = false;
let mode = 'idle'; // idle | refreshing
let refreshUntil = 0;
let spinAngle = 0;
let spinV = 0;
let wellFade = 0;

app.addEventListener('pointerdown', (event) => {
  if (mode === 'refreshing') return;
  dragging = true;
  startY = event.clientY;
  targetPull = pull;
  app.setPointerCapture(event.pointerId);
  event.preventDefault();
});

window.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const dy = event.clientY - startY;
  targetPull = dy > 0 ? rubber(dy) : 0;
});

window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
function release() {
  if (!dragging) return;
  dragging = false;
  targetPull = 0;
  if (armed && mode === 'idle') {
    mode = 'refreshing';
    refreshUntil = performance.now() + REFRESH_MS;
  }
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - previous) / 1000) || 0.016;
  previous = now;

  if (mode === 'refreshing' && now >= refreshUntil) {
    mode = 'idle';
    note.textContent = 'Updated just now — 4 stories.';
  }

  // Underdamped spring: attack the drag target, snap back elastically on release.
  const h = dt / 2;
  for (let step = 0; step < 2; step += 1) {
    const a = -STIFFNESS * (pull - targetPull) - DAMPING * vel;
    vel += a * h;
    pull += vel * h;
  }
  pull = Math.max(0, pull);

  armed = dragging && pull >= ARM_AT;

  // The charge ring spins; at rest the rotation relaxes back to the arc's origin.
  if (armed) spinV += (SPIN_SPEED - spinV) * Math.min(1, dt * 5);
  else if (mode === 'refreshing') spinV += (SPIN_SPEED * 0.7 - spinV) * Math.min(1, dt * 3);
  else spinV *= Math.exp(-dt * 6);
  spinAngle = (spinAngle + spinV * dt) % 360;
  if (!armed && mode !== 'refreshing' && spinV < 30) spinAngle *= Math.exp(-dt * 8);

  const frac = clamp01(pull / MAX_PULL);
  const charged = armed || mode === 'refreshing';
  const sweep = charged ? SWEEP_MAX : SWEEP_MAX * Math.sqrt(frac);
  arc.setAttribute('stroke-dasharray', `${sweep.toFixed(2)} ${(100 - sweep).toFixed(2)}`);
  arc.setAttribute('stroke-width', (5.5 - frac * 1.8).toFixed(2));
  arcGroup.setAttribute('transform', `rotate(${spinAngle.toFixed(2)} 48 48)`);
  ringSvg.style.transform = `scaleY(${(1 + frac * 0.22).toFixed(3)})`;

  const text =
    mode === 'refreshing' ? 'Refreshing…' : armed ? 'Release to refresh' : 'Pull to refresh';
  if (label.textContent !== text) label.textContent = text;
  label.classList.toggle('armed', armed);

  const want = (dragging && pull > 4) || mode === 'refreshing' || pull > 10 ? 1 : 0;
  wellFade += (want - wellFade) * (1 - Math.exp(-dt * 9));
  well.style.opacity = wellFade.toFixed(3);

  cards.style.transform = `translateY(${pull.toFixed(2)}px)`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
