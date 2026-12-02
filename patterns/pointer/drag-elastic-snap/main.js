/**
 * Elastic snap-back on early drag release.
 *
 * Dragging the specimen card stretches a curved elastic tether against rubber-band resistance.
 * Releasing before the outer commit radius snaps the card back into its origin socket using a
 * resonant elastic ease. Hovering the stage previews a live pull-and-rebound oscillation so the
 * rubber tether and snap overshoot are visible on hover.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PULL = 320; // asymptotic rubber-band reach in px
const RESISTANCE = 0.78; // drag resistance curve before release
const SNAP_DURATION = 1.15; // seconds for elastic rebound back to origin
const SNAP_EASE = 'elastic.out(1.25, 0.32)'; // springy overshoot curve
const MAX_ROTATION = 14; // degrees of tilt under full lateral pull
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-elastic-stage]');
const card = document.querySelector('[data-elastic-card]');
const tetherPath = document.querySelector('[data-tether-path]');
const snapGuide = document.querySelector('[data-snap-guide]');
const anchorRing = document.querySelector('[data-anchor-ring]');
const anchorDot = document.querySelector('[data-anchor-dot]');
const cardDot = document.querySelector('[data-card-dot]');
const pill = document.querySelector('[data-pill]');
const readout = document.querySelector('[data-readout]');

const pos = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };
let centerX = 400;
let centerY = 260;
let dragging = false;
let hovered = false;
let startX = 0;
let startY = 0;
let snapTween = null;
let hoverPhase = 'idle';

function rubber(value) {
  return MAX_PULL * Math.tanh((value * RESISTANCE) / MAX_PULL);
}

function measure() {
  const rect = stage.getBoundingClientRect();
  centerX = rect.width * 0.5;
  centerY = rect.height * 0.5;
  anchorDot.setAttribute('cx', centerX.toFixed(1));
  anchorDot.setAttribute('cy', centerY.toFixed(1));
  anchorRing.setAttribute('cx', centerX.toFixed(1));
  anchorRing.setAttribute('cy', centerY.toFixed(1));
  render();
}

function render() {
  gsap.set(card, {
    x: pos.x,
    y: pos.y,
    rotation: pos.rot,
    scaleX: pos.sx,
    scaleY: pos.sy,
  });

  const endX = centerX + pos.x;
  const endY = centerY + pos.y;
  const dist = Math.hypot(pos.x, pos.y);
  const tension = Math.min(1, dist / (MAX_PULL * 0.9));

  // Bowed midpoint perpendicular to the pull vector emphasizes elastic tension.
  const midX = centerX + pos.x * 0.5 - pos.y * 0.16;
  const midY = centerY + pos.y * 0.5 + pos.x * 0.16;
  tetherPath.setAttribute(
    'd',
    `M ${centerX.toFixed(1)} ${centerY.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`
  );

  snapGuide.setAttribute('x1', centerX.toFixed(1));
  snapGuide.setAttribute('y1', centerY.toFixed(1));
  snapGuide.setAttribute('x2', endX.toFixed(1));
  snapGuide.setAttribute('y2', endY.toFixed(1));
  snapGuide.setAttribute('opacity', dist > 10 ? '1' : '0');

  const strokeWidth = Math.max(2.6, 5.4 - tension * 2.2);
  const color = tension > 0.42 ? '#d94c26' : '#0e9f6e';
  tetherPath.setAttribute('stroke', color);
  tetherPath.setAttribute('stroke-width', strokeWidth.toFixed(2));
  anchorDot.setAttribute('fill', color);
  anchorRing.setAttribute('stroke', color);
  anchorRing.setAttribute('r', (14 + tension * 12).toFixed(1));

  cardDot.setAttribute('cx', endX.toFixed(1));
  cardDot.setAttribute('cy', endY.toFixed(1));
  cardDot.setAttribute('fill', color);
  cardDot.setAttribute('opacity', dist > 6 ? '1' : '0');

  const pct = Math.round(tension * 100);
  pill.classList.toggle('is-taut', tension > 0.42);
  const status =
    dragging ? 'PULLING' : hoverPhase === 'rebound' ? 'SNAP BACK' : hoverPhase === 'pull' ? 'TENSION' : 'DOCKED';
  pill.textContent = `${status} · ${String(pct).padStart(2, '0')}%`;

  const sxSign = pos.x >= 0 ? '+' : '-';
  const sySign = pos.y >= 0 ? '+' : '-';
  readout.textContent =
    `${sxSign}${String(Math.abs(Math.round(pos.x))).padStart(3, '0')}, ` +
    `${sySign}${String(Math.abs(Math.round(pos.y))).padStart(3, '0')} PX · ${status}`;
}

function elasticSnapHome() {
  if (snapTween) snapTween.kill();
  hoverPhase = 'rebound';
  snapTween = gsap.to(pos, {
    x: 0,
    y: 0,
    rot: 0,
    sx: 1,
    sy: 1,
    duration: SNAP_DURATION,
    ease: SNAP_EASE,
    onUpdate: render,
    onComplete() {
      hoverPhase = 'idle';
      render();
    },
  });
}

function previewPullTo(targetX, targetY, mode) {
  if (snapTween) snapTween.kill();
  hoverPhase = mode;
  const dist = Math.hypot(targetX, targetY);
  const stretch = Math.min(0.08, (dist / MAX_PULL) * 0.08);
  snapTween = gsap.to(pos, {
    x: targetX,
    y: targetY,
    rot: Math.max(-MAX_ROTATION, Math.min(MAX_ROTATION, targetX * 0.06)),
    sx: 1 + stretch,
    sy: 1 - stretch * 0.65,
    duration: mode === 'rebound' ? 1.05 : 0.45,
    ease: mode === 'rebound' ? SNAP_EASE : 'power3.out',
    onUpdate: render,
  });
}

stage.addEventListener('pointerenter', (event) => {
  hovered = true;
  if (dragging) return;
  const rect = stage.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width * 0.5);
  const dy = event.clientY - (rect.top + rect.height * 0.5);
  // Pull far clear of the origin socket so the stretched elastic tether reads unmistakably.
  if (Math.hypot(dx, dy) < 90) {
    previewPullTo(265, -58, 'pull');
  } else {
    previewPullTo(265, -58, 'pull');
  }
});

stage.addEventListener('pointermove', (event) => {
  if (dragging) {
    const rawX = event.clientX - startX;
    const rawY = event.clientY - startY;
    pos.x = rubber(rawX);
    pos.y = rubber(rawY);
    pos.rot = Math.max(-MAX_ROTATION, Math.min(MAX_ROTATION, pos.x * 0.055));
    const stretch = Math.min(0.08, (Math.hypot(pos.x, pos.y) / MAX_PULL) * 0.08);
    pos.sx = 1 + stretch;
    pos.sy = 1 - stretch * 0.65;
    render();
    return;
  }
  if (!hovered) return;
  const rect = stage.getBoundingClientRect();
  const ny = (event.clientY - rect.top) / rect.height;
  const nx = (event.clientX - rect.left) / rect.width;
  // When pointer moves to the lower-left quadrant, swing elastically across center.
  if (nx < 0.42 && ny > 0.58) {
    previewPullTo(-265, 68, 'rebound');
  } else if (Math.hypot(nx - 0.5, ny - 0.5) < 0.14) {
    previewPullTo(265, -58, 'pull');
  }
});

stage.addEventListener('pointerleave', () => {
  if (dragging) return;
  hovered = false;
  elasticSnapHome();
});

card.addEventListener('pointerdown', (event) => {
  event.stopPropagation();
  if (snapTween) snapTween.kill();
  dragging = true;
  hoverPhase = 'pull';
  startX = event.clientX - pos.x;
  startY = event.clientY - pos.y;
  card.setPointerCapture(event.pointerId);
  card.classList.add('is-dragging');
});

function releaseDrag(event) {
  if (!dragging) return;
  dragging = false;
  card.classList.remove('is-dragging');
  if (event.pointerId !== undefined && card.hasPointerCapture(event.pointerId)) {
    card.releasePointerCapture(event.pointerId);
  }
  elasticSnapHome();
}

card.addEventListener('pointerup', releaseDrag);
card.addEventListener('pointercancel', releaseDrag);

new ResizeObserver(measure).observe(stage);
measure();
