/**
 * Floating label follower: hovering distinct colored zones smoothly morphs a pill-shaped
 * cursor badge in color, accent dot and contextual label while gliding toward the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_SPEED = 14; // exponential tracking rate (higher = tighter glide)
const MORPH_DURATION = 0.36; // seconds for pill colors and scale to morph between zones
const OFFSET_X = 0; // horizontal offset from the pointer center in px
const OFFSET_Y = -28; // vertical offset so the pill floats cleanly above the real cursor
const IDLE_ANCHOR = [0.84, 0.24]; // normalized resting position before pointer enters
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const zones = [...document.querySelectorAll('[data-zone]')];
const follower = document.querySelector('[data-follower]');
const labelEl = follower.querySelector('[data-label]');
const dotEl = follower.querySelector('[data-dot]');

const state = {
  x: window.innerWidth * IDLE_ANCHOR[0],
  y: window.innerHeight * IDLE_ANCHOR[1],
  tx: window.innerWidth * IDLE_ANCHOR[0],
  ty: window.innerHeight * IDLE_ANCHOR[1],
  activeZone: null,
};

gsap.set(follower, { xPercent: -50, yPercent: -50, x: state.x, y: state.y, scale: 0.94 });

function applyZone(zone) {
  if (zone === state.activeZone) return;
  if (state.activeZone) state.activeZone.classList.remove('is-active');
  state.activeZone = zone;

  const text = zone ? zone.dataset.label : 'Select Discipline';
  const bg = zone ? zone.dataset.bg : '#161513';
  const fg = zone ? zone.dataset.fg : '#f5f2eb';
  const dot = zone ? zone.dataset.dot : '#e3b969';

  if (zone) zone.classList.add('is-active');

  labelEl.textContent = text;
  gsap.to(follower, {
    backgroundColor: bg,
    color: fg,
    scale: zone ? 1.06 : 0.94,
    duration: MORPH_DURATION,
    ease: 'power3.out',
    overwrite: 'auto',
  });
  gsap.to(dotEl, {
    backgroundColor: dot,
    scale: zone ? 1.2 : 1,
    duration: MORPH_DURATION,
    ease: 'power3.out',
    overwrite: 'auto',
  });
}

function zoneAtPoint(clientX, clientY) {
  for (const zone of zones) {
    const rect = zone.getBoundingClientRect();
    if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
      return zone;
    }
  }
  return null;
}

stage.addEventListener('pointermove', (event) => {
  state.tx = event.clientX + OFFSET_X;
  state.ty = event.clientY + OFFSET_Y;
  applyZone(zoneAtPoint(event.clientX, event.clientY));
});

stage.addEventListener('pointerleave', () => {
  state.tx = window.innerWidth * IDLE_ANCHOR[0];
  state.ty = window.innerHeight * IDLE_ANCHOR[1];
  applyZone(null);
});

window.addEventListener('resize', () => {
  if (!state.activeZone) {
    state.tx = window.innerWidth * IDLE_ANCHOR[0];
    state.ty = window.innerHeight * IDLE_ANCHOR[1];
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-FOLLOW_SPEED * dt);
  state.x += (state.tx - state.x) * k;
  state.y += (state.ty - state.y) * k;
  gsap.set(follower, { x: state.x, y: state.y });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
