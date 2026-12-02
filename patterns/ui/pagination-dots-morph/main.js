import gsap from 'gsap';

// --- Tunables ---
const MORPH_DURATION = 1.7;
const STRETCH_RATIO = 0.5;
const DOT_SIZE = 12;

const pill = document.getElementById('dot-pill');
const dots = Array.from(document.querySelectorAll('.page-dot'));
const slides = Array.from(document.querySelectorAll('.slide'));
const counter = document.getElementById('page-counter');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');

let currentIndex = 0;
let activeTl = null;

function dotLeft(index) {
  return dots[index].offsetLeft;
}

function setPillImmediate(index) {
  gsap.set(pill, {
    left: dotLeft(index),
    width: DOT_SIZE,
  });
}

function goTo(nextIndex) {
  if (nextIndex === currentIndex || nextIndex < 0 || nextIndex >= dots.length) return;

  const fromIndex = currentIndex;
  currentIndex = nextIndex;

  const fromX = dotLeft(fromIndex);
  const toX = dotLeft(nextIndex);
  const minX = Math.min(fromX, toX);
  const spanWidth = Math.abs(toX - fromX) + DOT_SIZE;

  const phase1 = MORPH_DURATION * STRETCH_RATIO;
  const phase2 = MORPH_DURATION * (1 - STRETCH_RATIO);

  counter.textContent = `${String(nextIndex + 1).padStart(2, '0')} / ${String(dots.length).padStart(2, '0')}`;

  if (activeTl) activeTl.kill();
  activeTl = gsap.timeline();

  // Phase 1: stretch pill across the gap from current dot to destination dot
  activeTl.to(
    pill,
    {
      left: minX,
      width: spanWidth,
      duration: phase1,
      ease: 'power2.inOut',
    },
    0,
  );

  // Phase 2: contract pill into the destination dot
  activeTl.to(
    pill,
    {
      left: toX,
      width: DOT_SIZE,
      duration: phase2,
      ease: 'power3.out',
    },
    phase1,
  );

  // Crossfade slides in sync
  const outSlide = slides[fromIndex];
  const inSlide = slides[nextIndex];
  const dir = nextIndex > fromIndex ? 1 : -1;

  slides.forEach((s, i) => s.classList.toggle('is-active', i === nextIndex));

  activeTl.fromTo(
    outSlide,
    { opacity: 1, x: 0 },
    { opacity: 0, x: -24 * dir, duration: MORPH_DURATION * 0.45, ease: 'power2.in' },
    0,
  );

  activeTl.fromTo(
    inSlide,
    { opacity: 0, x: 28 * dir },
    { opacity: 1, x: 0, duration: MORPH_DURATION * 0.65, ease: 'power3.out' },
    MORPH_DURATION * 0.25,
  );
}

setPillImmediate(0);

dots.forEach((dot) => {
  dot.addEventListener('click', () => goTo(Number(dot.dataset.index)));
});

prevBtn.addEventListener('click', () => {
  goTo((currentIndex - 1 + dots.length) % dots.length);
});

nextBtn.addEventListener('click', () => {
  goTo((currentIndex + 1) % dots.length);
});

window.addEventListener('resize', () => setPillImmediate(currentIndex));
