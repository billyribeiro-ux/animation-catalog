/**
 * Scroll lock during an intro. The page opens with the root clipped (`overflow: hidden`) and
 * stays that way until the intro timeline has finished: wheel, touch, the scroll keys and even
 * programmatic scrolls are held at the top. The timeline fills a counter, lifts the curtain,
 * brings in the hero, then releases the page and refreshes ScrollTrigger.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0); // the intro follows wall-clock time, so a slow frame cannot stretch it

// --- Tunables ---------------------------------------------------------------------------------
const INTRO = {
  letters: [0, 0.5, 0.045], // start (s), seconds per letter, seconds between letters
  count: 0.8, // seconds the counter and its line take to fill
  liftAt: 0.8, // when the curtain starts rising
  lift: 0.9, // seconds the curtain takes to leave the stage
};
const KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Space']; // held while locked
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
let locked = true;

// --- The lock ---------------------------------------------------------------------------------
const unlock = () => {
  if (!locked) return;
  locked = false;
  root.classList.remove('is-locked');
  ScrollTrigger.refresh();
};
const hold = (event) => {
  if (locked) event.preventDefault();
};
history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
// `overflow: hidden` stops wheel, touch and the scrollbar; these catch the rest, including scripts.
window.addEventListener('scroll', () => {
  if (locked) window.scrollTo(0, 0);
});
window.addEventListener('wheel', hold, { passive: false });
window.addEventListener('touchmove', hold, { passive: false });
window.addEventListener('keydown', (event) => {
  if (locked && KEYS.includes(event.code)) event.preventDefault();
});

// --- The intro --------------------------------------------------------------------------------
const curtain = document.querySelector('[data-intro]');
const counter = document.querySelector('[data-count]');
const count = { value: 0 }; // a plain object, so GSAP has a number to tween
const done = INTRO.liftAt + INTRO.lift; // the curtain has left: the page is released here

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  curtain.remove();
  unlock();
} else {
  gsap
    .timeline({ defaults: { ease: 'power3.out' } })
    .from('[data-wordmark] .c', { yPercent: 110, duration: INTRO.letters[1], stagger: INTRO.letters[2], ease: 'power4.out' }, INTRO.letters[0])
    .fromTo('[data-line]', { scaleX: 0 }, { scaleX: 1, duration: INTRO.count, ease: 'power2.inOut' }, 0)
    .to(count, { value: 100, duration: INTRO.count, ease: 'power2.inOut', onUpdate: () => (counter.textContent = String(Math.round(count.value)).padStart(3, '0')) }, 0)
    .to(curtain, { yPercent: -100, duration: INTRO.lift, ease: 'power4.inOut' }, INTRO.liftAt)
    .to('[data-wordmark]', { yPercent: 35, duration: INTRO.lift, ease: 'power4.inOut' }, INTRO.liftAt)
    .from('.hero-art img', { scale: 1.3, duration: 1.5 }, INTRO.liftAt + 0.1)
    .from('.hero .line', { yPercent: 115, duration: 0.75, stagger: 0.1, ease: 'power4.out' }, INTRO.liftAt + 0.25)
    .from(['.hero .kicker', '.hero .lede', '.hero .button'], { y: 24, autoAlpha: 0, duration: 0.6, stagger: 0.08 }, INTRO.liftAt + 0.4)
    .from(['.top', '.cue'], { autoAlpha: 0, duration: 0.35 }, done - 0.15)
    .set(curtain, { visibility: 'hidden' }, done)
    .call(unlock, null, done);
}

// --- After the release: ordinary scroll reveals -----------------------------------------------
gsap.utils.toArray('.card').forEach((card, index) => {
  gsap.from(card, { y: 48, autoAlpha: 0, duration: 0.9, delay: (index % 3) * 0.08, ease: 'power3.out', scrollTrigger: { trigger: card, start: 'top 88%', once: true } });
});
