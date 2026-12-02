/**
 * Cursor crosshair: two full-viewport hairlines (one horizontal, one vertical) track the pointer
 * with a soft lerp, a bright tag marks the intersection, and a slow ambient survey sweep keeps
 * the instrument alive while hovered.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.22; // 0..1 lerp factor per 60fps frame toward the pointer
const AMB_RADIUS = 58; // ambient survey orbit radius in px
const AMB_SPEED = 2.1; // ambient orbit angular speed (rad/s)
const IDLE_POS = [0.76, 0.78]; // resting crosshair position before pointer enters
const TAG = ['ALIGN', 'PLATE 14', 'CAL OK', 'SURVEY', 'REG 0.05', 'LOCK']; // cycling status tags
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const crosshair = document.querySelector('[data-crosshair]');
const reticle = document.querySelector('[data-reticle]');
const xReadout = document.querySelector('[data-x]');
const yReadout = document.querySelector('[data-y]');

// Intersection tag that rides beside the reticle at the crossing point.
const tag = document.createElement('div');
tag.style.cssText = [
  'position:absolute',
  'left:16px',
  'top:-30px',
  'padding:5px 8px',
  'background:#12211a',
  'color:#ecf1ee',
  'font:500 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace',
  'letter-spacing:0.14em',
  'white-space:nowrap',
  'border-radius:2px',
].join(';');
tag.textContent = TAG[0];
crosshair.appendChild(tag);

const pointer = {
  x: window.innerWidth * IDLE_POS[0],
  y: window.innerHeight * IDLE_POS[1],
  cx: window.innerWidth * IDLE_POS[0],
  cy: window.innerHeight * IDLE_POS[1],
  active: false,
  hoverTime: 0,
};

sheet.addEventListener('pointerenter', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.hoverTime = 0;
});

sheet.addEventListener('pointermove', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

sheet.addEventListener('pointerleave', () => {
  pointer.active = false;
});

const pad3 = (value) => String(Math.max(0, Math.round(value))).padStart(4, '0');
let tagIndex = 0;
let tagTimer = 0;
let lastMs = performance.now();

function frame(nowMs) {
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  if (pointer.active) {
    pointer.hoverTime += dt;
    tagTimer += dt;
    if (tagTimer > 0.7) {
      tagTimer = 0;
      tagIndex = (tagIndex + 1) % TAG.length;
      tag.textContent = TAG[tagIndex];
    }
  }

  // Ambient survey sweep keeps the instrument visibly alive while hovered.
  const ambientX = Math.cos(pointer.hoverTime * AMB_SPEED) * AMB_RADIUS;
  const ambientY = Math.sin(pointer.hoverTime * AMB_SPEED * 0.85) * (AMB_RADIUS * 0.55);

  const targetX = pointer.active ? pointer.x + ambientX : pointer.x;
  const targetY = pointer.active ? pointer.y + ambientY : pointer.y;

  const follow = 1 - Math.pow(1 - FOLLOW, dt * 60);
  pointer.cx = (pointer.cx ?? targetX) + (targetX - (pointer.cx ?? targetX)) * follow;
  pointer.cy = (pointer.cy ?? targetY) + (targetY - (pointer.cy ?? targetY)) * follow;

  const scale = pointer.active ? 1 + Math.sin(pointer.hoverTime * 3.2) * 0.16 : 0.72;
  reticle.style.transform = `scale(${scale.toFixed(3)})`;
  crosshair.style.transform = `translate3d(${pointer.cx.toFixed(1)}px, ${pointer.cy.toFixed(1)}px, 0)`;

  xReadout.textContent = pad3(pointer.cx);
  yReadout.textContent = pad3(pointer.cy);

  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  if (!pointer.active) {
    pointer.x = window.innerWidth * IDLE_POS[0];
    pointer.y = window.innerHeight * IDLE_POS[1];
  }
});

requestAnimationFrame(frame);
