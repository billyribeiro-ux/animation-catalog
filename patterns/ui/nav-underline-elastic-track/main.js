/**
 * Elastic nav underline. A crisp accent bar sits on the nav's bottom border under the active
 * link. Moving to a new link happens in two beats: the bar first stretches so its ends span
 * both the old and the new link across the gap between them, then contracts into the new
 * link's width. Reading the bar's own x/width as the "from" keeps the move interruptible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRETCH_TIME = 0.85; // seconds to stretch across the gap
const SETTLE_TIME = 0.85; // seconds to contract into the new link
const STRETCH_EASE = 'power2.inOut';
const SETTLE_EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-links]');
const bar = document.querySelector('[data-underline]');
const links = [...track.querySelectorAll('[data-sec]')];
let current = track.querySelector('.is-active') || links[0];
let tl = null;

function place(link) {
  gsap.set(bar, { x: link.offsetLeft, width: link.offsetWidth });
}

links.forEach((link) =>
  link.addEventListener('click', (event) => {
    event.preventDefault();
    if (link === current) return;
    current = link;
    links.forEach((a) => a.classList.toggle('is-active', a === link));

    const fromX = gsap.getProperty(bar, 'x');
    const fromW = gsap.getProperty(bar, 'width');
    const toX = link.offsetLeft;
    const toW = link.offsetWidth;
    const left = Math.min(fromX, toX);
    const right = Math.max(fromX + fromW, toX + toW);

    tl?.kill();
    tl = gsap
      .timeline()
      .to(bar, { x: left, width: right - left, duration: STRETCH_TIME, ease: STRETCH_EASE })
      .to(bar, { x: toX, width: toW, duration: SETTLE_TIME, ease: SETTLE_EASE });
  })
);

window.addEventListener('resize', () => {
  tl?.kill();
  place(current);
});

document.fonts.ready.then(() => place(current));
