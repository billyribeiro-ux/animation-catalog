/**
 * Filmstrip perforations. A vertical strip of film frames sits in a projector gate; the
 * scroll position picks the frame, and a short eased tween advances the strip by exactly one
 * cell (perforations and all) whenever the target frame changes, so scrolling reads as a
 * projector stepping frame by frame. The side console tracks frame number, outtake title and
 * a tick ledger.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TWEEN = 0.45; // seconds a one-frame advance takes
const HOLES_PER_CELL = 13; // perforations per cell; the step is normalised so rows align
const FRAMES = [
  'Dust devil',
  'Water tower',
  'Motel neon',
  'Ridge at dusk',
  'Gas lamps',
  'Salt flat',
  'Last light',
];
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('.strip');
const cells = gsap.utils.toArray('.cell');
const frameLabel = document.querySelector('[data-frame]');
const titleLabel = document.querySelector('[data-title]');
const ticks = gsap.utils.toArray('.ticks i');

// One cell equals one gate height, so exactly one frame is on screen per step. The hole
// spacing is derived from the cell so the perforation rows meet seamlessly.
const step = () => cells[0].offsetHeight;
const layoutHoles = () => {
  strip.style.setProperty('--hole-step', `${(step() / HOLES_PER_CELL).toFixed(2)}px`);
};
layoutHoles();
window.addEventListener('resize', layoutHoles);

let current = 0;
ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    const index = Math.max(0, Math.min(FRAMES.length - 1, Math.round(self.progress * (FRAMES.length - 1))));
    if (index === current) return;
    current = index;
    gsap.to(strip, { y: () => -index * step(), duration: TWEEN, ease: 'power3.out', overwrite: true });
    frameLabel.textContent = String(index + 1).padStart(2, '0');
    titleLabel.textContent = FRAMES[index];
    ticks.forEach((tick, i) => tick.classList.toggle('on', i <= index));
  },
});
