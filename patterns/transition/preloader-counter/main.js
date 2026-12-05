/**
 * Preloader with a counter.
 *
 * A red field holds a counter that climbs from 0 to 100 while a word steps up through a
 * mask beside it. When the page's fonts and images are really ready the count finishes, the
 * content lifts away, and the field itself splits into columns that rise out of the top to
 * uncover the page. The headline of the page starts arriving while the columns are still up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 0.45; // seconds the counter takes to reach 100 once the page is ready
const WORDS = ['Typography', 'Installations', 'Sound', 'Film', 'Light']; // one per slice of the count
const EXIT = 0.18; // seconds for the counter and word to leave
const LIFT = 0.36; // seconds for one column to rise
const STAGGER = 0.024; // seconds between columns, left to right
const EASE = 'power4.inOut'; // lift curve
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const loader = document.querySelector('.loader');
const columns = [...loader.querySelectorAll('.loader__columns i')];
const content = loader.querySelector('.loader__content');
const bar = loader.querySelector('.bar');
const counter = loader.querySelector('.counter');
const strip = loader.querySelector('.words__strip');
const page = document.querySelector('.page');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The reveal waits on real readiness: fonts, and every image the page will show.
const ready = Promise.all([document.fonts.ready, ...[...document.images].map((image) => image.decode().catch(() => {}))]);

const count = { value: 0 };
const render = () => {
  counter.textContent = String(Math.round(count.value)).padStart(3, '0');
};

// The page underneath is shown at once when the loader is skipped.
const finish = () => {
  loader.remove();
  root.dataset.shown = '';
};

if (reduceMotion) {
  finish();
} else {
  // Words step up through their mask, one per slice of the count.
  const slice = COUNT / WORDS.length;
  const cycle = gsap.timeline();
  WORDS.forEach((_, index) => {
    if (!index) return;
    cycle.to(strip, { yPercent: (-100 / WORDS.length) * index, duration: slice * 0.78, ease: 'power3.inOut' }, slice * index);
  });

  gsap
    .timeline({ onComplete: () => ready.then(reveal) })
    .to(count, { value: 100, duration: COUNT, ease: 'power2.inOut', onUpdate: render }, 0)
    .to(bar, { scaleX: 1, duration: COUNT, ease: 'power2.inOut' }, 0)
    .add(cycle, 0);
}

function reveal() {
  const frame = page.querySelector('[data-frame]');
  const lift = EXIT * 0.6;
  gsap
    .timeline()
    .set(root, { attr: { 'data-shown': '' } })
    // The counter, the word and the bar leave first.
    .to(content, { yPercent: -10, autoAlpha: 0, duration: EXIT, ease: 'power3.in' }, 0)
    .to(bar, { y: 10, autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, 0.1)
    // Then the field itself splits into columns and lifts.
    .to(columns, { yPercent: -101, duration: LIFT, ease: EASE, stagger: STAGGER }, lift)
    // The page's headline arrives under the columns, before they are gone.
    .fromTo(frame, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.45, ease: 'power3.inOut' }, lift + LIFT * 0.35)
    .fromTo(frame.querySelector('img'), { scale: 1.24 }, { scale: 1, duration: 0.55, ease: 'power3.out' }, lift + LIFT * 0.35)
    .fromTo(
      page.querySelectorAll('[data-line]'),
      { yPercent: 115, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 0.42, ease: 'power4.out', stagger: 0.025 },
      lift + LIFT * 0.45,
    )
    .fromTo(
      page.querySelectorAll('[data-in]'),
      { y: 24, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.38, ease: 'power3.out', stagger: 0.02 },
      lift + LIFT * 0.65,
    )
    .add(finish);
}
