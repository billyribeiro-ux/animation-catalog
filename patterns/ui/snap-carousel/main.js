/**
 * Snap carousel. The track is a native horizontal scroller with scroll-snap, so a drag, a
 * trackpad swipe and the arrows all land on the same points. The arrows only ask the browser
 * to smooth-scroll to the next slide's snap position; a scroll listener reads the result to
 * update the counter, the progress line and a light parallax on each picture.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PARALLAX = 6; // how far a picture slides across its frame, in % of its width, at the screen edge
const SETTLE = 0.7; // seconds the parallax takes to catch up with the scroll
const LINE_TIME = 0.4; // seconds the progress line takes to reach its new length
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const slides = gsap.utils.toArray('[data-slide]');
const prev = document.querySelector('[data-prev]');
const next = document.querySelector('[data-next]');
const current = document.querySelector('[data-current]');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = gsap.utils.clamp;

// Slides are evenly spaced, so one stride locates every snap point.
const stride = () => slides[1].offsetLeft - slides[0].offsetLeft;
const index = () => Math.round(track.scrollLeft / stride());

// quickTo keeps one reusable tween per target, so a stream of scroll events never piles up tweens.
const shifts = slides.map((slide) => gsap.quickTo(slide.querySelector('img'), 'xPercent', { duration: SETTLE, ease: EASE }));
const line = gsap.quickTo('[data-fill]', 'scaleX', { duration: LINE_TIME, ease: EASE });

function read() {
  const x = track.scrollLeft;
  const width = track.clientWidth;
  slides.forEach((slide, i) => {
    // Where the slide's centre sits across the viewport: -0.5 at the left edge, 0.5 at the right.
    const across = (slides[0].offsetLeft + i * stride() + slide.offsetWidth / 2 - x) / width - 0.5;
    shifts[i](-across * PARALLAX * 2);
  });
  line(x / Math.max(1, track.scrollWidth - width));
  current.textContent = String(index() + 1).padStart(2, '0');
  prev.setAttribute('aria-disabled', x < 4);
  next.setAttribute('aria-disabled', x > track.scrollWidth - width - 4);
}

function goTo(target) {
  // The browser's own smooth scroll lands on the snap point and plays well with scroll-snap.
  track.scrollTo({ left: clamp(0, slides.length - 1, target) * stride(), behavior: calm ? 'auto' : 'smooth' });
}

prev.addEventListener('click', () => goTo(index() - 1));
next.addEventListener('click', () => goTo(index() + 1));
track.addEventListener('scroll', read, { passive: true });
window.addEventListener('resize', read);
read();
