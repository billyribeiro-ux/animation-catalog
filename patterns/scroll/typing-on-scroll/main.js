/**
 * Typing on scroll. The passage is measured once into character counts per block; a scrubbed
 * tween walks a single character index from 0 to the total, and every tick slices each block's
 * text to that index. A transparent ghost of the full text holds the layout so the sheet never
 * reflows, and the caret sits at the end of whichever block is being typed.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the typing lags behind the scroll
const START = 0.04; // share of the track before the first character appears
const END = 0.9; // share of the track at which the last character is down
const STAMP = 0.93; // share of the track at which the stamp lands
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('.sheet');
const countOut = document.querySelector('[data-count]');
const totalOut = document.querySelector('[data-total]');
const fill = document.querySelector('[data-fill]');

const caret = document.createElement('i');
caret.className = 'caret';

// Each typed block is split into a ghost that keeps the layout and an overlay that is sliced.
let offset = 0;
const blocks = [...document.querySelectorAll('[data-type]')].map((element) => {
  const text = element.textContent.replace(/\s+/g, ' ').trim();
  const ghost = document.createElement('span');
  ghost.className = 'ghost';
  ghost.textContent = text;
  const typed = document.createElement('span');
  typed.className = 'typed';
  typed.setAttribute('aria-hidden', 'true');
  const node = document.createTextNode('');
  typed.append(node, caret.cloneNode());
  element.replaceChildren(ghost, typed);
  const block = { element, text, node, start: offset };
  offset += text.length;
  return block;
});
const TOTAL = offset;
totalOut.textContent = String(TOTAL).padStart(3, '0');

function render(count) {
  let active = blocks.findIndex((block) => count < block.start + block.text.length);
  if (active < 0) active = blocks.length - 1;
  blocks.forEach((block, index) => {
    const local = gsap.utils.clamp(0, block.text.length, count - block.start);
    block.node.nodeValue = block.text.slice(0, Math.round(local));
    block.element.classList.toggle('is-active', index === active);
  });
  sheet.classList.toggle('is-done', count >= TOTAL);
  countOut.textContent = String(Math.round(count)).padStart(3, '0');
  fill.style.transform = `scaleX(${Math.min(1, count / TOTAL)})`;
}

const state = { count: 0 };
render(0);

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  render(TOTAL);
  gsap.set('[data-stamp]', { autoAlpha: 1 });
} else {
  gsap.set('[data-stamp]', { rotate: -7 });
  const timeline = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });
  timeline.to(state, { count: TOTAL, duration: END - START, onUpdate: () => render(state.count) }, START);
  timeline.fromTo(
    '[data-stamp]',
    { autoAlpha: 0, scale: 1.5 },
    { autoAlpha: 1, scale: 1, duration: 1 - STAMP, ease: 'power2.out' },
    STAMP,
  );
}
