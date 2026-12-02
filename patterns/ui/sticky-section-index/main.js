/**
 * Scrollspy index. A chapter list sits sticky beside a long article; as each chapter crosses
 * the reading line, a marker slides down the rail onto its row and the row lights up. The same
 * rows are links: choosing one scrolls the article to that chapter.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LINE = '55%'; // viewport line a chapter must cross to become the current one
const MARKER_DURATION = 0.55; // seconds for the marker to slide between rows
const MARKER_EASE = 'power3.inOut';
const JUMP_OFFSET = 24; // px of breathing room left above a chapter after choosing it
// ---------------------------------------------------------------------------------------------

const index = document.querySelector('[data-index]');
const marker = document.querySelector('[data-marker]');
const links = gsap.utils.toArray('[data-index-link]');
const chapters = links.map((link) => document.querySelector(link.getAttribute('href')));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let current = links[0];

/** Moves the marker onto a row. The marker is positioned in the index's own box, like the rows. */
function place(link, animate) {
  gsap.to(marker, {
    y: index.clientTop + link.offsetTop,
    height: link.offsetHeight,
    duration: animate && !reduced ? MARKER_DURATION : 0,
    ease: MARKER_EASE,
    overwrite: true,
  });
}

function setCurrent(link, animate) {
  current = link;
  links.forEach((item) => {
    item.classList.toggle('is-current', item === link);
    if (item === link) item.setAttribute('aria-current', 'true');
    else item.removeAttribute('aria-current');
  });
  place(link, animate);
}

links.forEach((link, i) => {
  ScrollTrigger.create({
    trigger: chapters[i],
    start: () => `top ${LINE}`,
    end: () => `bottom ${LINE}`,
    onToggle: (self) => {
      if (self.isActive) setCurrent(link, true);
    },
  });
});

setCurrent(links[0], false);
// Rows can change height or order on resize; put the marker back on the current row.
ScrollTrigger.addEventListener('refresh', () => place(current, false));

// Choosing a row scrolls the article to that chapter.
links.forEach((link, i) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const top = chapters[i].getBoundingClientRect().top + window.scrollY - JUMP_OFFSET;
    window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  });
});
