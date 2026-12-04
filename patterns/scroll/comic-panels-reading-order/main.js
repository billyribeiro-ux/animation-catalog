/**
 * Comic panels reading order.
 *
 * A pinned comic page keeps every panel visible while scroll advances the reading order:
 * the current panel is spotlighted (the others dim and desaturate), lifts and zooms
 * slightly, its number badge turns red, and the caption strip and progress dots follow.
 * One scrubbed ScrollTrigger picks the active panel; CSS transitions settle the frames.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the spotlight lags behind the scroll
const PANEL_COUNT = 6; // panels, in reading order
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.track');
const panels = [...document.querySelectorAll('[data-panel]')];
const dots = [...document.querySelectorAll('[data-dots] i')];
const counter = document.querySelector('[data-counter]');
const caption = document.querySelector('[data-caption]');

let active = -1;

function setActive(index) {
  if (index === active) return;
  active = index;
  panels.forEach((panel, i) => panel.classList.toggle('is-active', i === index));
  dots.forEach((dot, i) => {
    dot.classList.toggle('is-on', i < index);
    dot.classList.toggle('is-now', i === index);
  });
  counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(PANEL_COUNT).padStart(2, '0')}`;
  caption.textContent = panels[index].querySelector('.caption').textContent;
}

setActive(0);

gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const index = Math.min(PANEL_COUNT - 1, Math.floor(self.progress * PANEL_COUNT));
      setActive(index);
    },
  },
});
