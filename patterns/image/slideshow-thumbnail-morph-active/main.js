/**
 * Thumbnail-rail slideshow. The active thumbnail stretches into a wide pill — width is the
 * whole state, no borders or dots — while the hero crossfades to the same photograph.
 * Clicking next advances; clicking any thumbnail jumps straight to it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PILL_WIDTH = 118; // px width of the active thumbnail pill
const IDLE_WIDTH = 48; // px width of waiting thumbnails
const HOVER_WIDTH = 66; // px width of a hovered waiting thumbnail
const PILL_DURATION = 1.5; // seconds for the pill to stretch or shrink
const PILL_EASE = 'power3.inOut';
const FADE_DURATION = 1.1; // seconds for the hero crossfade
// ---------------------------------------------------------------------------------------------

const slides = ['/assets/abstract-03.jpg', '/assets/abstract-01.jpg', '/assets/abstract-06.jpg', '/assets/abstract-04.jpg'];

const thumbs = [...document.querySelectorAll('.thumb')];
const under = document.querySelector('[data-under]');
const over = document.querySelector('[data-over]');
const count = document.querySelector('[data-count]');
const button = document.querySelector('[data-next]');

let index = 0;
let animating = false;
let hovered = null;
const pad = (n) => String(n + 1).padStart(2, '0');

function widthFor(thumb, i) {
  if (i === index) return PILL_WIDTH;
  if (thumb === hovered) return HOVER_WIDTH;
  return IDLE_WIDTH;
}

function applyWidths(animate) {
  thumbs.forEach((thumb, i) => {
    gsap.to(thumb, {
      width: widthFor(thumb, i),
      duration: animate ? PILL_DURATION : 0,
      ease: PILL_EASE,
      overwrite: 'auto',
    });
  });
}

function goTo(target) {
  if (animating || target === index) return;
  animating = true;
  index = target; // the pill leads the move; the hero crossfade follows
  thumbs.forEach((thumb, i) => thumb.classList.toggle('active', i === target));
  applyWidths(true);

  over.src = slides[target];
  gsap.fromTo(over, { opacity: 0 }, {
    opacity: 1,
    duration: FADE_DURATION,
    ease: 'power2.inOut',
    onComplete: () => {
      under.src = slides[target];
      gsap.set(over, { opacity: 0 });
      animating = false;
    },
  });
  gsap.delayedCall(FADE_DURATION * 0.5, () => {
    count.textContent = pad(target);
  });
}

thumbs.forEach((thumb, i) => {
  thumb.addEventListener('click', () => goTo(i));
  thumb.addEventListener('mouseenter', () => {
    hovered = thumb;
    if (i !== index) applyWidths(false);
  });
  thumb.addEventListener('mouseleave', () => {
    hovered = null;
    applyWidths(false);
  });
});

button.addEventListener('click', () => goTo((index + 1) % slides.length));
