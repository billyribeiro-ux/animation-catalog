/**
 * Pull-to-refresh spinner. Dragging the feed downward applies rubber-band damping, draws an SVG
 * progress ring proportionally to pull travel, and locks into a spinning refresh detent when
 * released past the threshold. Hovering runs a timed pull-and-spin preview cycle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PULL = 124; // px asymptotic maximum rubber-band stretch
const RESISTANCE = 148; // px drag distance for 63% of MAX_PULL
const THRESHOLD = 84; // px pull distance required to arm refresh
const DETENT_Y = 88; // px resting offset while the spinner runs
const REFRESH_DURATION = 1.05; // seconds the spinner rotates before snapping shut
const RING_RADIUS = 13; // SVG circle radius in viewBox units
const AMBIENT_PULL_S = 0.85; // seconds the hover preview stretches downward
const AMBIENT_SPIN_S = 1.1; // seconds the hover preview holds in the spinning detent
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const tray = document.querySelector('[data-tray]');
const list = document.querySelector('[data-list]');
const spinnerWrap = document.querySelector('[data-spinner-wrap]');
const ring = document.querySelector('[data-ring]');
const pullLabel = document.querySelector('[data-pull-label]');
const pullReadout = document.querySelector('[data-pull-readout]');
const phaseReadout = document.querySelector('[data-phase-readout]');
const syncedEl = document.querySelector('[data-synced]');
const firstCard = document.querySelector('[data-first-card]');
const firstTime = document.querySelector('[data-first-time]');

const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
ring.setAttribute('stroke-dasharray', CIRCUMFERENCE.toFixed(2));
ring.setAttribute('stroke-dashoffset', CIRCUMFERENCE.toFixed(2));

const state = {
  pull: 0,
  spinAngle: -90,
  refreshing: false,
  dragging: false,
  hovering: false,
  manual: false,
  hoverStart: 0,
  startY: 0,
  syncCount: 0,
};

let settleTween = null;

function renderPull(pull, { spinning = false, angle = -90, phase = 'IDLE' } = {}) {
  state.pull = Math.max(0, pull);
  const progress = Math.min(1, state.pull / THRESHOLD);

  list.style.transform = `translate3d(0, ${state.pull.toFixed(1)}px, 0)`;
  tray.style.height = `${Math.max(DETENT_Y, state.pull).toFixed(1)}px`;

  const scale = 0.58 + Math.min(1, state.pull / 56) * 0.42;
  const opacity = Math.min(1, state.pull / 26);
  spinnerWrap.style.transform = `scale(${scale.toFixed(3)})`;
  spinnerWrap.style.opacity = opacity.toFixed(3);

  const arcShare = spinning ? 0.72 : Math.max(0.06, progress * 0.86);
  const dashOffset = CIRCUMFERENCE * (1 - arcShare);
  ring.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));
  ring.setAttribute('transform', `rotate(${angle.toFixed(1)} 18 18)`);

  pullLabel.style.opacity = Math.min(1, Math.max(0, (state.pull - 20) / 40)).toFixed(3);
  if (spinning) {
    pullLabel.textContent = 'Syncing dispatch...';
  } else if (progress >= 1) {
    pullLabel.textContent = 'Release to refresh';
  } else {
    pullLabel.textContent = 'Pull to refresh';
  }

  pullReadout.textContent = `${String(Math.round(state.pull)).padStart(3, '0')} px`;
  phaseReadout.textContent = phase;
}

function rubberBand(dy) {
  if (dy <= 0) return 0;
  return MAX_PULL * (1 - Math.exp(-dy / RESISTANCE));
}

function finishRefresh() {
  state.refreshing = false;
  state.syncCount += 1;
  syncedEl.textContent = `Updated just now · #${state.syncCount}`;
  firstTime.textContent = 'now';
  firstCard.classList.add('fresh');

  const proxy = { y: state.pull };
  settleTween = gsap.to(proxy, {
    y: 0,
    duration: 0.48,
    ease: 'back.out(1.2)',
    onUpdate: () => renderPull(proxy.y, { angle: state.spinAngle, phase: 'SETTLING' }),
    onComplete: () => renderPull(0, { angle: -90, phase: 'SYNCED' }),
  });
}

function triggerRefresh() {
  state.refreshing = true;
  if (settleTween) settleTween.kill();
  const proxy = { y: state.pull };
  settleTween = gsap.to(proxy, {
    y: DETENT_Y,
    duration: 0.32,
    ease: 'power3.out',
    onUpdate: () => renderPull(proxy.y, { spinning: true, angle: state.spinAngle, phase: 'SYNCING' }),
  });

  gsap.delayedCall(REFRESH_DURATION, () => {
    if (state.refreshing && state.manual) finishRefresh();
  });
}

shell.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  if (settleTween) settleTween.kill();
  state.manual = true;
  state.refreshing = false;
  state.dragging = true;
  state.startY = event.clientY;
  shell.setPointerCapture(event.pointerId);
});

shell.addEventListener('pointermove', (event) => {
  if (!state.dragging) return;
  const dy = event.clientY - state.startY;
  const pull = rubberBand(dy);
  const angle = -90 + (pull / MAX_PULL) * 260;
  state.spinAngle = angle;
  renderPull(pull, {
    spinning: false,
    angle,
    phase: pull >= THRESHOLD ? 'ARMED' : 'PULLING',
  });
});

function releaseDrag(event) {
  if (!state.dragging) return;
  state.dragging = false;
  if (shell.hasPointerCapture(event.pointerId)) {
    shell.releasePointerCapture(event.pointerId);
  }
  if (state.pull >= THRESHOLD) {
    triggerRefresh();
  } else {
    const proxy = { y: state.pull };
    settleTween = gsap.to(proxy, {
      y: 0,
      duration: 0.42,
      ease: 'power3.out',
      onUpdate: () => renderPull(proxy.y, { angle: state.spinAngle, phase: 'SPRINGING' }),
      onComplete: () => renderPull(0, { angle: -90, phase: 'IDLE' }),
    });
  }
}

shell.addEventListener('pointerup', releaseDrag);
shell.addEventListener('pointercancel', releaseDrag);

shell.addEventListener('pointerenter', () => {
  state.hovering = true;
  state.manual = false;
  state.hoverStart = performance.now();
});

shell.addEventListener('pointerleave', () => {
  state.hovering = false;
  if (!state.dragging && !state.manual) {
    const proxy = { y: state.pull };
    if (settleTween) settleTween.kill();
    settleTween = gsap.to(proxy, {
      y: 0,
      duration: 0.4,
      ease: 'power3.out',
      onUpdate: () => renderPull(proxy.y, { angle: -90, phase: 'IDLE' }),
    });
  }
});

const easeOutCubic = (t) => 1 - ((1 - t) ** 3);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

renderPull(0, { angle: -90, phase: 'IDLE' });

let lastFrame = performance.now();
function tick(now) {
  const dt = Math.min(0.08, (now - lastFrame) / 1000);
  lastFrame = now;

  if (state.refreshing && state.manual) {
    state.spinAngle = (state.spinAngle + dt * 420) % 360;
    renderPull(state.pull, { spinning: true, angle: state.spinAngle, phase: 'SYNCING' });
  } else if (state.hovering && !state.dragging && !state.manual) {
    const elapsed = Math.max(0, (now - state.hoverStart) / 1000);
    const closeS = 0.45;
    const pauseS = 0.45;
    const cycle = AMBIENT_PULL_S + AMBIENT_SPIN_S + closeS + pauseS;
    const t = elapsed % cycle;

    if (t < AMBIENT_PULL_S) {
      const u = easeOutCubic(t / AMBIENT_PULL_S);
      const pull = u * (THRESHOLD + 24);
      const angle = -90 + u * 235;
      firstCard.classList.remove('fresh');
      renderPull(pull, {
        spinning: false,
        angle,
        phase: pull >= THRESHOLD ? 'ARMED' : 'PULLING',
      });
    } else if (t < AMBIENT_PULL_S + AMBIENT_SPIN_S) {
      const local = t - AMBIENT_PULL_S;
      const settleU = Math.min(1, local / 0.22);
      const pull = THRESHOLD + 24 + (DETENT_Y - (THRESHOLD + 24)) * easeInOut(settleU);
      const angle = 145 + local * 460;
      syncedEl.textContent = 'Syncing 4 entries...';
      renderPull(pull, { spinning: true, angle, phase: 'SYNCING' });
    } else if (t < AMBIENT_PULL_S + AMBIENT_SPIN_S + closeS) {
      const u = easeInOut((t - AMBIENT_PULL_S - AMBIENT_SPIN_S) / closeS);
      firstCard.classList.add('fresh');
      firstTime.textContent = 'now';
      syncedEl.textContent = 'Updated just now';
      renderPull(DETENT_Y * (1 - u), { spinning: false, angle: -90, phase: 'SYNCED' });
    } else {
      renderPull(0, { spinning: false, angle: -90, phase: 'SYNCED' });
    }
  }

  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
