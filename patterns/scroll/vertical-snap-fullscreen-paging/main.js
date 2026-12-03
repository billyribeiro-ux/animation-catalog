/**
 * Vertical Snap Fullscreen Paging.
 *
 * Native CSS scroll-snap (`scroll-snap-type: y mandatory` + `scroll-snap-stop: always`)
 * handles crisp page-by-page vertical snapping without fighting programmatic scrolling.
 * ScrollTrigger tracks the active slide to update the HUD, rail pips and subtle frame motion.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_DURATION = 0.65; // seconds for active slide framing polish
const FRAME_SCALE_REST = 1; // resting scale of the editorial plate
const FRAME_SCALE_IDLE = 1.07; // slight zoom when off-screen
// ---------------------------------------------------------------------------------------------

const slides = gsap.utils.toArray('[data-slide]');
const pips = gsap.utils.toArray('[data-pip]');
const indexReadout = document.querySelector('[data-index]');
const chapterLabel = document.querySelector('[data-chapter-label]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');

let activeIndex = 0;

function setActive(index) {
  const clamped = Math.max(0, Math.min(slides.length - 1, index));
  activeIndex = clamped;
  const slide = slides[clamped];
  const accent = slide.dataset.accent || '#ff8c5a';

  document.documentElement.style.setProperty('--slide-accent', accent);
  indexReadout.textContent = String(clamped + 1).padStart(2, '0');
  chapterLabel.textContent = slide.dataset.label || '';

  pips.forEach((pip, i) => {
    pip.classList.toggle('is-active', i === clamped);
    pip.setAttribute('aria-current', i === clamped ? 'page' : 'false');
  });

  slides.forEach((el, i) => {
    const img = el.querySelector('.frame img');
    if (!img) return;
    gsap.to(img, {
      scale: i === clamped ? FRAME_SCALE_REST : FRAME_SCALE_IDLE,
      duration: ENTER_DURATION,
      ease: 'power2.out',
      overwrite: true,
    });
  });
}

function goToSlide(index) {
  const target = slides[Math.max(0, Math.min(slides.length - 1, index))];
  if (!target) return;
  window.scrollTo({ top: target.offsetTop, behavior: 'smooth' });
}

slides.forEach((slide, i) => {
  ScrollTrigger.create({
    trigger: slide,
    start: 'top 55%',
    end: 'bottom 45%',
    onEnter: () => setActive(i),
    onEnterBack: () => setActive(i),
  });
});

pips.forEach((pip, i) => pip.addEventListener('click', () => goToSlide(i)));
prevBtn.addEventListener('click', () => goToSlide(activeIndex - 1));
nextBtn.addEventListener('click', () => goToSlide(activeIndex + 1));

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'PageDown') {
    event.preventDefault();
    goToSlide(activeIndex + 1);
  } else if (event.key === 'ArrowUp' || event.key === 'PageUp') {
    event.preventDefault();
    goToSlide(activeIndex - 1);
  }
});

setActive(0);
