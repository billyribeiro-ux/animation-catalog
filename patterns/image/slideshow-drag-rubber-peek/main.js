/**
 * Rubber-band drag slideshow.
 *
 * Pressing and pulling moves the current photo against a resistance that stiffens the
 * further you draw it (an iOS-style rubber band), while the next photo sits peeking at
 * the right edge and slides in faster than the finger. A velocity skew leans the
 * pictures into the pull; release snaps to the nearest slot.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHOTOS = [
  { src: '/assets/abstract-02.jpg', kicker: 'Story 01', title: 'Silk arc', copy: 'A ribbon of gradient folded until it hums.' },
  { src: '/assets/abstract-03.jpg', kicker: 'Story 02', title: 'Field notes', copy: 'Stripes that behave like weather fronting in from the coast.' },
  { src: '/assets/abstract-08.jpg', kicker: 'Story 03', title: 'Mosaic tide', copy: 'A shoreline rebuilt from small squares, one tide at a time.' },
];
const PEEK = 104; // px of the next story visible at rest
const RANGE_SHARE = 0.55; // share of the viewport the rubber band can travel
const STIFFNESS = 0.55; // rubber-band constant; higher = looser
const ADVANCE_AT = 0.16; // fraction of a slot past which a release advances
const SNAP = 0.85; // seconds for the release snap
const SKEW_GAIN = 0.011; // px/s of slide velocity to one degree of skew
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const holder = document.querySelector('[data-slides]');
const fill = document.querySelector('[data-fill]');
const clamp01 = (v) => Math.min(1, Math.max(0, v));

const slides = PHOTOS.map((photo, i) => {
  const el = document.createElement('article');
  el.className = 'slide';
  el.innerHTML = `
    <img src="${photo.src}" alt="" draggable="false" />
    <div class="shade"></div>
    <div class="meta">
      <p class="kicker">${photo.kicker}</p>
      <h2>${photo.title}</h2>
      <p class="copy">${photo.copy}</p>
    </div>
    <span class="numeral">${String(i + 1).padStart(2, '0')}</span>`;
  holder.appendChild(el);
  return el;
});
const n = slides.length;

// A float "position" in slot units; slide i belongs at x(d) where d = i - position.
const state = { pos: 0 };
const slotX = (d, W) => d * W - PEEK * clamp01(d) + PEEK * clamp01(-d);

// Rubber band: free at first, stiffening toward a hard travel limit.
const rubber = (px) => {
  const D = stage.clientWidth * RANGE_SHARE;
  const a = Math.abs(px);
  return Math.sign(px) * D * (1 - 1 / ((a * STIFFNESS) / D + 1));
};

let skew = 0;
function render() {
  const W = stage.clientWidth;
  slides.forEach((el, i) => {
    const d = i - state.pos;
    const x = slotX(d, W);
    el.style.transform = `translate3d(${x.toFixed(2)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
    el.style.visibility = Math.abs(d) > 1.9 ? 'hidden' : 'visible';
    el.querySelector('.meta').style.opacity = String(Math.max(0, 1 - Math.abs(d) * 1.4));
  });
  fill.style.transform = `scaleX(${(clamp01(state.pos / (n - 1)) * 0.96 + 0.04).toFixed(3)})`;
}

// --- Pointer handling --------------------------------------------------------------------------
let dragging = false;
let startX = 0;
let base = 0;
let lastX = 0;
let lastT = 0;
let vel = 0; // px/s
let snapTween = null;

stage.addEventListener('pointerdown', (event) => {
  if (snapTween) { snapTween.kill(); snapTween = null; }
  dragging = true;
  startX = lastX = event.clientX;
  base = state.pos;
  lastT = performance.now();
  vel = 0;
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('is-dragging');
});

stage.addEventListener('pointermove', (event) => {
  const now = performance.now();
  if (dragging) {
    const raw = -(event.clientX - startX); // positive when pulling toward the next story
    state.pos = base + rubber(raw) / stage.clientWidth;
  }
  const dt = Math.max(8, now - lastT);
  vel = vel * 0.6 + ((event.clientX - lastX) / dt) * 400;
  lastX = event.clientX;
  lastT = now;
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  stage.classList.remove('is-dragging');
  const delta = state.pos - base;
  const target = delta <= -ADVANCE_AT ? base + 1 : delta >= ADVANCE_AT ? base - 1 : base;
  snapTween = gsap.to(state, {
    pos: gsap.utils.clamp(0, n - 1, target),
    duration: SNAP,
    ease: 'power3.out',
    onComplete() { snapTween = null; },
  });
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

function frame() {
  const targetSkew = dragging ? gsap.utils.clamp(-6, 6, vel * SKEW_GAIN) : 0;
  skew += (targetSkew - skew) * 0.14;
  if (!dragging) vel *= 0.9;
  render();
  requestAnimationFrame(frame);
}
window.addEventListener('resize', render);
render();
requestAnimationFrame(frame);
