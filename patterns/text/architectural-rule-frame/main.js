/**
 * Architectural rule frame: perimeter hairline rules draw sequentially around a Swiss
 * typographic enclosure while interior datum dividers trace across and the centered headline
 * and supporting copy fade cleanly into alignment.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the architectural draw lags behind scroll
const INITIAL_STUB = 0.08; // starting fraction of each outer hairline rule at scroll 0
const RULE_SPAN = 0.52; // timeline duration for each perimeter rule draw
const COPY_OFFSET_Y = 20; // vertical travel in px as headline lines settle into place
// ---------------------------------------------------------------------------------------------

const topRule = document.querySelector('[data-rule="top"]');
const rightRule = document.querySelector('[data-rule="right"]');
const bottomRule = document.querySelector('[data-rule="bottom"]');
const leftRule = document.querySelector('[data-rule="left"]');
const datumTop = document.querySelector('[data-datum="top"]');
const datumBottom = document.querySelector('[data-datum="bottom"]');
const lines = gsap.utils.toArray('[data-line]');
const fades = gsap.utils.toArray('[data-fade]');
const readout = document.querySelector('[data-readout]');

gsap.set([topRule, bottomRule], { scaleX: INITIAL_STUB });
gsap.set([rightRule, leftRule], { scaleY: INITIAL_STUB });
gsap.set([datumTop, datumBottom], { scaleX: 0 });
gsap.set(lines, { opacity: 0.14, y: COPY_OFFSET_Y });
gsap.set(fades, { opacity: 0, y: 12 });

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `FRAME ${String(Math.round(self.progress * 100)).padStart(2, '0')}%`;
    },
  },
});

timeline
  .to([topRule, bottomRule], { scaleX: 1, duration: RULE_SPAN, ease: 'power2.inOut' }, 0)
  .to([rightRule, leftRule], { scaleY: 1, duration: RULE_SPAN, ease: 'power2.inOut' }, 0.22)
  .to([datumTop, datumBottom], { scaleX: 1, duration: 0.38, ease: 'power2.out' }, 0.38)
  .to(
    lines,
    { opacity: 1, y: 0, duration: 0.46, stagger: 0.09, ease: 'power3.out' },
    0.26,
  )
  .to(
    fades,
    { opacity: 1, y: 0, duration: 0.36, stagger: 0.06, ease: 'power2.out' },
    0.6,
  );
