/**
 * Autoplay carousel with a progress indicator. A linear tween fills the active tab from left to
 * right over CYCLE seconds and advances the carousel when it is full. Choosing a tab or an
 * arrow moves the track and restarts the fill; tabs before the current one stay full, like
 * story segments. Hovering the stage pauses the clock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 5; // seconds each slide stays before the carousel advances
const SLIDE = 0.85; // seconds for the track to move one slide along
const EASE = 'power3.inOut';
const STAGGER = 0.06; // seconds between lines of the incoming copy
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const track = document.querySelector('[data-track]');
const slides = gsap.utils.toArray('[data-slide]');
const tabs = gsap.utils.toArray('[data-goto]');
const fills = tabs.map((tab) => tab.querySelector('.tab__fill'));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let index = 0;
let progress = null;

function start() {
  progress?.kill();
  progress = gsap.fromTo(
    fills[index],
    { scaleX: 0 },
    { scaleX: 1, duration: CYCLE, ease: 'none', onComplete: () => goTo(index + 1) },
  );
}

function goTo(requested) {
  index = (requested + slides.length) % slides.length;
  gsap.to(track, { xPercent: -100 * index, duration: SLIDE, ease: EASE });
  gsap.fromTo(
    slides[index].querySelectorAll('div:first-child > *'),
    { y: 22, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 0.7, ease: 'power3.out', stagger: STAGGER, delay: 0.2 },
  );

  tabs.forEach((tab, i) => {
    tab.classList.toggle('is-active', i === index);
    tab.setAttribute('aria-pressed', String(i === index));
  });
  // Earlier tabs read as finished; the active one is refilled by start().
  fills.forEach((fill, i) => {
    gsap.killTweensOf(fill);
    gsap.set(fill, { scaleX: i < index ? 1 : 0 });
  });
  if (!reduced) start();
}

tabs.forEach((tab) => tab.addEventListener('click', () => goTo(Number(tab.dataset.goto))));
document.querySelector('[data-next]').addEventListener('click', () => goTo(index + 1));
document.querySelector('[data-prev]').addEventListener('click', () => goTo(index - 1));
stage.addEventListener('mouseenter', () => progress?.pause());
stage.addEventListener('mouseleave', () => progress?.resume());

goTo(0);
