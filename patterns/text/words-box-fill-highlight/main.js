/**
 * Box fill highlight: a coloured box fills behind each keyword from left to right, one
 * keyword after another. A single scrubbed timeline drives every box while the section is
 * pinned, so scroll position maps directly to how many marks are inked. Each box sits
 * behind its word via a negative z-index inside the keyword's own stacking context.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the fills lag behind the scroll
const FILL_STEP = 0.15; // timeline distance between two keyword fills
const FILL_DURATION = 0.12; // timeline length of one fill
const FIRST_AT = 0.05; // where the first fill starts on the 0-1 timeline
const PIN_LENGTH = 2400; // px of scroll the pinned sequence spans
// ---------------------------------------------------------------------------------------------

const boxes = [...document.querySelectorAll('.zbox')];
const count = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: FILL_DURATION },
  scrollTrigger: {
    trigger: '.board',
    start: 'top top',
    end: '+=' + PIN_LENGTH,
    pin: true,
    scrub: SCRUB,
    onUpdate(self) {
      const done = Math.round(self.progress * boxes.length);
      count.textContent = `${String(done).padStart(2, '0')} / ${boxes.length} marks`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

boxes.forEach((box, i) => {
  timeline.fromTo(box, { scaleX: 0 }, { scaleX: 1 }, FIRST_AT + i * FILL_STEP);
});
