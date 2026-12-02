/**
 * Onboarding swipe slides.
 *
 * Dragging the active onboarding card horizontally translates and tilts it out of the way
 * while the next slide scales up smoothly underneath. Releasing past the threshold commits
 * the swipe; releasing early springs the card back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWIPE_THRESHOLD = 110; // horizontal drag in px required to advance
const MAX_TILT = 8; // degrees of rotation at full drag
const NEXT_SCALE = 0.92; // resting scale of the incoming slide behind the active one
const SNAP_DURATION = 0.55; // seconds for the release spring
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const slides = [...document.querySelectorAll('[data-slide]')];
const dots = [...document.querySelectorAll('[data-dots] .dot')];
const counter = document.querySelector('[data-counter]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');

let index = 0;
let dragging = false;
let startX = 0;
let deltaX = 0;

function layout(animate = false) {
  slides.forEach((slide, i) => {
    const offset = i - index;
    const isCurrent = offset === 0;
    const isNext = offset === 1;
    const zIndex = isCurrent ? 3 : isNext ? 2 : 1;
    const props = isCurrent
      ? { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, zIndex }
      : isNext
      ? { x: 0, y: 14, rotation: 0, scale: NEXT_SCALE, opacity: 0.7, zIndex }
      : { x: offset < 0 ? -420 : 0, y: 24, rotation: 0, scale: 0.88, opacity: 0, zIndex };

    if (animate) {
      gsap.to(slide, { ...props, duration: SNAP_DURATION, ease: 'power3.out', overwrite: 'auto' });
    } else {
      gsap.set(slide, props);
    }
  });

  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
  counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
}

function go(nextIndex) {
  index = Math.max(0, Math.min(slides.length - 1, nextIndex));
  layout(true);
}

deck.addEventListener('pointerdown', (event) => {
  dragging = true;
  startX = event.clientX;
  deltaX = 0;
  deck.setPointerCapture(event.pointerId);
});

deck.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  deltaX = event.clientX - startX;
  const width = deck.clientWidth || 700;
  const progress = Math.min(1, Math.abs(deltaX) / (width * 0.55));
  const current = slides[index];
  const next = slides[index + 1];

  gsap.set(current, {
    x: deltaX,
    rotation: (deltaX / width) * MAX_TILT * 2,
    opacity: 1 - progress * 0.25,
  });

  if (next && deltaX < 0) {
    gsap.set(next, {
      scale: NEXT_SCALE + (1 - NEXT_SCALE) * progress,
      y: 14 * (1 - progress),
      opacity: 0.7 + 0.3 * progress,
    });
  }
});

function endDrag() {
  if (!dragging) return;
  dragging = false;
  if (deltaX < -SWIPE_THRESHOLD && index < slides.length - 1) {
    go(index + 1);
  } else if (deltaX > SWIPE_THRESHOLD && index > 0) {
    go(index - 1);
  } else {
    layout(true);
  }
}

deck.addEventListener('pointerup', endDrag);
deck.addEventListener('pointercancel', endDrag);
prevBtn.addEventListener('click', () => go(index - 1));
nextBtn.addEventListener('click', () => go(index + 1));

layout(false);
