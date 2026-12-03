/**
 * Directional push slideshow: the incoming slide enters from the trailing edge while pushing
 * the outgoing slide out edge-to-edge. Both inner images counter-shift slightly during travel
 * to create physical depth without ever exposing a gap between frames.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PUSH_DURATION = 1.9; // seconds for one full push across the viewport
const INNER_PARALLAX = 20; // percent counter-shift on the inner image wrapper
const PUSH_EASE = 'power3.inOut'; // acceleration curve for the push
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('[data-slide]')];
const inners = slides.map((s) => s.querySelector('.slide-inner'));
const counter = document.querySelector('[data-counter]');
const captionTrack = document.querySelector('[data-caption-track]');
const segFills = [...document.querySelectorAll('.seg-fill')];

let current = 0;
let activeTl = null;

// Initial positions: slide 0 centered, all others parked off-stage right.
slides.forEach((slide, idx) => {
  gsap.set(slide, { xPercent: idx === 0 ? 0 : 100, zIndex: idx === 0 ? 2 : 1 });
  gsap.set(inners[idx], { xPercent: 0, scale: 1.06 });
});
segFills.forEach((fill, idx) => {
  gsap.set(fill, { scaleX: idx === 0 ? 1 : 0 });
});

function pushTo(nextIndex, direction) {
  const target = (nextIndex + slides.length) % slides.length;
  if (target === current) return;

  if (activeTl) activeTl.progress(1).kill();

  const outgoing = slides[current];
  const outgoingInner = inners[current];
  const incoming = slides[target];
  const incomingInner = inners[target];
  const prev = current;
  current = target;

  // Direction: +1 pushes left (incoming enters from +100%), -1 pushes right (enters from -100%).
  slides.forEach((s, idx) => {
    if (idx !== prev && idx !== target) {
      gsap.set(s, { xPercent: 100 * direction, zIndex: 1 });
    }
  });
  gsap.set(outgoing, { xPercent: 0, zIndex: 2 });
  gsap.set(outgoingInner, { xPercent: 0, scale: 1.06 });
  gsap.set(incoming, { xPercent: 100 * direction, zIndex: 3 });
  gsap.set(incomingInner, { xPercent: -INNER_PARALLAX * direction, scale: 1.06 });

  counter.textContent = `${String(target + 1).padStart(2, '0')} / 0${slides.length}`;

  const tl = gsap.timeline();
  tl.to(outgoing, { xPercent: -100 * direction, duration: PUSH_DURATION, ease: PUSH_EASE }, 0)
    .to(outgoingInner, { xPercent: INNER_PARALLAX * direction, duration: PUSH_DURATION, ease: PUSH_EASE }, 0)
    .to(incoming, { xPercent: 0, duration: PUSH_DURATION, ease: PUSH_EASE }, 0)
    .to(incomingInner, { xPercent: 0, duration: PUSH_DURATION, ease: PUSH_EASE }, 0)
    .to(captionTrack, { yPercent: -target * (100 / slides.length), duration: PUSH_DURATION * 0.72, ease: 'power3.inOut' }, PUSH_DURATION * 0.12);

  segFills.forEach((fill, idx) => {
    tl.to(fill, { scaleX: idx === target ? 1 : 0, duration: PUSH_DURATION * 0.6, ease: 'power2.inOut' }, 0);
  });

  activeTl = tl;
}

document.querySelector('[data-next]').addEventListener('click', () => pushTo(current + 1, 1));
document.querySelector('[data-prev]').addEventListener('click', () => pushTo(current - 1, -1));
