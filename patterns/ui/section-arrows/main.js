/**
 * Section arrows. The next arrow slides the current section out to the left while the next one
 * enters from the right; the previous arrow runs the same move the other way. Each section's
 * content lags behind its frame by a share of the width, so the inside travels slower than the
 * edge and the move reads with depth.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 0.95; // seconds one section takes to travel across
const EASE = 'power3.inOut'; // travel curve, shared by the frames and their content
const PARALLAX = 16; // percent of its own width that a section's content lags behind its frame
// ---------------------------------------------------------------------------------------------

const slides = gsap.utils.toArray('[data-slide]');
const progress = document.querySelector('[data-progress]');
const current = document.querySelector('[data-current]');
const prev = document.querySelector('[data-prev]');
const next = document.querySelector('[data-next]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value); // with less motion a section simply replaces the last

let index = 0;
let moving = false;

gsap.set(progress, { scaleX: 1 / slides.length });

function goTo(target) {
  if (moving || target === index || target < 0 || target >= slides.length) return;
  moving = true;
  const way = target > index ? 1 : -1; // forward: the next section enters from the right
  const from = slides[index];
  const to = slides[target];
  index = target;
  to.classList.add('is-active');
  current.textContent = String(index + 1).padStart(2, '0');
  prev.disabled = index === 0;
  next.disabled = index === slides.length - 1;

  const duration = seconds(SLIDE);
  gsap
    .timeline({ onComplete: () => {
      from.classList.remove('is-active');
      moving = false;
    } })
    .set(to, { xPercent: 100 * way })
    .set(to.firstElementChild, { xPercent: -PARALLAX * way })
    // The frames travel a full width; their content travels only PARALLAX, against that motion.
    .to(from, { xPercent: -100 * way, duration, ease: EASE }, 0)
    .to(from.firstElementChild, { xPercent: PARALLAX * way, duration, ease: EASE }, 0)
    .to(to, { xPercent: 0, duration, ease: EASE }, 0)
    .to(to.firstElementChild, { xPercent: 0, duration, ease: EASE }, 0)
    .to(progress, { scaleX: (index + 1) / slides.length, duration, ease: EASE }, 0);
}

next.addEventListener('click', () => goTo(index + 1));
prev.addEventListener('click', () => goTo(index - 1));

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') goTo(index + 1);
  else if (event.key === 'ArrowLeft') goTo(index - 1);
});
