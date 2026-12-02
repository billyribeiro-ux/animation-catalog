/**
 * Multi-color layered curtain transition.
 *
 * Four full-viewport panels in distinct colors stack in z-order. On trigger, they sweep in
 * from one edge with tight staggering to cover the outgoing view; once opaque, the views swap
 * and the panels exit in reverse z-order (topmost first) so all four color bands trail across
 * the screen simultaneously as the incoming view is revealed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_COLORS = ['#1b254b', '#0f766e', '#f2b705', '#e6482e']; // bottom to top z-order
const ENTER_DURATION = 0.32; // seconds for one panel to enter
const EXIT_DURATION = 0.44; // seconds for one panel to exit
const ENTER_STAGGER = 0.05; // seconds between stacked panels entering
const EXIT_STAGGER = 0.085; // seconds between stacked panels exiting (wider reveals all bands)
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition-trigger]')];
const stack = document.querySelector('[data-curtain-stack]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const panels = PANEL_COLORS.map((color, index) => {
  const panel = document.createElement('div');
  panel.className = 'curtain-panel';
  panel.style.background = color;
  panel.style.zIndex = String(index + 1);
  stack.appendChild(panel);
  return panel;
});

gsap.set(panels, { xPercent: -102 });

let activeIndex = 0;
let busy = false;

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
}

function runTransition() {
  if (busy) return;
  const nextIndex = (activeIndex + 1) % views.length;

  if (reduced) {
    swapView(nextIndex);
    return;
  }

  busy = true;
  const forward = nextIndex === 1;
  const fromX = forward ? -102 : 102;
  const toX = forward ? 102 : -102;
  gsap.set(panels, { xPercent: fromX });

  const nextContent = views[nextIndex].querySelectorAll('.copy, .poster');

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(panels, { xPercent: -102 });
      busy = false;
    },
  });

  // Cover: bottom-to-top panels sweep across in rapid succession.
  panels.forEach((panel, index) => {
    tl.to(panel, { xPercent: 0, duration: ENTER_DURATION, ease: EASE }, index * ENTER_STAGGER);
  });

  const swapAt = ENTER_DURATION + ENTER_STAGGER * (panels.length - 2);
  tl.add(() => {
    swapView(nextIndex);
    gsap.fromTo(
      nextContent,
      { x: forward ? -20 : 20, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: 'power3.out' },
    );
  }, swapAt);

  // Reveal: top-to-bottom panels exit so every lower pigment band shows behind the one above it.
  const exitStart = swapAt + 0.04;
  [...panels].reverse().forEach((panel, revIndex) => {
    tl.to(panel, { xPercent: toX, duration: EXIT_DURATION, ease: EASE }, exitStart + revIndex * EXIT_STAGGER);
  });
}

triggers.forEach((button) => button.addEventListener('click', runTransition));
