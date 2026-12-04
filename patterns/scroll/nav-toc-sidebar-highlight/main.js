/**
 * Table-of-contents sidebar highlight: a sticky list of chapters keeps a vertical accent bar
 * that slides to whichever entry the article has reached, tweening both its y position and its
 * height to wrap the active entry, while inactive entries dim. A probe line at 42% of the
 * viewport decides the active chapter.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PROBE = 0.42; // fraction of the viewport height used as the active-chapter line
const GLIDE = 0.5; // seconds the accent bar takes to slide between entries
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const items = [...document.querySelectorAll('[data-item]')];
const chapters = [...document.querySelectorAll('[data-chapter]')];
const bar = document.querySelector('[data-bar]');

let active = -1;

function position(immediate) {
  const item = items[active];
  if (!item) return;
  const props = { y: item.offsetTop, height: item.offsetHeight };
  if (immediate) gsap.set(bar, props);
  else gsap.to(bar, { ...props, duration: GLIDE, ease: EASE });
}

function setActive(index, immediate = false) {
  if (index === active) {
    if (immediate) position(true);
    return;
  }
  active = index;
  items.forEach((el, i) => el.classList.toggle('is-active', i === index));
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
