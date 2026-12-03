/**
 * Carousel slide + fade. Each change sends the current exhibit sliding left as it fades out
 * while the next one drifts in from the right through a rising fade, so the stage never goes
 * empty and both moves read as one gesture. Prev runs the same choreography backwards.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT_DURATION = 1.0; // seconds the outgoing slide takes to leave
const IN_DURATION = 1.35; // seconds the incoming slide takes to settle
const IN_DELAY = 0.5; // seconds before the incoming slide starts
const OUT_SHIFT = -130; // px the outgoing slide travels
const IN_SHIFT = 150; // px the incoming slide starts from
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('.slide')];
const dots = [...document.querySelectorAll('[data-dots] i')];
const counter = document.querySelector('[data-counter]');
let current = 0;

gsap.set(slides.slice(1), { autoAlpha: 0, x: IN_SHIFT });
gsap.set(slides[0], { autoAlpha: 1, x: 0, zIndex: 1 });

const goTo = (index) => {
  index = (index + slides.length) % slides.length;
  if (index === current) return;
  const leaving = slides[current];
  const entering = slides[index];
  current = index;

  gsap.set(entering, { autoAlpha: 0, x: IN_SHIFT, zIndex: 3 });
  gsap.set(leaving, { zIndex: 1 });
  gsap.to(leaving, { autoAlpha: 0, x: OUT_SHIFT, duration: OUT_DURATION, ease: 'power2.in', overwrite: 'auto' });
  gsap.to(entering, { autoAlpha: 1, x: 0, duration: IN_DURATION, delay: IN_DELAY, ease: 'power3.out', overwrite: 'auto' });

  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === current));
  counter.textContent = `${String(current + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
  gsap.fromTo(counter, { autoAlpha: 0, y: 5 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
};

document.querySelector('[data-next]').addEventListener('click', () => goTo(current + 1));
document.querySelector('[data-prev]').addEventListener('click', () => goTo(current - 1));
