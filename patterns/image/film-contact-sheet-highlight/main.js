/**
 * Film contact sheet highlight.
 *
 * A 3x3 analog contact sheet steps a warm loupe highlight and grease-pencil crop frame
 * from cell to cell as the page scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LOUPE_PAD = 6; // px padding around the active contact-sheet frame
const MOVE_DURATION = 0.28; // seconds for the loupe frame to snap to the next cell
// ---------------------------------------------------------------------------------------------

const cells = [...document.querySelectorAll('[data-cell]')];
const loupe = document.querySelector('[data-loupe]');
const frameOut = document.querySelector('[data-frame]');

let activeIndex = -1;

function selectFrame(index, instant = false) {
  const clamped = Math.max(0, Math.min(cells.length - 1, index));
  if (clamped === activeIndex && !instant) return;
  activeIndex = clamped;

  cells.forEach((cell, i) => cell.classList.toggle('active', i === clamped));
  frameOut.textContent = `${String(clamped + 1).padStart(2, '0')}A / 09A`;

  const target = cells[clamped];
  const vars = {
    x: target.offsetLeft - LOUPE_PAD,
    y: target.offsetTop - LOUPE_PAD,
    width: target.offsetWidth + LOUPE_PAD * 2,
    height: target.offsetHeight + LOUPE_PAD * 2,
  };

  if (instant) {
    gsap.set(loupe, vars);
  } else {
    gsap.to(loupe, { ...vars, duration: MOVE_DURATION, ease: 'power3.out', overwrite: true });
  }
}

selectFrame(0, true);
window.addEventListener('resize', () => selectFrame(activeIndex, true));

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    const idx = Math.min(cells.length - 1, Math.floor(self.progress * cells.length));
    selectFrame(idx);
  },
});
