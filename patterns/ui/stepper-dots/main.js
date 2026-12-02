/**
 * Onboarding stepper dots with sliding content.
 *
 * Clicking Next, Back or any pagination dot slides the outgoing panel out and the incoming
 * panel in along the travel direction, while morphing the active dot into an elongated pill.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.5; // seconds for the slide and dot morph
const EASE = 'power3.inOut';
const DOT_IDLE_WIDTH = 9; // px diameter of an inactive dot
const DOT_ACTIVE_WIDTH = 34; // px width of the active pill
const DOT_IDLE_COLOR = '#d5d0c6';
const DOT_ACTIVE_COLOR = '#c94a1d';
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('[data-slide]')];
const dots = [...document.querySelectorAll('[data-dot]')];
const counter = document.querySelector('[data-counter]');
const nextBtn = document.querySelector('[data-next]');
const prevBtn = document.querySelector('[data-prev]');

let current = 0;
let activeTl = null;

// Initial state: first slide visible, others parked off-stage to the right.
slides.forEach((slide, index) => {
  gsap.set(slide, {
    xPercent: index === 0 ? 0 : 100,
    autoAlpha: index === 0 ? 1 : 0,
    scale: index === 0 ? 1 : 0.96,
  });
});

dots.forEach((dot, index) => {
  gsap.set(dot, {
    width: index === 0 ? DOT_ACTIVE_WIDTH : DOT_IDLE_WIDTH,
    backgroundColor: index === 0 ? DOT_ACTIVE_COLOR : DOT_IDLE_COLOR,
  });
  dot.setAttribute('aria-selected', String(index === 0));
});

function updateMeta(index) {
  counter.textContent = `Step 0${index + 1} of 0${slides.length}`;
  nextBtn.textContent = index === slides.length - 1 ? 'Restart' : 'Continue';
  dots.forEach((dot, i) => dot.setAttribute('aria-selected', String(i === index)));
}

function goTo(target) {
  const next = (target + slides.length) % slides.length;
  if (next === current) return;

  if (activeTl) activeTl.progress(1).kill();

  const direction = next > current || (current === slides.length - 1 && next === 0) ? 1 : -1;
  const outgoing = slides[current];
  const incoming = slides[next];
  const prevDot = dots[current];
  const nextDot = dots[next];

  gsap.set(incoming, { xPercent: direction * 100, autoAlpha: 0.25, scale: 0.96 });

  activeTl = gsap.timeline({ defaults: { duration: DURATION, ease: EASE } });
  activeTl
    .to(outgoing, { xPercent: -direction * 100, autoAlpha: 0, scale: 0.96 }, 0)
    .to(incoming, { xPercent: 0, autoAlpha: 1, scale: 1 }, 0)
    .to(prevDot, { width: DOT_IDLE_WIDTH, backgroundColor: DOT_IDLE_COLOR }, 0)
    .to(nextDot, { width: DOT_ACTIVE_WIDTH, backgroundColor: DOT_ACTIVE_COLOR }, 0);

  current = next;
  updateMeta(current);
}

nextBtn.addEventListener('click', () => goTo(current + 1));
prevBtn.addEventListener('click', () => goTo(current - 1));
dots.forEach((dot, index) => dot.addEventListener('click', () => goTo(index)));

updateMeta(0);
