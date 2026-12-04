/**
 * Pagination with a gliding active pill. The accent badge is one absolutely positioned
 * element that sits behind the numbers (it is the first child, so later siblings paint
 * over it) and tweens its x and width to whichever page button is selected, while the
 * number colours into the pill and the old one fades back to ink. Arrows step by one page
 * and disable at the ends.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 1.7; // seconds the badge takes to travel between pages
const EASE = 'power3.inOut'; // curve of the glide
// ---------------------------------------------------------------------------------------------

const nav = document.querySelector('[data-pagination]');
const badge = document.querySelector('[data-badge]');
const pages = [...nav.querySelectorAll('.page')];
const arrows = [...nav.querySelectorAll('[data-dir]')];

let current = 0; // index into pages

function parkOn(index, animate = true) {
  current = index;
  pages.forEach((page, i) => page.classList.toggle('active', i === index));
  arrows[0].disabled = index === 0;
  arrows[1].disabled = index === pages.length - 1;
  gsap.to(badge, {
    x: pages[index].offsetLeft,
    width: pages[index].offsetWidth,
    duration: animate ? GLIDE : 0,
    ease: EASE,
    overwrite: 'auto',
  });
}

pages.forEach((page, index) => {
  page.addEventListener('click', () => parkOn(index));
});

arrows.forEach((arrow) => {
  arrow.addEventListener('click', () => {
    parkOn(Math.min(pages.length - 1, Math.max(0, current + Number(arrow.dataset.dir))));
  });
});

window.addEventListener('resize', () => parkOn(current, false));

parkOn(0, false);
