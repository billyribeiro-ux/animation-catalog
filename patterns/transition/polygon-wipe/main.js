/**
 * Polygon wipe.
 *
 * The next page is clipped to a five-point polygon whose leading edge is a chevron, and the
 * chevron climbs from the bottom edge to the top. A rust panel is clipped to the same shape
 * one band higher and sits between the two pages, so a coloured band with a V-shaped edge
 * sweeps up the screen ahead of the page. Going back runs the same wipe downward with the
 * chevron inverted.
 */
import gsap from 'gsap';

// The timeline keeps wall-clock time: a dropped frame must never stretch the transition.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const WIPE = 1.1; // seconds for the chevron to travel from edge to edge
const EASE = 'power2.inOut'; // travel curve of the wipe
const DEPTH = 18; // height of the chevron's point, in percent of the viewport
const BAND = 14; // height of the coloured band that leads the page, in percent
const ARRIVE = 7; // percent the incoming page drifts into place while it is revealed
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const lead = document.querySelector('.lead');
const pages = Object.fromEntries([...document.querySelectorAll('[data-view]')].map((page) => [page.dataset.view, page]));
const navLinks = [...document.querySelectorAll('.nav [data-go]')];
const FIRST = 'tableware';
let current = FIRST;
let moving = false;

// A five-point polygon: everything below (or, going back, above) a V-shaped edge.
const shape = (edge, down) =>
  down
    ? `polygon(0% 0%, 0% ${edge}%, 50% ${edge + DEPTH}%, 100% ${edge}%, 100% 0%)`
    : `polygon(0% 100%, 0% ${edge}%, 50% ${edge - DEPTH}%, 100% ${edge}%, 100% 100%)`;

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
  const down = name === FIRST; // going back, the chevron descends instead
  const wipe = { p: 0 };
  // Both edges travel the same distance, so the band between them stays BAND wide and ends
  // exactly as the page is fully revealed.
  const travel = 100 + DEPTH + BAND;
  const apply = () => {
    const edge = down ? -DEPTH + travel * wipe.p : 100 + DEPTH - travel * wipe.p;
    to.style.clipPath = shape(edge, down);
    // The band is always the part of the screen the page has not reached yet.
    lead.style.clipPath = shape(down ? edge + BAND : edge - BAND, down);
  };

  // Outgoing page underneath, band above it, incoming page on top of the band.
  gsap.set(to, { zIndex: 3, yPercent: down ? -ARRIVE : ARRIVE });
  gsap.set(from, { zIndex: 1 });
  gsap.set(lead, { autoAlpha: 1 });
  apply();
  to.hidden = false;

  gsap
    .timeline({
      onComplete() {
        from.hidden = true;
        current = name;
        moving = false;
        gsap.set([to, from], { clearProps: 'zIndex' });
      },
    })
    .to(wipe, { p: 1, duration: WIPE, ease: EASE, onUpdate: apply }, 0)
    .to(from, { scale: 0.97, duration: WIPE, ease: EASE }, 0)
    .to(to, { yPercent: 0, duration: WIPE * 0.75, ease: 'power2.out' }, WIPE * 0.25)
    .add(enter(to), WIPE * 0.3)
    .set(lead, { autoAlpha: 0 })
    .set(to, { clearProps: 'clipPath' })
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
