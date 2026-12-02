/**
 * Draggable slider handle with inertia snapping.
 * Users can grab and flick the handle with GSAP Draggable + InertiaPlugin; hovering the
 * instrument triggers a smooth ambient detent drift so non-drag previews show the snapping motion.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const STOPS = [-3.0, -2.0, -1.0, 0.0, 1.0, 2.0, 3.0]; // calibrated detent values (EV)
const INITIAL_STOP = 1; // starting detent index (-2.0 EV)
const THROW_RESISTANCE = 1800; // inertia deceleration on flick release
const SNAP_DURATION = 0.45; // seconds for magnetic detent settle
const DRIFT_STEP_SEC = 0.72; // seconds between ambient detent glides while hovered
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-slider-stage]');
const track = document.querySelector('[data-track]');
const fill = document.querySelector('[data-fill]');
const handle = document.querySelector('[data-handle]');
const evReadout = document.querySelector('[data-ev]');
const plate = document.querySelector('[data-plate]');
const plateCaption = document.querySelector('[data-plate-caption]');
const ticksEl = document.querySelector('[data-ticks]');

const tickEls = STOPS.map((val) => {
  const el = document.createElement('span');
  el.className = 'tick';
  el.textContent = val > 0 ? `+${val.toFixed(0)}` : val.toFixed(0);
  ticksEl.appendChild(el);
  return el;
});

let trackWidth = 1;
let snapPoints = [];
let currentStop = INITIAL_STOP;
let isDragging = false;
let isHovered = false;
let driftTimer = null;
let driftDir = 1;

function applyPosition(x) {
  const progress = Math.max(0, Math.min(1, x / Math.max(1, trackWidth)));
  const minVal = STOPS[0];
  const maxVal = STOPS[STOPS.length - 1];
  const ev = minVal + (maxVal - minVal) * progress;
  const nearest = Math.round(progress * (STOPS.length - 1));
  currentStop = nearest;

  const formatted = `${ev >= 0 ? '+' : ''}${ev.toFixed(1)}`;
  evReadout.textContent = formatted;
  fill.style.transform = `scaleX(${progress.toFixed(4)})`;

  const brightness = (0.72 + progress * 0.62).toFixed(3);
  const contrast = (0.94 + progress * 0.24).toFixed(3);
  const saturate = (0.85 + progress * 0.4).toFixed(3);
  const scale = (1.02 + progress * 0.08).toFixed(3);
  plate.style.filter = `brightness(${brightness}) contrast(${contrast}) saturate(${saturate})`;
  plate.style.transform = `scale(${scale})`;
  plateCaption.textContent = `DETENT ${nearest + 1} / ${STOPS.length} · EXPOSURE ${formatted} EV`;

  tickEls.forEach((el, idx) => el.classList.toggle('is-active', idx === nearest));
}

function computeTrack() {
  trackWidth = Math.max(1, track.clientWidth);
  snapPoints = STOPS.map((_, idx) => (idx / (STOPS.length - 1)) * trackWidth);
}

computeTrack();
const initialX = snapPoints[INITIAL_STOP];
gsap.set(handle, { x: initialX });
applyPosition(initialX);

const [draggable] = Draggable.create(handle, {
  type: 'x',
  bounds: { minX: 0, maxX: trackWidth },
  inertia: true,
  throwResistance: THROW_RESISTANCE,
  snap: {
    x(endValue) {
      let best = snapPoints[0];
      let bestDist = Infinity;
      for (const pt of snapPoints) {
        const d = Math.abs(pt - endValue);
        if (d < bestDist) {
          bestDist = d;
          best = pt;
        }
      }
      return best;
    },
  },
  onPress() {
    isDragging = true;
    stopAmbientDrift();
    gsap.killTweensOf(handle);
  },
  onDrag() {
    applyPosition(this.x);
  },
  onThrowUpdate() {
    applyPosition(this.x);
  },
  onRelease() {
    isDragging = false;
  },
});

function glideToStop(index) {
  const clamped = Math.max(0, Math.min(STOPS.length - 1, index));
  const targetX = snapPoints[clamped];
  gsap.to(handle, {
    x: targetX,
    duration: SNAP_DURATION,
    ease: 'back.out(1.6)',
    overwrite: true,
    onUpdate() {
      applyPosition(Number(gsap.getProperty(handle, 'x')));
    },
  });
}

function stepAmbientDrift() {
  if (!isHovered || isDragging) return;
  let next = currentStop + driftDir * 2;
  if (next >= STOPS.length) {
    driftDir = -1;
    next = STOPS.length - 2;
  } else if (next < 0) {
    driftDir = 1;
    next = 1;
  }
  glideToStop(next);
}

function startAmbientDrift() {
  if (driftTimer) return;
  stepAmbientDrift();
  driftTimer = window.setInterval(stepAmbientDrift, DRIFT_STEP_SEC * 1000);
}

function stopAmbientDrift() {
  if (driftTimer) {
    window.clearInterval(driftTimer);
    driftTimer = null;
  }
}

stage.addEventListener('pointerenter', () => {
  isHovered = true;
  if (!isDragging) startAmbientDrift();
});

stage.addEventListener('pointerleave', () => {
  isHovered = false;
  stopAmbientDrift();
});

new ResizeObserver(() => {
  computeTrack();
  draggable.applyBounds({ minX: 0, maxX: trackWidth });
  const x = snapPoints[currentStop];
  gsap.set(handle, { x });
  applyPosition(x);
}).observe(track);
