/**
 * Spotlight twin circle merge: computes the exact merged contour of two expanding circular masks
 * anchored at the left and right thirds of the viewport, revealing the incoming view cleanly with
 * a single clip-path polygon and matching rim stroke.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.45; // seconds for the twin spotlights to expand, merge, and fill the frame
const EASE = 'power2.inOut'; // pacing curve of the expanding circular masks
const LEFT_X = 1 / 3; // horizontal center fraction for the left circular spotlight
const RIGHT_X = 2 / 3; // horizontal center fraction for the right circular spotlight
const CENTER_Y = 0.5; // vertical center fraction for both spotlights
const ARC_STEPS = 32; // polygon vertices per circular arc for smooth curves
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const spotSvg = document.querySelector('[data-spot-svg]');
const spotOutline = document.querySelector('[data-spot-outline]');
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function buildTwinCircleContour(radius, x1, x2, cy) {
  const halfDist = (x2 - x1) * 0.5;
  const pts = [];

  if (radius <= halfDist) {
    // Two disjoint circles linked by a zero-area bridge so one clip-path draws both cleanly.
    for (let i = 0; i <= ARC_STEPS; i++) {
      const a = (i / ARC_STEPS) * Math.PI * 2;
      pts.push([x1 + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
    }
    for (let i = 0; i <= ARC_STEPS; i++) {
      const a = Math.PI + (i / ARC_STEPS) * Math.PI * 2;
      pts.push([x2 + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
    }
    return { pts, merged: false };
  }

  // Overlapping circles: trace exact outer union contour (vesica/peanut merge).
  const alpha = Math.acos(Math.min(1, halfDist / radius));
  const leftStart = alpha;
  const leftEnd = Math.PI * 2 - alpha;
  for (let i = 0; i <= ARC_STEPS; i++) {
    const a = leftStart + (i / ARC_STEPS) * (leftEnd - leftStart);
    pts.push([x1 + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  const rightStart = Math.PI + alpha;
  const rightEnd = Math.PI * 3 - alpha;
  for (let i = 0; i <= ARC_STEPS; i++) {
    const a = rightStart + (i / ARC_STEPS) * (rightEnd - rightStart);
    pts.push([x2 + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return { pts, merged: true };
}

function updateSpots(incoming, progress) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  spotSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const x1 = width * LEFT_X;
  const x2 = width * RIGHT_X;
  const cy = height * CENTER_Y;
  const maxRadius = Math.hypot(width * Math.max(LEFT_X, 1 - RIGHT_X), height * Math.max(CENTER_Y, 1 - CENTER_Y)) + 16;
  const radius = Math.max(2, progress * maxRadius);

  const { pts, merged } = buildTwinCircleContour(radius, x1, x2, cy);
  incoming.style.clipPath = `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;

  if (merged) {
    const d = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ') + ' Z';
    spotOutline.setAttribute('d', d);
  } else {
    const half = ARC_STEPS + 1;
    const leftD =
      pts
        .slice(0, half)
        .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
        .join(' ') + ' Z';
    const rightD =
      pts
        .slice(half)
        .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
        .join(' ') + ' Z';
    spotOutline.setAttribute('d', `${leftD} ${rightD}`);
  }

  const alpha = progress < 0.72 ? Math.min(0.85, progress * 3) : Math.max(0, (1 - progress) / 0.28);
  spotOutline.style.opacity = alpha.toFixed(3);
}

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % views.length;
  const outgoing = views[currentIndex];
  const incoming = views[nextIndex];

  if (reduced) {
    outgoing.classList.remove('is-current');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-current');
    incoming.setAttribute('aria-hidden', 'false');
    currentIndex = nextIndex;
    trigger.textContent = currentIndex === 0 ? 'Cue Act II ◎' : 'Cue Act I ◎';
    return;
  }

  busy = true;
  incoming.classList.add('is-incoming');
  incoming.setAttribute('aria-hidden', 'false');
  spotSvg.style.visibility = 'visible';

  const state = { progress: 0 };
  updateSpots(incoming, 0);

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      updateSpots(incoming, state.progress);
    },
    onComplete() {
      outgoing.classList.remove('is-current');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.remove('is-incoming');
      incoming.classList.add('is-current');
      incoming.style.clipPath = '';
      spotSvg.style.visibility = 'hidden';
      currentIndex = nextIndex;
      trigger.textContent = currentIndex === 0 ? 'Cue Act II ◎' : 'Cue Act I ◎';
      busy = false;
    },
  });
}

trigger.addEventListener('click', swap);
