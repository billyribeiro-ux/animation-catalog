/**
 * Dot leader index reveal: a sticky editorial table of contents whose dotted leader lines draw
 * left-to-right while each folio number counts up to its page, all scrubbed by one GSAP
 * timeline across a tall scroll track.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the draw lags behind the scroll
const ROW_SPAN = 0.095; // timeline gap between successive entries (0-1 scale)
const DRAW_DURATION = 0.13; // seconds each leader takes to draw (0-1 scale)
const BASE_OPACITY = 0.5; // resting opacity of a title before its line draws
// ---------------------------------------------------------------------------------------------

const entries = [...document.querySelectorAll('[data-entry]')];
const progressLabel = document.querySelector('[data-progress]');

const progress = { drawn: 0 };

// Pre-reveal the opening entry so frame 0 establishes the dotted leader motif immediately.
const firstLeader = entries[0].querySelector('[data-leader]');
const firstName = entries[0].querySelector('.name');
const firstFolio = entries[0].querySelector('[data-folio]');
gsap.set(firstLeader, { scaleX: 1 });
gsap.set(firstName, { opacity: 1 });
firstFolio.textContent = String(Number(firstFolio.dataset.folio)).padStart(3, '0');
progressLabel.textContent = `Index 01 / ${String(entries.length).padStart(2, '0')}`;

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      progress.drawn = self.progress;
      const count = Math.max(1, Math.round(1 + self.progress * (entries.length - 1)));
      progressLabel.textContent = `Index ${String(count).padStart(2, '0')} / ${String(entries.length).padStart(2, '0')}`;
    },
  },
});

entries.slice(1).forEach((entry, index) => {
  const at = 0.02 + index * ROW_SPAN;
  const leader = entry.querySelector('[data-leader]');
  const name = entry.querySelector('.name');
  const folio = entry.querySelector('[data-folio]');
  const target = Number(folio.dataset.folio);
  const counter = { value: 0 };

  timeline
    .to(leader, { scaleX: 1, duration: DRAW_DURATION }, at)
    .to(name, { opacity: 1, duration: DRAW_DURATION }, at)
    .to(counter, {
      value: target,
      duration: DRAW_DURATION + 0.04,
      onUpdate() {
        folio.textContent = String(Math.round(counter.value)).padStart(3, '0');
      },
    }, at);
});
