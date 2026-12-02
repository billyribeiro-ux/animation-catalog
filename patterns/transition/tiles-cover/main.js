/**
 * Tiles cover.
 *
 * A grid of squares covers the page in a diagonal wave that starts in one corner, holds a
 * beat with the gallery's mark, and leaves in a second wave that starts in the opposite
 * corner. The two corners give the transition its direction: it reads as one diagonal sweep
 * passing through the page.
 */
import gsap from 'gsap';

// The timeline keeps wall-clock time: a dropped frame must never stretch the transition.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const COLUMNS = 8; // tiles across
const ROWS = 5; // tiles down
const ACCENT_EVERY = 4; // every nth diagonal (row + column) takes the accent colour; 0 for none
const COVER = 0.65; // seconds for one tile to fill its cell
const STAGGER_IN = 0.075; // seconds per diagonal step on the way in
const HOLD = 0.2; // seconds the screen stays covered
const REVEAL = 0.5; // seconds for one tile to empty
const STAGGER_OUT = 0.045; // seconds per diagonal step on the way out
const EASE = 'power3.inOut'; // fill and empty curve
const MARK_IN = 0.55; // seconds before the last tile lands that the mark starts to fade in
const MARK_OUT = 0.24; // seconds the mark takes to leave, ending as the first tile opens
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const cover = document.querySelector('.cover');
const mark = cover.querySelector('.mark');
const rideNote = cover.querySelector('[data-ride-note]');
const grid = cover.querySelector('.tiles');
const tiles = [];
for (let row = 0; row < ROWS; row++) {
  for (let column = 0; column < COLUMNS; column++) {
    const tile = document.createElement('i');
    if (ACCENT_EVERY && (row + column) % ACCENT_EVERY === 0) tile.className = 'is-hot';
    grid.appendChild(tile);
    tiles.push(tile);
  }
}
const steps = ROWS - 1 + COLUMNS - 1; // diagonal steps between opposite corners
// Distance of a tile from the entry corner, counted in diagonal steps.
const step = (index) => Math.floor(index / COLUMNS) + (index % COLUMNS);

const pages = Object.fromEntries([...document.querySelectorAll('[data-view]')].map((page) => [page.dataset.view, page]));
const navLinks = [...document.querySelectorAll('.nav [data-go]')];
const RIDE = { exhibitions: 'Spring exhibitions', visit: 'Plan your visit' };
const FIRST = 'exhibitions';
let current = FIRST;
let moving = false;

// Content of a page entering: picture unclipped from the top, headline lines rising from
// their masks, the rest following a beat later.
function enter(page) {
  const frame = page.querySelector('[data-frame]');
  return gsap
    .timeline()
    .fromTo(frame, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.1, ease: 'power3.inOut' }, 0)
    .fromTo(frame.querySelector('img'), { scale: 1.24 }, { scale: 1, duration: 1.5, ease: 'power3.out' }, 0)
    .fromTo(
      page.querySelectorAll('[data-line]'),
      { yPercent: 110, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 1, ease: 'power4.out', stagger: 0.09 },
      0.02,
    )
    .fromTo(
      page.querySelectorAll('[data-in]'),
      { y: 22, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', stagger: 0.05 },
      0.18,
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
  const covered = COVER + STAGGER_IN * steps; // when the far corner fills
  const leaving = covered + HOLD;
  // The cover starts in one corner and leaves from the opposite one.
  const inFrom = (index) => (back ? steps - step(index) : step(index)) * STAGGER_IN;
  const outFrom = (index) => (back ? step(index) : steps - step(index)) * STAGGER_OUT;

  rideNote.textContent = RIDE[name];
  gsap.set(to, { scale: 1 });
  gsap.set(tiles, { scale: 0 });
  gsap.set(cover, { autoAlpha: 1 });

  gsap
    .timeline({
      onComplete() {
        moving = false;
      },
    })
    .to(tiles, { scale: 1, duration: COVER, ease: EASE, delay: inFrom }, 0)
    .to(from, { scale: 0.96, duration: covered, ease: 'power2.inOut' }, 0)
    // The mark fades in as the last tiles close and leaves before the first ones open.
    .fromTo(mark, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out' }, covered - MARK_IN)
    .call(
      () => {
        from.hidden = true;
        to.hidden = false;
        current = name;
      },
      null,
      covered,
    )
    .to(mark, { autoAlpha: 0, y: -12, duration: MARK_OUT, ease: 'power2.in' }, leaving - MARK_OUT)
    .to(tiles, { scale: 0, duration: REVEAL, ease: EASE, delay: outFrom }, leaving)
    .add(enter(to), leaving + 0.1)
    .set(cover, { autoAlpha: 0 }, leaving + REVEAL + STAGGER_OUT * steps)
    .set(from, { clearProps: 'transform' });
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
