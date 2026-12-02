/**
 * Cursor morph arrow: a neutral ring-and-dot cursor follows the pointer with smooth inertia and
 * morphs into a directional filled arrow badge whenever it enters a link, rotating to match the
 * link's destination semantics.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_LERP = 0.22; // smoothing factor per 60fps frame for cursor position
const REST_SIZE = 28; // diameter in px of the default ring cursor
const MORPH_SIZE = 82; // diameter in px once morphed into an arrow badge
const MORPH_DURATION = 0.36; // seconds for the ring-to-arrow morph transition
const MORPH_EASE = 'power3.out'; // easing curve for the shape morph
// ---------------------------------------------------------------------------------------------

const cursor = document.querySelector('[data-cursor]');
const shell = document.querySelector('[data-shell]');
const dot = document.querySelector('[data-dot]');
const arrow = document.querySelector('[data-arrow]');
const labelEl = document.querySelector('[data-label]');
const links = [...document.querySelectorAll('.work-link')];

const state = {
  targetX: window.innerWidth * 0.86,
  targetY: window.innerHeight * 0.16,
  x: window.innerWidth * 0.86,
  y: window.innerHeight * 0.16,
  activeLink: null,
};

gsap.set(cursor, { x: state.x, y: state.y });

function morphToLink(link) {
  if (state.activeLink === link) return;
  if (state.activeLink) state.activeLink.classList.remove('is-active');
  state.activeLink = link;
  link.classList.add('is-active');

  const angle = Number(link.dataset.angle || -45);
  const accent = link.dataset.accent || '#d9481f';
  labelEl.textContent = link.dataset.label || 'Open';

  gsap.to(shell, {
    width: MORPH_SIZE,
    height: MORPH_SIZE,
    backgroundColor: accent,
    borderColor: accent,
    duration: MORPH_DURATION,
    ease: MORPH_EASE,
    overwrite: 'auto',
  });
  gsap.to(dot, {
    scale: 0,
    opacity: 0,
    duration: MORPH_DURATION * 0.55,
    ease: 'power2.in',
    overwrite: 'auto',
  });
  gsap.to(arrow, {
    opacity: 1,
    scale: 1,
    rotation: angle,
    duration: MORPH_DURATION * 1.05,
    ease: 'back.out(1.6)',
    overwrite: 'auto',
  });
  gsap.to(labelEl, {
    opacity: 1,
    y: 0,
    duration: MORPH_DURATION * 0.8,
    ease: MORPH_EASE,
    overwrite: 'auto',
  });
}

function morphToRest() {
  if (!state.activeLink) return;
  state.activeLink.classList.remove('is-active');
  state.activeLink = null;

  gsap.to(shell, {
    width: REST_SIZE,
    height: REST_SIZE,
    backgroundColor: 'rgba(244, 241, 234, 0.25)',
    borderColor: 'rgba(20, 19, 17, 0.55)',
    duration: MORPH_DURATION,
    ease: MORPH_EASE,
    overwrite: 'auto',
  });
  gsap.to(dot, {
    scale: 1,
    opacity: 1,
    duration: MORPH_DURATION * 0.7,
    ease: MORPH_EASE,
    overwrite: 'auto',
  });
  gsap.to(arrow, {
    opacity: 0,
    scale: 0.35,
    duration: MORPH_DURATION * 0.65,
    ease: 'power2.in',
    overwrite: 'auto',
  });
  gsap.to(labelEl, {
    opacity: 0,
    y: -4,
    duration: MORPH_DURATION * 0.5,
    ease: 'power2.in',
    overwrite: 'auto',
  });
}

function hitTestLink(x, y) {
  const hit = document.elementFromPoint(x, y);
  return hit ? hit.closest('.work-link') : null;
}

window.addEventListener('pointermove', (event) => {
  state.targetX = event.clientX;
  state.targetY = event.clientY;
  const link = hitTestLink(event.clientX, event.clientY);
  if (link) morphToLink(link);
  else morphToRest();
});

links.forEach((link) => {
  link.addEventListener('click', (event) => event.preventDefault());
  link.addEventListener('pointerenter', () => morphToLink(link));
  link.addEventListener('pointerleave', () => {
    const next = hitTestLink(state.targetX, state.targetY);
    if (next) morphToLink(next);
    else morphToRest();
  });
});

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.08, (now - lastTime) / 1000);
  lastTime = now;
  const factor = 1 - Math.pow(1 - FOLLOW_LERP, dt * 60);
  state.x += (state.targetX - state.x) * factor;
  state.y += (state.targetY - state.y) * factor;
  gsap.set(cursor, { x: state.x, y: state.y });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
