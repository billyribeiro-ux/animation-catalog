/**
 * Peelable sticker. While a sticker is dragged, how far it has travelled from its press
 * point drives a peel value: the face tips back in 3D, its sheen slides, the shadow detaches
 * and grows, and horizontal flick speed leans it. On release the peel eases home while a
 * squash-and-stretch pop and an impact ripple sell the slap onto the page.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SIZE = 150; // sticker edge, px — keep in step with the CSS
const PEEL_DISTANCE = 260; // px of travel for a full peel
const MAX_LIFT = 42; // degrees the face tips back at full peel
const MAX_TILT = 14; // degrees of lean from a horizontal flick
const FOLLOW = 0.3; // how quickly the sticker chases the pointer
const SLAP = 0.55; // seconds for the squash-and-settle on drop
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const HALF = SIZE / 2;
const stickers = [];

document.querySelectorAll('[data-sticker]').forEach((el) => {
  const state = {
    el,
    face: el.querySelector('.face'),
    peel: el.querySelector('.peel'),
    sheen: el.querySelector('.sheen'),
    shadow: el.querySelector('.shadow'),
    ripple: el.querySelector('.ripple'),
    x: el.offsetLeft + HALF,
    y: el.offsetTop + HALF,
    tx: 0,
    ty: 0,
    lift: 0,
    tlift: 0,
    tilt: 0,
    vx: 0,
    lastX: 0,
    dragging: false,
    px: 0,
    py: 0,
    ox: 0,
    oy: 0,
  };
  state.tx = state.x;
  state.ty = state.y;
  stickers.push(state);

  el.addEventListener('pointerdown', (event) => {
    state.dragging = true;
    state.px = event.clientX;
    state.py = event.clientY;
    state.ox = state.tx;
    state.oy = state.ty;
    state.lastX = event.clientX;
    state.vx = 0;
    el.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  el.addEventListener('pointermove', (event) => {
    if (!state.dragging) return;
    state.tx = state.ox + (event.clientX - state.px);
    state.ty = state.oy + (event.clientY - state.py);
    const travel = Math.hypot(event.clientX - state.px, event.clientY - state.py);
    state.tlift = Math.min(1, travel / PEEL_DISTANCE);
    state.vx = state.vx * 0.7 + (event.clientX - state.lastX) * 0.3;
    state.lastX = event.clientX;
  });

  const release = () => {
    if (!state.dragging) return;
    state.dragging = false;
    state.tlift = 0;
    // The slap: a fast squash as the gloss lands, then the ripple it leaves behind.
    gsap.fromTo(
      state.peel,
      { scaleY: 0.82, scaleX: 1.1 },
      { scaleY: 1, scaleX: 1, duration: SLAP, ease: 'back.out(2.6)' }
    );
    gsap.fromTo(
      state.ripple,
      { scale: 0.35, opacity: 0.6 },
      { scale: 1.45, opacity: 0, duration: 0.55, ease: 'power2.out' }
    );
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
});

function frame() {
  for (const s of stickers) {
    s.x += (s.tx - s.x) * FOLLOW;
    s.y += (s.ty - s.y) * FOLLOW;
    s.lift += (s.tlift - s.lift) * 0.2;
    const lean = Math.max(-MAX_TILT, Math.min(MAX_TILT, -s.vx * 0.55));
    s.tilt += (lean - s.tilt) * 0.16;
    s.vx *= 0.9;

    s.el.style.left = `${(s.x - HALF).toFixed(1)}px`;
    s.el.style.top = `${(s.y - HALF).toFixed(1)}px`;
    s.face.style.transform = `rotateX(${(-s.lift * MAX_LIFT).toFixed(2)}deg) rotateZ(${s.tilt.toFixed(2)}deg) translateZ(${(s.lift * 30).toFixed(1)}px)`;
    s.shadow.style.opacity = (0.35 + s.lift * 0.5).toFixed(2);
    s.shadow.style.transform = `translate(${(s.lift * 14).toFixed(1)}px, ${(s.lift * 18).toFixed(1)}px) scale(${(1 - s.lift * 0.22).toFixed(3)})`;
    s.sheen.style.backgroundPosition = `${(50 + s.tilt * 4).toFixed(1)}% ${(30 + s.lift * 45).toFixed(1)}%`;
    s.el.style.zIndex = String(10 + Math.round(s.lift * 20));
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
