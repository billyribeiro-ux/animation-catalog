/**
 * Slices.
 *
 * Each page's picture is built from nine vertical slices that share one background, offset
 * so they line up into a single photograph. A transition slides the destination's slices in
 * from alternating edges, one after another from left to right, so the picture arrives as a
 * wave of strips closing over the old page, which recedes underneath. Because the slices are
 * the page's own image there is nothing to swap when they land.
 */
import gsap from 'gsap';

// The timeline keeps wall-clock time: a dropped frame must never stretch the transition.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const SLICES = 9; // vertical strips per picture
const IMAGE = { width: 1600, height: 1000 }; // pixel size of the source photographs
const SLIDE = 1.15; // seconds for one slice to travel its full height
const STAGGER = 0.1; // seconds between neighbouring slices, running left to right
const EASE = 'power3.inOut'; // travel curve of each slice
const RECEDE = 1.08; // scale the covered page grows to while it is hidden
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const pages = Object.fromEntries([...document.querySelectorAll('[data-view]')].map((page) => [page.dataset.view, page]));
const navLinks = [...document.querySelectorAll('.nav [data-go]')];
const issue = document.querySelector('[data-issue]');
const ISSUE = { north: '14', desert: '15' };
const FIRST = 'north';
let current = FIRST;
let moving = false;

Object.values(pages).forEach((page) => {
  const layer = page.querySelector('.slices');
  page.slices = [];
  for (let index = 0; index < SLICES; index++) {
    const slice = document.createElement('i');
    slice.style.backgroundImage = `url("${page.dataset.image}")`;
    layer.appendChild(slice);
    page.slices.push(slice);
  }
});

// Cover-fit the shared background so the joined slices match a full-bleed object-fit: cover.
function fit() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const scale = Math.max(width / IMAGE.width, height / IMAGE.height);
  const backgroundWidth = IMAGE.width * scale;
  const backgroundHeight = IMAGE.height * scale;
  Object.values(pages).forEach((page) =>
    page.slices.forEach((slice, index) => {
      const left = (index * width) / SLICES;
      slice.style.left = `${left}px`;
      slice.style.width = `${width / SLICES + 1}px`;
      slice.style.backgroundSize = `${backgroundWidth}px ${backgroundHeight}px`;
      slice.style.backgroundPosition = `${(width - backgroundWidth) / 2 - left}px ${(height - backgroundHeight) / 2}px`;
    }),
  );
}
fit();
window.addEventListener('resize', fit);

// Content of a page entering: headline lines rising from their masks, the rest following.
function enter(page) {
  return gsap
    .timeline()
    .fromTo(
      page.querySelectorAll('[data-line]'),
      { yPercent: 110, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 1.1, ease: 'power4.out', stagger: 0.09 },
      0,
    )
    .fromTo(
      page.querySelectorAll('[data-in]'),
      { y: 22, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', stagger: 0.06 },
      0.16,
    );
}

function showAtOnce(page) {
  gsap.set(page.querySelectorAll('[data-in], [data-line], .shade'), { autoAlpha: 1, y: 0, yPercent: 0 });
}

// Slide a page's picture in from its edges; neighbouring strips come from opposite sides.
function arrive(page, from) {
  const wave = SLIDE + STAGGER * (SLICES - 1);
  page.slices.forEach((slice, index) => gsap.set(slice, { yPercent: index % 2 ? 104 : -104 }));
  return gsap
    .timeline()
    .fromTo(page.querySelector('.shade'), { autoAlpha: 0 }, { autoAlpha: 1, duration: SLIDE * 0.7, ease: 'power2.out' }, 0)
    .to(page.slices, { yPercent: 0, duration: SLIDE, ease: EASE, stagger: { each: STAGGER, from } }, 0)
    .add(enter(page), wave * 0.7);
}

function goTo(name) {
  if (moving || !pages[name] || name === current) return;
  navLinks.forEach((link) => link.classList.toggle('is-active', link.dataset.go === name));
  issue.textContent = ISSUE[name];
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
  gsap.set(to, { scale: 1, zIndex: 2 });
  gsap.set(from, { zIndex: 1 });
  to.hidden = false;

  gsap
    .timeline({
      onComplete() {
        from.hidden = true;
        current = name;
        moving = false;
      },
    })
    .to(from, { scale: RECEDE, duration: 2, ease: 'power2.out' }, 0)
    .add(arrive(to, name === FIRST ? 'end' : 'start'), 0);
}

document.querySelectorAll('[data-go]').forEach((trigger) => {
  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    goTo(trigger.dataset.go);
  });
});

// First paint waits for the fonts so the headline masks are measured on final line breaks.
if (reduceMotion) showAtOnce(pages[FIRST]);
else document.fonts.ready.then(() => arrive(pages[FIRST], 'start'));
