/**
 * Segmented control with a corner-shape morphing thumb.
 *
 * Dragging the vermilion thumb smoothly morphs its silhouette from square-toothed at the
 * two ends to a lush squircle across the middle, while each departed label's chip takes a
 * visible corner notch facing the thumb's travel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = ['Draft', 'Review', 'Stage', 'Live'];
const TOOTH_DEPTH = 14; // stepped corner tooth size at the ends (SVG units)
const SQUIRCLE_RADIUS = 38; // corner radius of the squircle at mid-travel
const SNAP_DURATION = 0.42; // seconds to settle when clicking or releasing
const NOTCH_SIZE = 9; // corner notch cut into departed label chips
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const thumb = document.querySelector('[data-thumb]');
const thumbPath = document.querySelector('[data-thumb-path]');
const segments = [...document.querySelectorAll('[data-seg]')];
const chipPaths = segments.map((seg) => seg.querySelector('[data-chip-path]'));
const readoutName = document.querySelector('[data-readout-name]');
const readoutShape = document.querySelector('[data-readout-shape]');
const travelEl = document.querySelector('[data-travel]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { progress: 0 }; // 0..1 across the 4 segments (0, 1/3, 2/3, 1)
const visited = new Set([0]);
let activeTween = null;

/**
 * Generates an SVG path morphing between a square-toothed rectangle (squircleMix = 0)
 * and a superellipse squircle (squircleMix = 1) inside a 210x126 viewBox.
 */
function buildThumbPath(squircleMix) {
  const w = 210;
  const h = 126;
  const m = Math.max(0, Math.min(1, squircleMix));
  const tooth = TOOTH_DEPTH * (1 - m);
  const rad = SQUIRCLE_RADIUS * m;
  const ctrl = rad * 0.88; // high control ratio gives a crisp superellipse squircle

  if (m < 0.04) {
    // Pure square-toothed corners (stepped mechanical notches at all 4 corners)
    const t = TOOTH_DEPTH;
    return [
      `M ${t},1`,
      `H ${w - t}`,
      `V ${t}`,
      `H ${w - 1}`,
      `V ${h - t}`,
      `H ${w - t}`,
      `V ${h - 1}`,
      `H ${t}`,
      `V ${h - t}`,
      `H 1`,
      `V ${t}`,
      `H ${t}`,
      'Z',
    ].join(' ');
  }

  // Smoothly blend the stepped tooth into the squircle curve at all 4 corners
  const c = rad + tooth;
  const inset = tooth;
  return [
    `M ${c},1`,
    `H ${w - c}`,
    `C ${w - c + ctrl},1 ${w - 1 - inset},${1 + inset} ${w - 1},${c}`,
    `V ${h - c}`,
    `C ${w - 1},${h - c + ctrl} ${w - 1 - inset},${h - 1 - inset} ${w - c},${h - 1}`,
    `H ${c}`,
    `C ${c - ctrl},${h - 1} ${1 + inset},${h - 1 - inset} 1,${h - c}`,
    `V ${c}`,
    `C 1,${c - ctrl} ${1 + inset},${1 + inset} ${c},1`,
    'Z',
  ].join(' ');
}

/**
 * Generates a label chip background path: clean rounded pill when untouched,
 * or taking a crisp angled corner notch when the thumb has left it.
 */
function buildChipPath(notchAmount, side) {
  const w = 132;
  const h = 58;
  const n = NOTCH_SIZE * 1.25 * Math.max(0, Math.min(1, notchAmount));
  const r = 10;

  if (n < 0.5) {
    return `M ${r},1 H ${w - r} Q ${w - 1},1 ${w - 1},${r} V ${h - r} Q ${w - 1},${h - 1} ${w - r},${h - 1} H ${r} Q 1,${h - 1} 1,${h - r} V ${r} Q 1,1 ${r},1 Z`;
  }

  // Cut a bold notch on the right edge (when thumb moved right) or left edge (when moved left)
  if (side === 'right') {
    return [
      `M ${r},1`,
      `H ${w - n - 2}`,
      `L ${w - 1},${n + 2}`,
      `V ${h - n - 2}`,
      `L ${w - n - 2},${h - 1}`,
      `H ${r}`,
      `Q 1,${h - 1} 1,${h - r}`,
      `V ${r}`,
      `Q 1,1 ${r},1`,
      'Z',
    ].join(' ');
  }

  return [
    `M ${n + 2},1`,
    `H ${w - r}`,
    `Q ${w - 1},1 ${w - 1},${r}`,
    `V ${h - r}`,
    `Q ${w - 1},${h - 1} ${w - r},${h - 1}`,
    `H ${n + 2}`,
    `L 1,${h - n - 2}`,
    `V ${n + 2}`,
    'Z',
  ].join(' ');
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const trackWidth = track.clientWidth;
  const maxTravel = trackWidth * 0.75;
  const x = p * maxTravel;

  thumb.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;

  // Squircle mix: 0 at both ends (p=0, p=1), peaking at 1 in the middle (p=0.5)
  const squircleMix = Math.sin(p * Math.PI);
  thumbPath.setAttribute('d', buildThumbPath(squircleMix));

  const floatIndex = p * (SEGMENTS.length - 1);
  const nearest = Math.round(floatIndex);

  // Mark segments passed over so their chips keep a crisp departed notch
  const passedMax = Math.floor(floatIndex + 0.15);
  for (let i = 0; i <= passedMax; i++) visited.add(i);

  segments.forEach((seg, index) => {
    const dist = Math.abs(floatIndex - index);
    const covered = dist < 0.44;
    seg.classList.toggle('is-covered', covered);
    seg.setAttribute('aria-checked', String(index === nearest));

    const chipPath = chipPaths[index];
    const departed = !covered && (visited.has(index) || index < floatIndex);
    const notchStrength = departed ? Math.min(1, Math.max(0, (dist - 0.35) / 0.45)) : 0;
    const notchSide = floatIndex >= index ? 'right' : 'left';

    chipPath.setAttribute('d', buildChipPath(notchStrength, notchSide));
    if (covered) {
      chipPath.setAttribute('fill', 'rgba(255, 250, 243, 0.14)');
      chipPath.setAttribute('stroke', 'rgba(255, 250, 243, 0.28)');
      chipPath.setAttribute('stroke-width', '1');
    } else if (notchStrength > 0.08) {
      chipPath.setAttribute('fill', '#e9dfc9');
      chipPath.setAttribute('stroke', 'rgba(23, 21, 18, 0.28)');
      chipPath.setAttribute('stroke-width', '1.3');
    } else {
      chipPath.setAttribute('fill', '#f4eee0');
      chipPath.setAttribute('stroke', 'rgba(23, 21, 18, 0.16)');
      chipPath.setAttribute('stroke-width', '1.1');
    }
  });

  // Update readout naming the segment (or bridge between two segments mid-drag)
  const frac = floatIndex - Math.floor(floatIndex);
  if (frac > 0.22 && frac < 0.78) {
    const leftName = SEGMENTS[Math.floor(floatIndex)];
    const rightName = SEGMENTS[Math.ceil(floatIndex)];
    readoutName.textContent = `${leftName} → ${rightName}`;
  } else {
    readoutName.textContent = SEGMENTS[nearest];
  }

  readoutShape.textContent =
    squircleMix > 0.72 ? 'squircle' : squircleMix > 0.22 ? 'morphing' : 'toothed';
  travelEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
}

// Drag interaction on the thumb (and click-to-jump anywhere on the track)
let dragging = false;
let dragSource = null;
let pointerId = null;
let dragStartX = 0;
let startProgress = 0;
let movedEnough = false;

function startDrag(event, source) {
  if (event.button !== 0) return;
  if (activeTween) activeTween.kill();
  dragging = true;
  dragSource = source;
  pointerId = event.pointerId;
  dragStartX = event.clientX;
  startProgress = state.progress;
  movedEnough = false;
  thumb.classList.add('is-dragging');
  try {
    source.setPointerCapture(pointerId);
  } catch {
    // synthetic mouse events in headless browsers may not support pointer capture
  }
}

function onPointerMove(event) {
  if (!dragging) return;
  const dx = event.clientX - dragStartX;
  if (Math.abs(dx) > 4) movedEnough = true;
  const maxTravel = Math.max(1, track.clientWidth * 0.75);
  state.progress = Math.max(0, Math.min(1, startProgress + dx / maxTravel));
  render(state.progress);
}

function onPointerUp(event) {
  if (!dragging) return;
  dragging = false;
  thumb.classList.remove('is-dragging');
  if (dragSource && pointerId != null) {
    try {
      if (dragSource.hasPointerCapture(pointerId)) {
        dragSource.releasePointerCapture(pointerId);
      }
    } catch {
      // ignore if capture was not active
    }
  }
  dragSource = null;

  let targetIndex;
  if (!movedEnough) {
    const rect = track.getBoundingClientRect();
    const rel = Math.max(0, Math.min(0.9999, (event.clientX - rect.left) / Math.max(1, rect.width)));
    targetIndex = Math.floor(rel * SEGMENTS.length);
  } else {
    targetIndex = Math.round(state.progress * (SEGMENTS.length - 1));
  }

  const targetProgress = targetIndex / (SEGMENTS.length - 1);
  if (reduced) {
    state.progress = targetProgress;
    render(state.progress);
  } else {
    activeTween = gsap.to(state, {
      progress: targetProgress,
      duration: SNAP_DURATION,
      ease: 'power3.out',
      onUpdate: () => render(state.progress),
    });
  }
}

thumb.addEventListener('pointerdown', (event) => {
  event.stopPropagation();
  startDrag(event, thumb);
});
track.addEventListener('pointerdown', (event) => startDrag(event, track));
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
window.addEventListener('pointercancel', onPointerUp);

window.addEventListener('resize', () => render(state.progress));
render(0);
