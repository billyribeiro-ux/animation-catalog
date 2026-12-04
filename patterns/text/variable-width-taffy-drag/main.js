/**
 * Taffy width drag. One state value p (0 = rest, 1 = fully stretched) drives everything: the
 * per-character width axis with a gradient that grows toward the handle, the per-character
 * tracking, the handle position and the tether. Dragging sets p from the pointer; release
 * tweens it back to 0 on an elastic ease whose undershoot briefly compresses the line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RANGE = 300; // px of drag that maps to full stretch
const ANCHOR_SHARE = 0.25; // share of the stretch at the anchored first character
const W_MIN = 75; // width axis at rest
const W_MAX = 125; // width axis at full stretch
const TRACK = 0.09; // em of added tracking per character at full stretch
const SNAP = 1.7; // seconds of the elastic snap back
const SNAP_EASE = 'elastic.out(1.12, 0.32)';
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const word = document.querySelector('[data-word]');
const handle = document.querySelector('[data-handle]');
const tether = document.querySelector('[data-tether]');
const wRead = document.querySelector('[data-w]');
const sRead = document.querySelector('[data-s]');
const stateRead = document.querySelector('[data-state]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const chars = [];
{
  const text = word.textContent;
  word.textContent = '';
  for (const ch of text) {
    const span = document.createElement('span');
    span.textContent = ch;
    word.appendChild(span);
    chars.push(span);
  }
}

const state = { p: 0 };
let restHandleX = 0;
let dragging = false;
let startX = 0;

function render() {
  const p = state.p;
  const stretch = Math.max(0, p);
  const n = chars.length;
  for (let i = 0; i < n; i++) {
    const g = ANCHOR_SHARE + (1 - ANCHOR_SHARE) * (i / (n - 1));
    const infl = stretch * g;
    const wdth = W_MIN + (W_MAX - W_MIN) * infl;
    chars[i].style.fontVariationSettings = `'wght' 640, 'wdth' ${wdth.toFixed(1)}`;
    chars[i].style.marginRight = `${(p * TRACK * g).toFixed(4)}em`;
  }
  const hx = restHandleX + p * RANGE;
  handle.style.transform = `translate(${(p * RANGE).toFixed(1)}px, -50%)`;
  const rect = word.getBoundingClientRect();
  const left = rect.right + 18;
  tether.style.left = `${left}px`;
  tether.style.width = `${Math.max(0, hx - 12 - left)}px`;
  wRead.textContent = String(Math.round(W_MIN + (W_MAX - W_MIN) * stretch));
  sRead.textContent = `${Math.round(stretch * 100)}%`;
}

function placeHandle() {
  state.p = 0;
  render();
  restHandleX = word.getBoundingClientRect().right + 64;
  handle.style.left = `${restHandleX}px`;
  render();
}

handle.addEventListener('pointerdown', (e) => {
  dragging = true;
  startX = e.clientX;
  gsap.killTweensOf(state);
  handle.setPointerCapture(e.pointerId);
  handle.classList.add('grabbing');
  stateRead.textContent = 'stretching';
});

handle.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  state.p = Math.max(-0.14, Math.min(1, (e.clientX - startX) / RANGE));
  render();
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  handle.classList.remove('grabbing');
  stateRead.textContent = 'snapping back';
  gsap.to(state, {
    p: 0,
    duration: reduced ? 0.15 : SNAP,
    ease: reduced ? 'power2.out' : SNAP_EASE,
    onUpdate: render,
    onComplete: () => {
      stateRead.textContent = 'relaxed';
    },
  });
};

handle.addEventListener('pointerup', release);
handle.addEventListener('pointercancel', release);

document.fonts.ready.then(placeHandle);
window.addEventListener('resize', placeHandle);
