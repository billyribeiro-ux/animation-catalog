/**
 * Cursor drag state: hovering the horizontal gallery morphs the pointer follower into a
 * directional drag badge. Visitors can drag with momentum; while hovered without dragging,
 * the rail gently drifts so the draggable affordance is immediately visible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_LERP = 0.16; // cursor follower smoothing per frame
const BADGE_SIZE = 96; // diameter of the expanded drag cursor badge in px
const DRAG_FRICTION = 0.92; // momentum decay after releasing a drag
const HOVER_DRIFT_SPEED = 85; // px/s gentle drift while hovered without dragging
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const track = document.querySelector('[data-track]');
const cursor = document.querySelector('[data-cursor]');
const cursorInner = document.querySelector('[data-cursor-inner]');
const statusEl = document.querySelector('[data-status]');

const pointer = { x: window.innerWidth * 0.85, y: window.innerHeight * 0.14 };
const follower = { x: pointer.x, y: pointer.y };

let hovered = false;
let dragging = false;
let dragStartX = 0;
let trackStartX = 0;
let trackX = 0;
let velocity = 0;
let lastTime = performance.now();

gsap.set(cursor, { xPercent: -50, yPercent: -50, x: follower.x, y: follower.y });

function maxScroll() {
  return Math.max(0, track.scrollWidth - stage.clientWidth);
}

function setDragBadge(active, pressed = false) {
  const size = pressed ? BADGE_SIZE * 0.86 : active ? BADGE_SIZE : 12;
  gsap.to(cursor, {
    width: size,
    height: size,
    backgroundColor: pressed ? '#c4502b' : '#161513',
    duration: 0.35,
    ease: 'power3.out',
    overwrite: 'auto',
  });
  gsap.to(cursorInner, {
    opacity: active ? 1 : 0,
    scale: pressed ? 0.9 : 1,
    duration: 0.25,
    overwrite: 'auto',
  });
}

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  if (dragging) {
    const nextX = trackStartX + (event.clientX - dragStartX);
    velocity = nextX - trackX;
    trackX = gsap.utils.clamp(-maxScroll(), 0, nextX);
  }
});

stage.addEventListener('pointerenter', () => {
  hovered = true;
  statusEl.textContent = 'Active · Drag or hold';
  setDragBadge(true, false);
});

stage.addEventListener('pointerleave', () => {
  hovered = false;
  if (!dragging) {
    statusEl.textContent = 'Drag rail to pan';
    setDragBadge(false, false);
  }
});

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  dragStartX = event.clientX;
  trackStartX = trackX;
  velocity = 0;
  stage.classList.add('is-dragging');
  setDragBadge(true, true);
});

window.addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = false;
  stage.classList.remove('is-dragging');
  setDragBadge(hovered, false);
});

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  follower.x += (pointer.x - follower.x) * FOLLOW_LERP;
  follower.y += (pointer.y - follower.y) * FOLLOW_LERP;

  if (!dragging) {
    if (hovered) {
      const limit = maxScroll();
      trackX -= HOVER_DRIFT_SPEED * dt;
      if (trackX < -limit) trackX = 0;
    } else if (Math.abs(velocity) > 0.1) {
      trackX = gsap.utils.clamp(-maxScroll(), 0, trackX + velocity);
      velocity *= DRAG_FRICTION;
    }
  }

  const pulse = hovered && !dragging ? 1 + Math.sin(now * 0.005) * 0.04 : 1;
  gsap.set(cursor, { x: follower.x, y: follower.y, scale: pulse });
  gsap.set(track, { x: trackX });

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
