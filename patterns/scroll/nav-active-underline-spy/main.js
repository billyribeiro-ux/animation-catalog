/**
 * Scroll-spy underline: a single probe line (38% down the viewport) decides which chapter is
 * active. The accent underline glides horizontally under that chapter's nav link, the other
 * links dim, and a small readout counts the chapter — the classic "magic line" scroll spy.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PROBE = 0.38; // fraction of the viewport height used as the active-section line
const GLIDE = 0.55; // seconds the underline takes to glide between links
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const navLinks = [...document.querySelectorAll('[data-link]')];
const chapters = [...document.querySelectorAll('[data-chapter]')];
const indicator = document.querySelector('[data-indicator]');
const readout = document.querySelector('[data-readout]');

let active = -1;

function position(immediate) {
  const link = navLinks[active];
  if (!link) return;
  const props = { x: link.offsetLeft, width: link.offsetWidth };
  if (immediate) gsap.set(indicator, props);
  else gsap.to(indicator, { ...props, duration: GLIDE, ease: EASE });
}

function setActive(index, immediate = false) {
  if (index === active) {
    if (immediate) position(true);
    return;
  }
  active = index;
  navLinks.forEach((el, i) => el.classList.toggle('is-active', i === index));
  readout.textContent = `${String(index + 1).padStart(2, '0')} / ${String(navLinks.length).padStart(2, '0')}`;
  position(immediate);
}

function update() {
  const line = window.scrollY + window.innerHeight * PROBE;
  let index = 0;
  chapters.forEach((section, i) => {
    if (section.offsetTop <= line) index = i;
  });
  setActive(index);
}

setActive(0, true);
update();
ScrollTrigger.create({ start: 0, end: 'max', onUpdate: update });
window.addEventListener('resize', update);
document.fonts.ready.then(() => position(true));
