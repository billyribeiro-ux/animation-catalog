/**
 * Drag ghost trail.
 *
 * Dragging the lead media card pulls a chain of translucent ghost copies along its trajectory.
 * Each ghost interpolates toward the node ahead of it with staggered damping, fanned scale and
 * velocity-based tilt. Hovering the stage drives an ambient pointer-following sweep so the trail
 * unfolds cleanly on hover as well as during a real drag.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GHOST_COUNT = 6; // number of trailing ghost copies
const LEAD_LERP = 0.16; // how smoothly the card follows the pointer on hover sweep
const TRAIL_LERP = 0.085; // chaining speed between successive ghosts (lower = wider ribbon)
const MAX_ROTATION = 14; // max velocity-induced banking angle in degrees
const SCALE_DECAY = 0.04; // scale reduction per ghost step
const SWEEP_RADIUS_X = 110; // ambient hover sweep X amplitude so ghosts fan out visibly
const SWEEP_RADIUS_Y = 74; // ambient hover sweep Y amplitude
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-drag-stage]');
const lead = document.querySelector('[data-drag-item]');
const ghostLayer = document.querySelector('[data-ghost-layer]');
const trailLine = document.querySelector('[data-trail-line]');
const posReadout = document.querySelector('[data-pos]');
const spreadReadout = document.querySelector('[data-spread]');
const modeReadout = document.querySelector('[data-mode]');

const ghosts = [];
for (let i = 0; i < GHOST_COUNT; i++) {
  const clone = lead.cloneNode(true);
  clone.classList.remove('lead');
  clone.classList.add('ghost');
  clone.removeAttribute('data-drag-item');
  const ratio = i / GHOST_COUNT;
  clone.style.opacity = String((0.78 * (1 - ratio * 0.72)).toFixed(3));
  clone.style.zIndex = String(GHOST_COUNT - i);
  ghostLayer.appendChild(clone);
  ghosts.push({
    el: clone,
    x: 0,
    y: 0,
    rot: 0,
    scale: 1 - (i + 1) * SCALE_DECAY,
  });
}

let stageW = 900;
let stageH = 720;
let cardW = 268;
let cardH = 224;

const state = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  rot: 0,
  targetX: 0,
  targetY: 0,
  hovered: false,
  dragging: false,
  dragOffsetX: 0,
  dragOffsetY: 0,
  initialized: false,
};

function clampPos(x, y) {
  const pad = 28;
  return {
    x: Math.max(pad, Math.min(stageW - cardW - pad, x)),
    y: Math.max(pad + 28, Math.min(stageH - cardH - pad, y)),
  };
}

function measure() {
  const rect = stage.getBoundingClientRect();
  stageW = Math.max(320, rect.width);
  stageH = Math.max(320, rect.height);
  cardW = lead.offsetWidth || 268;
  cardH = lead.offsetHeight || 224;

  if (!state.initialized) {
    // Start resting cleanly at upper-right so a hover to center immediately carves a visible arc.
    const rest = clampPos(stageW * 0.76 - cardW * 0.5, stageH * 0.24 - cardH * 0.5);
    state.x = state.targetX = rest.x;
    state.y = state.targetY = rest.y;
    for (let i = 0; i < ghosts.length; i++) {
      ghosts[i].x = rest.x;
      ghosts[i].y = rest.y;
    }
    state.initialized = true;
    applyPositions();
  }
}

function applyPositions() {
  gsap.set(lead, { x: state.x, y: state.y, rotation: state.rot });
  const points = [`${(state.x + cardW * 0.5).toFixed(1)},${(state.y + cardH * 0.5).toFixed(1)}`];

  for (let i = 0; i < ghosts.length; i++) {
    const g = ghosts[i];
    gsap.set(g.el, { x: g.x, y: g.y, rotation: g.rot, scale: g.scale });
    points.push(`${(g.x + cardW * 0.5).toFixed(1)},${(g.y + cardH * 0.5).toFixed(1)}`);
  }

  trailLine.setAttribute('points', points.join(' '));
}

function setHoverTarget(event) {
  const rect = stage.getBoundingClientRect();
  const clamped = clampPos(event.clientX - rect.left - cardW * 0.5, event.clientY - rect.top - cardH * 0.5);
  state.targetX = clamped.x;
  state.targetY = clamped.y;
}

stage.addEventListener('pointerenter', (event) => {
  state.hovered = true;
  if (!state.dragging) {
    setHoverTarget(event);
    modeReadout.textContent = 'HOVER SWEEP';
  }
});

stage.addEventListener('pointermove', (event) => {
  if (state.dragging) {
    const rect = stage.getBoundingClientRect();
    const clamped = clampPos(
      event.clientX - rect.left - state.dragOffsetX,
      event.clientY - rect.top - state.dragOffsetY
    );
    state.targetX = clamped.x;
    state.targetY = clamped.y;
    return;
  }
  if (state.hovered) {
    setHoverTarget(event);
  }
});

stage.addEventListener('pointerleave', () => {
  if (state.dragging) return;
  state.hovered = false;
  const rest = clampPos(stageW * 0.76 - cardW * 0.5, stageH * 0.24 - cardH * 0.5);
  state.targetX = rest.x;
  state.targetY = rest.y;
  modeReadout.textContent = 'STANDBY';
});

lead.addEventListener('pointerdown', (event) => {
  const rect = stage.getBoundingClientRect();
  state.dragging = true;
  state.dragOffsetX = event.clientX - rect.left - state.x;
  state.dragOffsetY = event.clientY - rect.top - state.y;
  lead.setPointerCapture(event.pointerId);
  lead.classList.add('is-dragging');
  modeReadout.textContent = 'DRAGGING';
});

function stopDrag(event) {
  if (!state.dragging) return;
  state.dragging = false;
  lead.classList.remove('is-dragging');
  if (event.pointerId !== undefined && lead.hasPointerCapture(event.pointerId)) {
    lead.releasePointerCapture(event.pointerId);
  }
  modeReadout.textContent = state.hovered ? 'HOVER SWEEP' : 'STANDBY';
}

lead.addEventListener('pointerup', stopDrag);
lead.addEventListener('pointercancel', stopDrag);

new ResizeObserver(measure).observe(stage);
measure();

gsap.ticker.add((time) => {
  let tx = state.targetX;
  let ty = state.targetY;
  if (state.hovered && !state.dragging) {
    // Wide figure-8 sweep around the pointer keeps the ghost ribbon visibly fanned out.
    const orbit = clampPos(
      state.targetX + Math.cos(time * 2.5) * SWEEP_RADIUS_X,
      state.targetY + Math.sin(time * 3.4) * SWEEP_RADIUS_Y
    );
    tx = orbit.x;
    ty = orbit.y;
  }

  const follow = state.dragging ? 0.36 : LEAD_LERP;
  const nextX = state.x + (tx - state.x) * follow;
  const nextY = state.y + (ty - state.y) * follow;
  state.vx = nextX - state.x;
  state.vy = nextY - state.y;
  state.x = nextX;
  state.y = nextY;

  const targetRot = Math.max(-MAX_ROTATION, Math.min(MAX_ROTATION, state.vx * 0.85));
  state.rot += (targetRot - state.rot) * 0.2;

  let prevX = state.x;
  let prevY = state.y;
  let prevRot = state.rot;
  for (let i = 0; i < ghosts.length; i++) {
    const g = ghosts[i];
    const k = state.dragging ? 0.16 * (1 - i * 0.04) : TRAIL_LERP * (1 - i * 0.04);
    g.x += (prevX - g.x) * k;
    g.y += (prevY - g.y) * k;
    g.rot += (prevRot - g.rot) * k;
    prevX = g.x;
    prevY = g.y;
    prevRot = g.rot;
  }

  applyPositions();

  const tail = ghosts[ghosts.length - 1];
  const spread = Math.round(Math.hypot(state.x - tail.x, state.y - tail.y));
  posReadout.textContent = `X ${String(Math.round(state.x)).padStart(3, '0')} · Y ${String(Math.round(state.y)).padStart(3, '0')}`;
  spreadReadout.textContent = `${String(spread).padStart(3, '0')} PX`;
});
