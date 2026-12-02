/**
 * Redacted Bar Unmask.
 * Solid black redaction bars slide horizontally off each stacked statement line in staggered
 * scroll beats to unmask the full declassified copy line by line.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the redaction bars smooth behind the scroll position
const BAR_DURATION = 0.42; // fraction of the 0..1 scroll timeline each bar takes to slide clear
const STAGGER_STEP = 0.19; // offset between consecutive lines starting their horizontal slide
const EASE = 'power2.inOut'; // horizontal slide curve for each black redaction bar
// ---------------------------------------------------------------------------------------------

const bars = [...document.querySelectorAll('[data-bar]')];
const stamp = document.querySelector('[data-stamp]');
const statusEl = document.querySelector('[data-lines-status]');
const progressEl = document.querySelector('[data-progress]');

// Hold initial covered state outside the timeline so scroll 0 renders every bar cleanly closed.
gsap.set(bars, { xPercent: 0 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      progressEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
      const revealed = bars.filter((_, idx) => p >= idx * STAGGER_STEP + BAR_DURATION * 0.65).length;
      statusEl.textContent = `${revealed} / ${bars.length} Lines Unmasked`;
      if (revealed === bars.length) {
        stamp.textContent = 'Declassified';
        stamp.style.borderColor = '#1c6b43';
        stamp.style.color = '#1c6b43';
      } else if (revealed > 0) {
        stamp.textContent = 'Unmasking';
        stamp.style.borderColor = '#9b5c14';
        stamp.style.color = '#9b5c14';
      } else {
        stamp.textContent = 'Classified';
        stamp.style.borderColor = '#b52b1d';
        stamp.style.color = '#b52b1d';
      }
    },
  },
});

bars.forEach((bar, index) => {
  const start = index * STAGGER_STEP;
  timeline.to(bar, { xPercent: 104, duration: BAR_DURATION, ease: EASE }, start);
});
