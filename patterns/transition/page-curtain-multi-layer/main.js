/**
 * Multi-layer colored curtain transition.
 * Four full-viewport color layers sweep horizontally in staggered sequence, swapping the view
 * while the stack covers the screen before sweeping out the opposite side.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLORS = ['#e85d3f', '#f2c14e', '#2b50aa', '#121624'];
const SWEEP_DURATION = 0.65;
const STAGGER = 0.11;
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition]')];
const host = document.querySelector('[data-curtains]');

const layers = COLORS.map((color) => {
  const el = document.createElement('div');
  el.className = 'curtain-layer';
  el.style.background = color;
  host.appendChild(el);
  return el;
});

let active = 0;
let busy = false;

gsap.set(layers, { xPercent: -100 });

function transition() {
  if (busy) return;
  busy = true;
  const next = (active + 1) % views.length;

  gsap.set(layers, { xPercent: -100 });

  const tl = gsap.timeline({
    onComplete: () => {
      busy = false;
    },
  });

  tl.to(layers, {
    xPercent: 0,
    duration: SWEEP_DURATION,
    stagger: STAGGER,
    ease: EASE,
  })
    .add(() => {
      views[active].classList.remove('is-active');
      views[next].classList.add('is-active');
      active = next;
    })
    .to(layers, {
      xPercent: 100,
      duration: SWEEP_DURATION,
      stagger: { each: STAGGER, from: 'end' },
      ease: EASE,
    });
}

triggers.forEach((btn) => btn.addEventListener('click', transition));
