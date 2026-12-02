/**
 * Colour swap. Each chapter carries its own background colour. The page background is blended
 * from one chapter's colour to the next while the incoming chapter's top edge travels through a
 * band of the viewport, so the change is locked to the scroll position and plays backwards when
 * the reader scrolls up. Text keeps the ink of its own chapter and sits outside that band, so it
 * only becomes prominent once its colour has arrived.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START = 'top 70%'; // the blend begins when the next chapter's top reaches this line
const END = 'top 30%'; // ...and is complete when it reaches this one
// ---------------------------------------------------------------------------------------------

const chapters = gsap.utils.toArray('[data-tone]');
const swatches = gsap.utils.toArray('.swatches button');
const count = document.querySelector('[data-count]');
const name = document.querySelector('[data-name]');
// How far each chapter is through its blend, 0 to 1.
const progress = chapters.map(() => 0);

const paint = () => {
  // The first chapter is the starting colour; only the later ones carry a blend.
  const next = progress.findIndex((value, index) => index > 0 && value < 1);
  const from = next === -1 ? chapters.length - 1 : next - 1;
  const to = next === -1 ? from : next;
  const blend = next === -1 ? 1 : progress[next];
  gsap.set(document.body, { backgroundColor: gsap.utils.interpolate(chapters[from].dataset.bg, chapters[to].dataset.bg)(blend) });
  const current = blend < 0.5 ? from : to;
  swatches.forEach((swatch, index) => swatch.classList.toggle('is-active', index === current));
  count.textContent = String(current + 1).padStart(2, '0');
  name.textContent = chapters[current].dataset.name;
};

chapters.forEach((chapter, index) => {
  if (!index) return;
  ScrollTrigger.create({
    trigger: chapter,
    start: START,
    end: END,
    onUpdate(self) {
      progress[index] = self.progress;
      paint();
    },
  });
});
ScrollTrigger.addEventListener('refresh', paint);
paint();

swatches.forEach((swatch, index) =>
  swatch.addEventListener('click', () => chapters[index].scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })),
);
