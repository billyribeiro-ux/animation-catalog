/**
 * Drag threshold trigger.
 *
 * Dragging the handle along the rail builds arming tension until it crosses the 68% threshold,
 * latching into a confirmed production state. Releasing early springs back to standby. Hovering
 * the console drives a wall-clock preview sweep that passes through arming and crosses the
 * threshold so every state is visible on hover.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const THRESHOLD = 0.68; // normalized drag distance required to fire the trigger
const RETURN_DURATION = 0.55; // seconds to spring back when released before threshold
const LATCH_DURATION = 0.34; // seconds to snap to 100% once threshold is crossed
const ARMING_PREVIEW = 0.56; // hover-center arming position just before the threshold
// ---------------------------------------------------------------------------------------------

const consoleEl = document.querySelector('[data-threshold-stage]');
const rail = document.querySelector('[data-rail]');
const fill = document.querySelector('[data-fill]');
const handle = document.querySelector('[data-threshold-handle]');
const statusEl = document.querySelector('[data-status]');
const pctEl = document.querySelector('[data-pct]');
const promptEl = document.querySelector('[data-prompt]');
const hintEl = document.querySelector('[data-hint]');
const readoutEl = document.querySelector('[data-readout]');
const resetBtn = document.querySelector('[data-reset]');

const state = {
  progress: 0,
  maxTravel: 600,
  dragging: false,
  triggered: false,
  hovered: false,
  hoverStartMs: 0,
  startClientX: 0,
  startProgress: 0,
};

let activeTween = null;

function measure() {
  const railW = rail.clientWidth;
  const handleW = handle.offsetWidth;
  state.maxTravel = Math.max(40, railW - handleW - 18);
  render();
}

function render() {
  const p = Math.max(0, Math.min(1, state.progress));
  const x = p * state.maxTravel;
  gsap.set(handle, { x });

  const railW = Math.max(1, rail.clientWidth);
  const fillScale = Math.min(1, (x + handle.offsetWidth * 0.58) / railW);
  gsap.set(fill, { scaleX: p <= 0.005 ? 0 : fillScale });

  const crossed = state.triggered || p >= THRESHOLD;
  const arming = !crossed && p > 0.04;

  consoleEl.classList.toggle('is-arming', arming);
  consoleEl.classList.toggle('is-triggered', crossed);

  const pct = Math.round(p * 100);
  pctEl.textContent = crossed ? 'OK' : `${String(pct).padStart(2, '0')}%`;

  const label = crossed ? 'DEPLOYED' : arming ? 'ARMING' : 'STANDBY';
  statusEl.textContent = label;
  promptEl.textContent = crossed
    ? 'RELEASE 4.8.2 PROMOTED TO 14 REGIONS'
    : arming
      ? `HOLD & CROSS ${Math.round(THRESHOLD * 100)}% THRESHOLD`
      : `SLIDE RIGHT PAST ${Math.round(THRESHOLD * 100)}% TO CONFIRM`;
  hintEl.textContent = crossed
    ? 'Threshold crossed — release confirmed and latched.'
    : arming
      ? `${Math.max(0, Math.round((THRESHOLD - p) * 100))}% remaining to trigger confirmation.`
      : 'Releasing before 68% cancels and returns to standby.';
  readoutEl.textContent = `${String(pct).padStart(3, '0')}% · ${label}`;
}

function setProgressAnimated(target, duration, ease, markTriggered = false) {
  if (activeTween) activeTween.kill();
  activeTween = gsap.to(state, {
    progress: target,
    duration,
    ease,
    onUpdate: render,
    onComplete() {
      state.triggered = markTriggered;
      render();
    },
  });
}

function resetLatch() {
  state.triggered = false;
  setProgressAnimated(0, RETURN_DURATION, 'back.out(1.2)', false);
}

resetBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  state.hovered = false;
  resetLatch();
});

handle.addEventListener('pointerdown', (event) => {
  event.stopPropagation();
  if (activeTween) activeTween.kill();
  state.dragging = true;
  state.hovered = false;
  state.triggered = false;
  state.startClientX = event.clientX;
  state.startProgress = state.progress;
  handle.setPointerCapture(event.pointerId);
  handle.classList.add('is-dragging');
});

handle.addEventListener('pointermove', (event) => {
  if (!state.dragging) return;
  const delta = (event.clientX - state.startClientX) / state.maxTravel;
  state.progress = Math.max(0, Math.min(1, state.startProgress + delta));
  state.triggered = state.progress >= THRESHOLD;
  render();
});

function endDrag(event) {
  if (!state.dragging) return;
  state.dragging = false;
  handle.classList.remove('is-dragging');
  if (event.pointerId !== undefined && handle.hasPointerCapture(event.pointerId)) {
    handle.releasePointerCapture(event.pointerId);
  }
  if (state.progress >= THRESHOLD) {
    state.triggered = true;
    setProgressAnimated(1, LATCH_DURATION, 'power3.out', true);
    gsap.fromTo(
      handle,
      { scale: 1.07 },
      { scale: 1, duration: 0.45, ease: 'elastic.out(1.2, 0.4)' }
    );
  } else {
    state.triggered = false;
    setProgressAnimated(0, RETURN_DURATION, 'elastic.out(1, 0.5)', false);
  }
}

handle.addEventListener('pointerup', endDrag);
handle.addEventListener('pointercancel', endDrag);

consoleEl.addEventListener('pointerenter', () => {
  if (state.dragging) return;
  state.hovered = true;
  state.triggered = false;
  setProgressAnimated(ARMING_PREVIEW, 0.42, 'power3.out', false);
});

consoleEl.addEventListener('pointermove', (event) => {
  if (state.dragging || !state.hovered) return;
  const rect = consoleEl.getBoundingClientRect();
  const ny = (event.clientY - rect.top) / rect.height;
  // Center hover demonstrates amber ARMING; moving lower into the console crosses the 68% gate.
  if (ny > 0.6 && !state.triggered) {
    state.triggered = true;
    setProgressAnimated(1, LATCH_DURATION, 'power3.out', true);
    gsap.fromTo(
      handle,
      { scale: 1.07 },
      { scale: 1, duration: 0.45, ease: 'elastic.out(1.2, 0.4)' }
    );
  }
});

consoleEl.addEventListener('pointerleave', () => {
  if (state.dragging) return;
  state.hovered = false;
  resetLatch();
});

new ResizeObserver(measure).observe(rail);
measure();
