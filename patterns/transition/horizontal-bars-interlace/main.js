/**
 * Horizontal bars interlace transition.
 *
 * Twelve alternating left- and right-anchored horizontal bars slide across the viewport
 * to interlace into a solid mask, swap between dark and light sound-studio views, and
 * pull back apart in opposing directions to reveal the incoming channel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 12; // total alternating horizontal strips
const SLIDE_IN = 0.62; // seconds for a bar to slide into the interlaced lock
const SLIDE_OUT = 0.64; // seconds for a bar to pull apart and reveal the next view
const STAGGER = 0.028; // seconds between consecutive strips
const HOLD = 0.08; // beat at full interlace while scenes swap
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const barsContainer = document.querySelector('[data-bars]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

barsContainer.style.gridTemplateRows = `repeat(${BAR_COUNT}, 1fr)`;

const bars = Array.from({ length: BAR_COUNT }, (_, i) => {
  const bar = document.createElement('div');
  bar.className = i % 2 === 0 ? 'bar bar-even' : 'bar bar-odd';
  barsContainer.appendChild(bar);
  return bar;
});

function parkBars() {
  bars.forEach((bar, i) => {
    gsap.set(bar, { xPercent: i % 2 === 0 ? -102 : 102 });
  });
}

parkBars();

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const currentView = views[activeIndex];
  const nextView = views[nextIndex];

  parkBars();

  const coverEnd = SLIDE_IN + STAGGER * (BAR_COUNT - 1);
  const exitAt = coverEnd + HOLD;

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Switch Channel' : 'Return Channel';
      busy = false;
    },
  });

  // Alternating left and right bars slide together to interlace across the viewport.
  tl.to(bars, {
    xPercent: 0,
    duration: SLIDE_IN,
    ease: EASE,
    stagger: STAGGER,
  }, 0);

  // Swap views once interlaced.
  tl.add(() => {
    currentView.classList.remove('is-active');
    nextView.classList.add('is-active');
  }, coverEnd);

  // Pull alternating bars apart in opposing directions to unveil the next channel.
  tl.to(bars, {
    xPercent: (i) => (i % 2 === 0 ? 102 : -102),
    duration: SLIDE_OUT,
    ease: EASE,
    stagger: STAGGER,
  }, exitAt);
}

trigger.addEventListener('click', runTransition);
