/**
 * Display headline lines sliding out of clipped baselines, scrubbed to scroll: each line
 * rises through its overflow-hidden row in sequence, fully reversible. The first line is
 * already up at the top of the page so the specimen never opens empty, and a counter tracks
 * how many lines have surfaced.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the lines lag behind the scroll
const STEP = 0.22; // timeline offset between successive lines
const RISE = 0.14; // duration of one line's slide
const FIRST_AT = 0.04; // when the second line starts (the first is already up)
// ---------------------------------------------------------------------------------------------

const lines = gsap.utils.toArray('[data-line]');
const nums = gsap.utils.toArray('[data-num]');
const count = document.querySelector('[data-count]');
const bar = document.querySelector('[data-bar]');

// Starting state lives outside the timeline so the first frame never shows a half-set page.
gsap.set(lines[0], { yPercent: 0 });
gsap.set(lines.slice(1), { yPercent: 118 });
gsap.set(nums[0], { opacity: 1 });
gsap.set(nums.slice(1), { opacity: 0 });

const timeline = gsap.timeline({
  defaults: { ease: 'power3.out' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      let shown = 1;
      for (let i = 1; i < lines.length; i++) {
        if (p >= FIRST_AT + (i - 1) * STEP) shown = i + 1;
      }
      count.textContent = String(shown).padStart(2, '0');
      gsap.set(bar, { scaleX: p });
    },
  },
});

for (let i = 1; i < lines.length; i++) {
  const at = FIRST_AT + (i - 1) * STEP;
  timeline.to(lines[i], { yPercent: 0, duration: RISE }, at);
  timeline.to(nums[i], { opacity: 1, duration: 0.08, ease: 'none' }, at - 0.02);
}
