/**
 * Full-bleed vertical swipe reel — a shorts-feed slideshow.
 *
 * Swiping up drags the current photograph against edge resistance while the next one
 * peeks up from the bottom; the picture inside each slide counter-translates for depth.
 * Release snaps with a brief momentum overshoot, like the feed catching its breath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHOTOS = [
  { src: '/assets/abstract-04.jpg', tag: 'REEL · 01', title: 'Dust meridian' },
  { src: '/assets/abstract-05.jpg', tag: 'REEL · 02', title: 'Night circuit' },
  { src: '/assets/abstract-06.jpg', tag: 'REEL · 03', title: 'Soft machines' },
  { src: '/assets/abstract-08.jpg', tag: 'REEL · 04', title: 'Grain field' },
];
const PEEK = 130; // px of the next photograph visible at rest
const RANGE_SHARE = 0.5; // share of the viewport height the band can travel
const STIFFNESS = 0.55; // rubber-band constant; higher = looser
const ADVANCE_AT = 0.14; // fraction of a slot past which a release advances
const SNAP = 1.05; // seconds for the momentum snap
const OVERSHOOT = 1.5; // back.out strength: the brief overshoot past the slot
const PARALLAX = 60; // px of counter-translate inside each slide
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const holder = document.querySelector('[data-reel]');
const rail = document.querySelector('[data-rail]');
const counter = document.querySelector('[data-counter]');
const clamp01 = (v) => Math.min(1, Math.max(0, v));

const slides = PHOTOS.map((photo, i) => {
  const el = document.createElement('article');
  el.className = 'slide';
  el.innerHTML = `
    <img src="${photo.src}" alt="" draggable="false" />
    <div class="shade"></div>
    <div class="caption">
      <span class="tag">${photo.tag}</span>
      <h2>${photo.title}</h2>
    </div>`;
  holder.appendChild(el);
  return el;
});
const n = slides.length;

const dots = PHOTOS.map((_, i) => {
  const dot = document.createElement('span');
  dot.className = 'dot' + (i === 0 ? ' on' : '');
  rail.appendChild(dot);
  return dot;
});

// A float position in slot units; slide i sits at y(d) where d = i - position.
const state = { pos: 0 };
const slotY = (d, H) => d * H - PEEK * clamp01(d) + PEEK * clamp01(-d);

const rubber = (px) => {
  const D = stage.clientHeight * RANGE_SHARE;
  const a = Math.abs(px);
  return Math.sign(px) * D * (1 - 1 / ((a * STIFFNESS) / D + 1));
};

function render() {
  const H = stage.clientHeight;
  const current = gsap.utils.clamp(0, n - 1, Math.round(state.pos));
  slides.forEach((el, i) => {
    const d = i - state.pos;
    el.style.transform = `translate3d(0,${slotY(d, H).toFixed(2)}px,0)`;
    el.style.visibility = Math.abs(d) > 1.9 ? 'hidden' : 'visible';
    el.querySelector('img').style.transform = `translate3d(0,${gsap.utils.clamp(-80, 80, d * PARALLAX).toFixed(2)}px,0)`;
    el.querySelector('.caption').style.opacity = String(Math.max(0, 1 - Math.abs(d) * 1.5));
  });
  dots.forEach((dot, i) => dot.classList.toggle('on', i === current));
  counter.textContent = `${String(current + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
}

// --- Pointer handling --------------------------------------------------------------------------
let dragging = false;
let startY = 0;
let base = 0;

stage.addEventListener('pointerdown', (event) => {
  gsap.killTweensOf(state);
  dragging = true;
  startY = event.clientY;
  base = state.pos;
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('is-dragging');
});

stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const raw = -(event.clientY - startY); // positive when swiping up toward the next photo
  state.pos = base + rubber(raw) / stage.clientHeight;
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  stage.classList.remove('is-dragging');
  const delta = state.pos - base;
  const target = delta >= ADVANCE_AT ? base + 1 : delta <= -ADVANCE_AT ? base - 1 : base;
  // Momentum overshoot: the feed flies past the slot and settles back into register.
  gsap.to(state, {
    pos: gsap.utils.clamp(0, n - 1, target),
    duration: SNAP,
    ease: `back.out(${OVERSHOOT})`,
  });
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

window.addEventListener('resize', render);
render();

// The reel redraws every frame so drags, snaps and the overshoot all render live.
function frame() {
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
