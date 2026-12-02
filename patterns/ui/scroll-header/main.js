/**
 * Hide-on-scroll header with a section-aware theme. Scrolling down slides the bar away and
 * scrolling up brings it back. Each section says whether it is light or dark; as a section
 * passes under the bar, the bar adopts the matching text and background colour.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SHOW_AT_TOP = 120; // px from the top within which the bar never hides
const THRESHOLD = 8; // px of travel in a new direction before the bar reacts, so a jittery wheel does not flicker it
const HIDE = 0.4; // seconds for the bar to slide away
const SHOW = 0.5; // seconds for the bar to return
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const header = document.querySelector('[data-header]');
const sections = gsap.utils.toArray('[data-header-theme]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Hide and reveal ----------
let shown = true;
function setShown(value) {
  if (value === shown) return;
  shown = value;
  gsap.to(header, {
    yPercent: value ? 0 : -100,
    duration: reduced ? 0 : value ? SHOW : HIDE,
    ease: EASE,
    overwrite: true,
  });
}

let lastY = window.scrollY;
let goingDown = false;
let turnY = lastY; // where the current direction began

ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate(self) {
    const y = self.scroll();
    const down = self.direction === 1;
    if (down !== goingDown) {
      goingDown = down;
      turnY = lastY;
    }
    lastY = y;
    header.toggleAttribute('data-at-top', y < SHOW_AT_TOP);
    setShown(y < SHOW_AT_TOP || !(goingDown && Math.abs(y - turnY) >= THRESHOLD));
  },
});

// ---------- Theme: the section under the middle of the bar decides its colours ----------
const line = () => header.offsetHeight / 2;
sections.forEach((section) => {
  ScrollTrigger.create({
    trigger: section,
    start: () => `top ${line()}px`,
    end: () => `bottom ${line()}px`,
    onToggle: (self) => {
      if (self.isActive) header.dataset.theme = section.dataset.headerTheme;
    },
  });
});
