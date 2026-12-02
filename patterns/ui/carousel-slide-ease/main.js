/**
 * Sliding carousel driven by a GSAP CustomEase curve.
 *
 * Clicking Next, Prev, or a pagination bar glides the track using the active custom ease
 * while subtle scale and opacity shifts keep focus on the active plate. A live SVG plot
 * traces the exact easing curve and playhead progress during every transition.
 */
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(CustomEase);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds per slide transition
const GAP = 24; // px gap between slide cards
const INACTIVE_SCALE = 0.94; // scale of non-active neighboring slides
const INACTIVE_OPACITY = 0.56; // opacity of non-active neighboring slides
const EASES = {
  glide: {
    label: 'Editorial Glide',
    curve: 'M0,0 C0.18,0.02 0.28,0.44 0.50,0.62 0.72,0.80 0.76,0.99 1,1',
  },
  whip: {
    label: 'Crisp Whip',
    curve: 'M0,0 C0.42,0.0 0.34,0.68 0.56,0.84 0.72,0.95 0.84,1 1,1',
  },
  settle: {
    label: 'Weighted Settle',
    curve: 'M0,0 C0.12,0.06 0.22,0.34 0.44,0.52 0.66,0.70 0.78,0.96 1,1',
  },
};
// ---------------------------------------------------------------------------------------------

Object.entries(EASES).forEach(([key, { curve }]) => {
  CustomEase.create(`carousel-${key}`, curve);
});

const track = document.querySelector('[data-track]');
const slides = [...document.querySelectorAll('[data-slide]')];
const dots = [...document.querySelectorAll('[data-dot]')];
const presets = [...document.querySelectorAll('[data-preset]')];
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');
const currentEl = document.querySelector('[data-current]');
const easeLabelEl = document.querySelector('[data-ease-label]');
const progressEl = document.querySelector('[data-progress]');
const curvePath = document.querySelector('[data-curve-path]');
const curveDot = document.querySelector('[data-curve-dot]');

let activeIndex = 0;
let activePreset = 'glide';
let activeTween = null;

function stepWidth() {
  return slides[0].getBoundingClientRect().width + GAP;
}

function drawCurve(presetKey) {
  const easeFn = gsap.parseEase(`carousel-${presetKey}`);
  const points = [];
  const samples = 44;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = 12 + t * 216;
    const y = 80 - easeFn(t) * 68;
    points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  curvePath.setAttribute('d', points.join(' '));
  easeLabelEl.textContent = EASES[presetKey].label;
}

function setPlayhead(t) {
  const easeFn = gsap.parseEase(`carousel-${activePreset}`);
  const eased = easeFn(t);
  curveDot.setAttribute('cx', (12 + t * 216).toFixed(1));
  curveDot.setAttribute('cy', (80 - eased * 68).toFixed(1));
  progressEl.textContent = eased.toFixed(2);
}

function updateControls() {
  currentEl.textContent = String(activeIndex + 1).padStart(2, '0');
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === activeIndex));
}

function applyRestingLayout() {
  gsap.set(track, { x: -activeIndex * stepWidth() });
  slides.forEach((slide, i) => {
    gsap.set(slide, {
      scale: i === activeIndex ? 1 : INACTIVE_SCALE,
      opacity: i === activeIndex ? 1 : INACTIVE_OPACITY,
    });
  });
}

function goTo(nextIndex) {
  const target = (nextIndex + slides.length) % slides.length;
  activeIndex = target;
  updateControls();

  if (activeTween) activeTween.kill();

  const easeName = `carousel-${activePreset}`;
  const state = { t: 0 };

  activeTween = gsap.timeline();
  activeTween.to(
    track,
    {
      x: -activeIndex * stepWidth(),
      duration: DURATION,
      ease: easeName,
    },
    0,
  );
  activeTween.to(
    state,
    {
      t: 1,
      duration: DURATION,
      ease: 'none',
      onUpdate() {
        setPlayhead(state.t);
      },
    },
    0,
  );

  slides.forEach((slide, i) => {
    activeTween.to(
      slide,
      {
        scale: i === activeIndex ? 1 : INACTIVE_SCALE,
        opacity: i === activeIndex ? 1 : INACTIVE_OPACITY,
        duration: DURATION,
        ease: easeName,
      },
      0,
    );
  });
}

nextBtn.addEventListener('click', () => goTo(activeIndex + 1));
prevBtn.addEventListener('click', () => goTo(activeIndex - 1));
dots.forEach((dot) => {
  dot.addEventListener('click', () => goTo(Number(dot.dataset.dot)));
});
presets.forEach((btn) => {
  btn.addEventListener('click', () => {
    activePreset = btn.dataset.preset;
    presets.forEach((p) => p.classList.toggle('is-active', p === btn));
    drawCurve(activePreset);
    setPlayhead(0);
  });
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') goTo(activeIndex + 1);
  if (event.key === 'ArrowLeft') goTo(activeIndex - 1);
});

window.addEventListener('resize', () => {
  if (activeTween) activeTween.kill();
  applyRestingLayout();
});

drawCurve(activePreset);
setPlayhead(0);
updateControls();
applyRestingLayout();
