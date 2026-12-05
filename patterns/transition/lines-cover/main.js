/**
 * Lines cover.
 *
 * Nine full-width bands stack edge to edge. Each grows from the left edge, the middle bands
 * first and the top and bottom last, so the front reads as a shallow lens. When the last band
 * lands the pages swap behind the cover and the bands carry on toward the right edge in the
 * same wave, taking the eye left to right through the transition. Going back mirrors it.
 */
import gsap from 'gsap';

// The timeline keeps wall-clock time: a dropped frame must never stretch the transition.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 9; // bands stacked from top to bottom
const HIGHLIGHT = 5; // the one band drawn in the accent colour (1-based)
const GROW = 0.32; // seconds for one band to cross the screen
const WAVE = 0.22; // seconds from the middle band starting to the top and bottom ones
const EASE = 'power3.inOut'; // crossing curve, shared by the way in and the way out
const DRIFT = 5; // percent the covered page slides away while the bands close over it
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The cover is built from the row table so the bands always tile the viewport exactly.
const cover = document.querySelector('.cover');
const bands = [];
for (let index = 0; index < ROWS; index++) {
  const band = document.createElement('i');
  band.style.top = `${(index * 100) / ROWS}%`;
  band.style.height = `${100 / ROWS + 0.2}%`;
  band.classList.toggle('is-hot', index === HIGHLIGHT - 1);
  cover.appendChild(band);
  bands.push(band);
}

// Neighbouring bands start a fixed share of WAVE apart, so the wave spreads linearly from
// the middle outwards.
const lag = (index) => (WAVE * Math.abs(index - (ROWS - 1) / 2)) / ((ROWS - 1) / 2);

const pages = Object.fromEntries([...document.querySelectorAll('[data-view]')].map((page) => [page.dataset.view, page]));
const navLinks = [...document.querySelectorAll('.nav [data-go]')];
const FIRST = 'festival';
let current = FIRST;
let moving = false;

// Content of a page entering: picture unclipped from the top, headline lines rising from
// their masks, the rest following a beat later.
function enter(page) {
  const frame = page.querySelector('[data-frame]');
  return gsap
    .timeline()
    .fromTo(frame, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.5, ease: 'power3.inOut' }, 0)
    .fromTo(frame.querySelector('img'), { scale: 1.24 }, { scale: 1, duration: 0.7, ease: 'power3.out' }, 0)
    .fromTo(
      page.querySelectorAll('[data-line]'),
      { yPercent: 110, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 0.45, ease: 'power4.out', stagger: 0.05 },
      0.02,
    )
    .fromTo(
      page.querySelectorAll('[data-in]'),
      { y: 22, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.45, ease: 'power3.out', stagger: 0.04 },
      0.12,
    );
}

function showAtOnce(page) {
  gsap.set(page.querySelectorAll('[data-in], [data-line]'), { autoAlpha: 1, y: 0, yPercent: 0 });
  gsap.set(page.querySelectorAll('[data-frame]'), { clipPath: 'inset(0 0 0% 0)' });
}

function goTo(name) {
  if (moving || !pages[name] || name === current) return;
  navLinks.forEach((link) => link.classList.toggle('is-active', link.dataset.go === name));
  if (reduceMotion) {
    pages[current].hidden = true;
    pages[name].hidden = false;
    showAtOnce(pages[name]);
    current = name;
    return;
  }

  moving = true;
  const from = pages[current];
  const to = pages[name];
  const back = name === FIRST;
  const covered = GROW + WAVE; // when the top and bottom bands land
  const left = covered * 2; // when the last band has gone again

  // Each band keeps its origin. On the way out it slides toward the far edge while it
  // collapses, so its far edge stays put and its near edge sweeps across the screen.
  gsap.set(to, { yPercent: 0 });
  gsap.set(bands, { transformOrigin: back ? '100% 50%' : '0% 50%', scaleX: 0, xPercent: 0 });
  gsap.set(cover, { autoAlpha: 1 });

  gsap
    .timeline({
      onComplete() {
        moving = false;
      },
    })
    .to(bands, { scaleX: 1, duration: GROW, ease: EASE, delay: lag }, 0)
    .to(from, { yPercent: back ? DRIFT : -DRIFT, duration: covered, ease: 'power2.inOut' }, 0)
    .call(
      () => {
        from.hidden = true;
        to.hidden = false;
        current = name;
      },
      null,
      covered,
    )
    .to(bands, { scaleX: 0, xPercent: back ? -100 : 100, duration: GROW, ease: EASE, delay: lag }, covered)
    .add(enter(to), covered + 0.05)
    .set(cover, { autoAlpha: 0 }, left)
    .set(from, { clearProps: 'transform' }, left);
}

document.querySelectorAll('[data-go]').forEach((trigger) => {
  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    goTo(trigger.dataset.go);
  });
});

// First paint waits for the fonts so the headline masks are measured on final line breaks.
if (reduceMotion) showAtOnce(pages[FIRST]);
else document.fonts.ready.then(() => enter(pages[FIRST]));
