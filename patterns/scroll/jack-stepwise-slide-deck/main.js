/**
 * Scroll-hijacked stepwise slide deck.
 *
 * GSAP Observer intercepts wheel and touch gestures to step strictly one slide per impulse,
 * holding a gesture lock through the transition and cooldown so momentum tails never skip slides.
 * A proxy scroll track mirrors slide indices so scrollbar drags and programmatic window.scrollTo
 * jump cleanly to the matching slide without fighting the scroll position.
 */
import gsap from 'gsap';
import Observer from 'gsap/Observer';

gsap.registerPlugin(Observer);

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 0.8; // seconds for one full slide step
const COOLDOWN_MS = 160; // extra gesture lock time after transition settles
const WHEEL_TOLERANCE = 18; // minimum wheel or touch delta to trigger a step
const PARALLAX_SHIFT = 14; // incoming artwork parallax percentage
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const slides = [...document.querySelectorAll('[data-slide]')];
const dots = [...document.querySelectorAll('[data-dot]')];
const segs = [...document.querySelectorAll('[data-seg]')];
const counter = document.querySelector('[data-counter]');

let current = 0;
let locked = false;
let ignoreScroll = false;
let activeTl = null;
let cooldownTimer = null;

function applyChrome(index) {
  const slide = slides[index];
  root.style.setProperty('--chrome-fg', slide.dataset.chromeFg);
  root.style.setProperty('--chrome-accent', slide.dataset.chromeAccent);
  counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
  segs.forEach((seg, i) => {
    seg.classList.toggle('is-active', i === index);
    seg.classList.toggle('is-passed', i < index);
  });
}

// Initialize slides: only slide 0 visible and on top.
slides.forEach((slide, index) => {
  gsap.set(slide, {
    autoAlpha: index === 0 ? 1 : 0,
    zIndex: index === 0 ? 3 : 1,
    yPercent: 0,
    scale: 1,
  });
});
applyChrome(0);

function syncScrollPosition(index) {
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const targetY = (index / (slides.length - 1)) * maxScroll;
  ignoreScroll = true;
  window.scrollTo({ top: targetY, behavior: 'instant' });
  requestAnimationFrame(() => {
    ignoreScroll = false;
  });
}

function goToSlide(nextIndex, direction, syncScroll) {
  const target = gsap.utils.clamp(0, slides.length - 1, nextIndex);
  if (target === current) return;

  if (activeTl) {
    activeTl.kill();
    activeTl = null;
  }
  clearTimeout(cooldownTimer);

  const prevIndex = current;
  const outgoing = slides[prevIndex];
  const incoming = slides[target];
  const inCopy = incoming.querySelector('[data-copy]');
  const inMedia = incoming.querySelector('[data-media]');
  const dir = direction || (target > prevIndex ? 1 : -1);

  current = target;
  locked = true;
  applyChrome(target);

  if (syncScroll) {
    syncScrollPosition(target);
  }

  // Reset all idle slides underneath so z-order stays unambiguous.
  slides.forEach((slide, i) => {
    if (i !== prevIndex && i !== target) {
      gsap.set(slide, { autoAlpha: 0, zIndex: 1, yPercent: 0, scale: 1 });
    }
  });

  gsap.set(outgoing, { zIndex: 2, autoAlpha: 1, yPercent: 0, scale: 1 });
  gsap.set(incoming, { zIndex: 3, autoAlpha: 1, yPercent: 100 * dir, scale: 1 });
  gsap.set(inCopy, { autoAlpha: 0, y: 34 * dir });
  gsap.set(inMedia, { yPercent: -PARALLAX_SHIFT * dir, scale: 1.14 });

  activeTl = gsap.timeline({
    onComplete: () => {
      gsap.set(outgoing, { autoAlpha: 0, zIndex: 1, yPercent: 0, scale: 1 });
      cooldownTimer = setTimeout(() => {
        locked = false;
      }, COOLDOWN_MS);
    },
  });

  activeTl
    .to(outgoing, { yPercent: -24 * dir, scale: 0.94, autoAlpha: 0.25, duration: SLIDE_DURATION, ease: 'power3.inOut' }, 0)
    .to(incoming, { yPercent: 0, duration: SLIDE_DURATION, ease: 'power3.inOut' }, 0)
    .to(inMedia, { yPercent: 0, scale: 1.06, duration: SLIDE_DURATION, ease: 'power3.out' }, 0.05)
    .to(inCopy, { autoAlpha: 1, y: 0, duration: SLIDE_DURATION * 0.65, ease: 'power3.out' }, SLIDE_DURATION * 0.28);
}

function step(dir) {
  if (locked) return;
  goToSlide(current + dir, dir, true);
}

// Hijack wheel and touch impulses strictly one slide per gesture.
Observer.create({
  target: window,
  type: 'wheel,touch',
  preventDefault: true,
  tolerance: WHEEL_TOLERANCE,
  onWheel(self) {
    if (Math.abs(self.deltaY) < WHEEL_TOLERANCE) return;
    step(self.deltaY > 0 ? 1 : -1);
  },
  onUp(self) {
    if (self.event && self.event.type.startsWith('touch')) step(1);
  },
  onDown(self) {
    if (self.event && self.event.type.startsWith('touch')) step(-1);
  },
});

// Keyboard and button controls share the same stepwise lock.
window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === ' ') {
    event.preventDefault();
    step(1);
  } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
    event.preventDefault();
    step(-1);
  }
});

document.querySelector('[data-prev]').addEventListener('click', () => step(-1));
document.querySelector('[data-next]').addEventListener('click', () => step(1));
dots.forEach((dot, i) => {
  dot.addEventListener('click', () => {
    if (!locked) goToSlide(i, i > current ? 1 : -1, true);
  });
});

// Respond cleanly to programmatic window.scrollTo and native scrollbar drags.
window.addEventListener('scroll', () => {
  if (ignoreScroll) return;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progress = gsap.utils.clamp(0, 1, window.scrollY / maxScroll);
  const target = Math.round(progress * (slides.length - 1));
  if (target !== current) {
    goToSlide(target, target > current ? 1 : -1, false);
  }
});
