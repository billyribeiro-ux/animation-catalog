/**
 * Rotary knob with detents. Dragging rotates the knob through four click-stops; a needle
 * gauge mirrors the throw and the patch card swaps content each time the nearest detent
 * changes. On release the knob snaps to the closest stop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DETENTS = [-90, -30, 30, 90]; // degrees, one per patch
const SENS = 1.0; // degrees of rotation per px of horizontal drag
const VERT_GAIN = 0.55; // degrees per px of vertical drag (for real hands)
const CLAMP = 98; // hard rotation limit
const START_INDEX = 2; // detent the knob rests on when the page opens
// ---------------------------------------------------------------------------------------------

const IMG = ['/assets/abstract-02.jpg', '/assets/abstract-07.jpg', '/assets/abstract-05.jpg', '/assets/abstract-03.jpg'];
const ROMAN = ['I', 'II', 'III', 'IV'];
const PRESETS = [
  {
    name: 'Velvet Room',
    desc: 'A short, dense hall for chamber pieces — reflections arrive close and stay warm.',
    params: [
      ['Warmth', 72],
      ['Damping', 44],
      ['Width', 61],
    ],
  },
  {
    name: 'Glass Keys',
    desc: 'Bright plates with a long, even decay. Suits felt pianos and thin bells.',
    params: [
      ['Warmth', 28],
      ['Damping', 66],
      ['Width', 84],
    ],
  },
  {
    name: 'Night Drive',
    desc: 'Wide, low ambience with soft pre-delay — the console workhorse after dark.',
    params: [
      ['Warmth', 58],
      ['Damping', 30],
      ['Width', 47],
    ],
  },
  {
    name: 'String Loft',
    desc: 'A wooden room tuned for ensembles: heavy damping, generous early energy.',
    params: [
      ['Warmth', 81],
      ['Damping', 52],
      ['Width', 73],
    ],
  },
];

const stage = document.querySelector('[data-stage]');
const knob = document.querySelector('[data-knob]');
const needle = document.querySelector('[data-needle]');
const detDots = [...document.querySelectorAll('[data-det-dot]')];
const patch = document.querySelector('[data-patch]');
const titleEl = patch.querySelector('[data-title]');
const descEl = patch.querySelector('[data-desc]');
const noEl = patch.querySelector('[data-no]');
const thumbEl = patch.querySelector('[data-thumb]');
const fills = [...patch.querySelectorAll('[data-fill]')];
const vals = [...patch.querySelectorAll('[data-val]')];

// Build the tick ring: 24 ticks, every 6th one is a detent.
const TICKS = 24;
const ticks = [];
for (let i = 0; i < TICKS; i++) {
  const t = document.createElement('span');
  t.className = i % 6 === 0 ? 'tick detent' : 'tick';
  t.style.transform = `rotate(${(i / TICKS) * 360}deg)`;
  stage.insertBefore(t, knob);
  if (i % 6 === 0) ticks.push(t);
}
// Detent labels around the knob.
const labels = ROMAN.map((r, i) => {
  const el = document.createElement('span');
  el.className = 'pos-label';
  el.style.transform = `rotate(${DETENTS[i]}deg) translateY(-104px) rotate(${-DETENTS[i]}deg)`;
  el.textContent = r;
  stage.appendChild(el);
  return el;
});

const state = { angle: DETENTS[START_INDEX] };
let current = START_INDEX;
let swapTl = null;

const nearest = () => DETENTS.reduce((best, d, i) => (Math.abs(d - state.angle) < Math.abs(DETENTS[best] - state.angle) ? i : best), 0);

function render() {
  knob.style.transform = `rotate(${state.angle}deg)`;
  gsap.set(needle, { rotation: state.angle, svgOrigin: '110 100' });
  const idx = nearest();
  ticks.forEach((t, i) => t.classList.toggle('on', i === idx));
  labels.forEach((l, i) => l.classList.toggle('on', i === idx));
  detDots.forEach((d, i) => d.setAttribute('opacity', i === idx ? '1' : '0.45'));
  if (idx !== current) {
    current = idx;
    swap();
  }
}

function applyPreset(p) {
  titleEl.textContent = p.name;
  descEl.textContent = p.desc;
  noEl.textContent = `${ROMAN[current]} / IV`;
  thumbEl.style.backgroundImage = `url(${IMG[current]})`;
  p.params.forEach(([lab, v], i) => {
    vals[i].textContent = v;
    gsap.to(fills[i], { width: `${v}%`, duration: 0.7, ease: 'power3.out' });
  });
}

function swap() {
  if (swapTl) swapTl.kill();
  const p = PRESETS[current];
  swapTl = gsap
    .timeline()
    .to([thumbEl, titleEl, descEl], { autoAlpha: 0, y: 10, filter: 'blur(4px)', duration: 0.22, ease: 'power2.in' })
    .add(() => applyPreset(p))
    .fromTo(
      [thumbEl, titleEl, descEl],
      { autoAlpha: 0, y: -14, filter: 'blur(6px)' },
      { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.5, ease: 'power3.out', stagger: 0.03 }
    );
}

// Initial state without animation.
(() => {
  const p = PRESETS[current];
  titleEl.textContent = p.name;
  descEl.textContent = p.desc;
  noEl.textContent = `${ROMAN[current]} / IV`;
  thumbEl.style.backgroundImage = `url(${IMG[current]})`;
  p.params.forEach(([lab, v], i) => {
    vals[i].textContent = v;
    fills[i].style.width = `${v}%`;
  });
  render();
})();

let drag = null;
knob.addEventListener('pointerdown', (e) => {
  drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, a0: state.angle };
  knob.setPointerCapture(e.pointerId);
  gsap.killTweensOf(state);
});
knob.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  state.angle = gsap.utils.clamp(
    -CLAMP,
    CLAMP,
    drag.a0 + (e.clientX - drag.x0) * SENS + (e.clientY - drag.y0) * VERT_GAIN
  );
  render();
});
const release = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  drag = null;
  gsap.to(state, { angle: DETENTS[current], duration: 0.5, ease: 'back.out(2.2)', onUpdate: render });
};
knob.addEventListener('pointerup', release);
knob.addEventListener('pointercancel', release);
