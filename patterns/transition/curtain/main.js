/**
 * Curtain transition.
 *
 * A row of uneven columns rises to cover the page, holds while the destination's title is
 * read, then leaves through the top to uncover the next page. A vermilion stripe runs just
 * ahead of the ink on the way in and trails it on the way out. The title rides as one piece:
 * it is clipped to the area every column has covered, so it is carried in by the curtain and
 * wiped away by it, lagging a little behind the columns so the carry is visible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANELS = [1.3, 0.8, 1, 1.35, 0.75, 1.1]; // relative column widths, left to right
const COVER = 0.3; // seconds for one column to cover the page
const HOLD = 0.1; // seconds the page stays covered
const REVEAL = 0.38; // seconds for one column to leave
const STAGGER = 0.025; // seconds between neighbouring columns
const LEAD = 0.05; // seconds by which the accent colour runs ahead of the ink
const LAG = 22; // percent the title trails its column, which makes the carry visible
const EASE_IN = 'power4.out'; // columns arrive fast and settle softly
const EASE_OUT = 'power3.inOut'; // columns leave with a steady sweep
const DRIFT = 8; // percent the covered page slides away while hidden
const SETTLE = 1.05; // scale the incoming page starts at, easing to rest as it is uncovered
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Build the two column layers from the width table.
const curtain = document.querySelector('.curtain');
const ride = curtain.querySelector('.ride');
const rideBlock = curtain.querySelector('.ride__block');
const rideRule = curtain.querySelector('.ride__rule');
const accentLayer = document.createElement('div');
const inkLayer = document.createElement('div');
accentLayer.className = 'curtain__layer curtain__layer--accent';
inkLayer.className = 'curtain__layer curtain__layer--ink';
PANELS.forEach((width) => {
  const stripe = document.createElement('i');
  stripe.style.flexGrow = width;
  accentLayer.appendChild(stripe);
  inkLayer.appendChild(stripe.cloneNode());
});
curtain.prepend(inkLayer, accentLayer);

const stripes = [...accentLayer.children];
const columns = [...inkLayer.children];

// The title may only show where every column is already on top of it, so its clip is the
// overlap of all six column boxes.
const clipToOverlap = () => {
  let top = 0;
  let bottom = 100;
  columns.forEach((column) => {
    const y = gsap.getProperty(column, 'yPercent');
    top = Math.max(top, y);
    bottom = Math.min(bottom, 100 + y);
  });
  ride.style.clipPath = `inset(${top}% 0 ${100 - bottom}% 0)`;
};

// Pages and the title each one rides in on.
const pages = Object.fromEntries([...document.querySelectorAll('[data-view]')].map((page) => [page.dataset.view, page]));
const order = ['work', 'studio'];
const navLinks = [...document.querySelectorAll('.nav [data-go]')];
const chapterLinks = [...curtain.querySelectorAll('[data-ride-chapter]')];
const RIDE = {
  work: {
    index: '01',
    note: 'Selected work · 2019–2026',
    title: 'Selected <em>Work</em>',
    meta: '34 pieces',
  },
  studio: {
    index: '02',
    note: 'The studio · Copenhagen K',
    title: 'The <em>Studio</em>',
    meta: 'Est. 2014',
  },
};

let current = 'work';
let moving = false;

// While the intro attribute is present the first page's content is held back by CSS. It is
// removed when the first entrance ends, after which every page is simply visible.
const finishIntro = () => delete document.documentElement.dataset.intro;

// First visit only: picture unclipped from the top, headline lines rising from their masks,
// the rest following a beat later. A curtain reveal needs no entrance of its own.
function enter(page) {
  const frame = page.querySelector('[data-frame]');
  return gsap
    .timeline()
    .fromTo(frame, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.1, ease: 'power3.inOut' }, 0)
    .fromTo(frame.querySelector('img'), { scale: 1.26 }, { scale: 1, duration: 1.5, ease: 'power3.out' }, 0)
    .fromTo(
      page.querySelectorAll('[data-line]'),
      { yPercent: 115, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 1.1, ease: 'power4.out', stagger: 0.09 },
      0.05,
    )
    .fromTo(
      page.querySelectorAll('[data-in]'),
      { y: 26, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', stagger: 0.06 },
      0.2,
    );
}

function goTo(name) {
  if (moving || !pages[name] || name === current) return;
  const from = pages[current];
  const to = pages[name];

  navLinks.forEach((link) => link.classList.toggle('is-active', link.dataset.go === name));
  chapterLinks.forEach((link) => link.classList.toggle('is-active', link.dataset.rideChapter === name));
  ride.querySelector('[data-ride-index]').textContent = RIDE[name].index;
  ride.querySelector('[data-ride-note]').textContent = RIDE[name].note;
  ride.querySelector('[data-ride-title]').innerHTML = RIDE[name].title;
  ride.querySelector('[data-ride-meta]').textContent = RIDE[name].meta;

  if (reduceMotion) {
    from.hidden = true;
    to.hidden = false;
    current = name;
    return;
  }

  moving = true;
  // Forward travels upward (rises in, leaves through the top); back drops the other way.
  const direction = order.indexOf(name) > order.indexOf(current) ? 1 : -1;
  const wave = { each: STAGGER, from: direction > 0 ? 'start' : 'end' };

  // The curtain is fully in place when the last column of the wave lands.
  const covered = LEAD + STAGGER * (PANELS.length - 1) + COVER;
  const leaving = covered + HOLD;

  gsap.set([stripes, columns], { visibility: 'visible', yPercent: 101 * direction });
  gsap.set(ride, { autoAlpha: 1 });
  gsap.set(rideBlock, { yPercent: LAG * 0.6 * direction });
  gsap.set(rideRule, { scaleX: 0 });
  clipToOverlap();

  gsap
    .timeline({
      onUpdate: clipToOverlap,
      onComplete() {
        moving = false;
      },
    })
    // Cover. The accent runs ahead, so a coloured edge leads every column.
    .to(stripes, { yPercent: 0, duration: COVER, ease: EASE_IN, stagger: wave }, 0)
    .to(columns, { yPercent: 0, duration: COVER, ease: EASE_IN, stagger: wave }, LEAD)
    .to(from, { yPercent: -DRIFT * direction, scale: 0.965, duration: covered, ease: 'power2.inOut' }, 0)
    // The title trails the columns and settles once they are all in place.
    .to(rideBlock, { yPercent: 0, duration: covered, ease: 'power3.out' }, LEAD + STAGGER * 2)
    // Swap pages only once fully covered. The next page waits slightly enlarged.
    .call(
      () => {
        from.hidden = true;
        to.hidden = false;
        gsap.set(to, { scale: SETTLE, yPercent: 2 * direction });
        current = name;
      },
      null,
      covered,
    )
    .fromTo(rideRule, { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'power3.out' }, covered)
    // Leave. The title lags, so the departing columns wipe it away, and the page settles
    // to rest as it is uncovered.
    .to(rideBlock, { yPercent: LAG * direction, duration: REVEAL * 0.9, ease: 'power3.in' }, leaving)
    .to(columns, { yPercent: -101 * direction, duration: REVEAL, ease: EASE_OUT, stagger: wave }, leaving)
    .to(stripes, { yPercent: -101 * direction, duration: REVEAL, ease: EASE_OUT, stagger: wave }, leaving + LEAD)
    .to(to, { scale: 1, yPercent: 0, duration: REVEAL * 1.25, ease: 'power3.out' }, leaving)
    .set([stripes, columns], { visibility: 'hidden' })
    .set(ride, { autoAlpha: 0 })
    .set([from, to], { clearProps: 'transform' });
}

document.querySelectorAll('[data-go]').forEach((trigger) => {
  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    goTo(trigger.dataset.go);
  });
});

// First paint waits for the fonts so the headline masks are measured on final line breaks.
if (reduceMotion) finishIntro();
else document.fonts.ready.then(() => enter(pages.work).eventCallback('onComplete', finishIntro));
