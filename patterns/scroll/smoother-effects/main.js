/**
 * ScrollSmoother with effects on. The page lives inside a transformed content element that
 * eases after the native scroll. Elements tagged data-speed travel slower or faster than the
 * page (an image at "auto" drifts inside its clipped frame by exactly as much as it can
 * without showing a gap), and elements tagged data-lag trail behind and settle on a delay.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 1.2; // seconds the content lags behind the native scroll
// Speeds and lags live in the markup: data-speed="0.85" travels slower than the page, "1.15"
// faster, "auto" drifts inside its frame; data-lag="0.5" trails half a second behind.
// ---------------------------------------------------------------------------------------------

const fill = document.querySelector('[data-progress]');
const percent = document.querySelector('[data-percent]');

const smoother = ScrollSmoother.create({
  wrapper: '#smooth-wrapper',
  content: '#smooth-content',
  smooth: SMOOTH,
  smoothTouch: 0,
  effects: true,
  onUpdate(self) {
    // The fixed chrome reads the smoothed position, so it moves with the content, not the bar.
    const limit = ScrollTrigger.maxScroll(window);
    const progress = limit ? self.scrollTop() / limit : 0;
    gsap.set(fill, { scaleY: progress });
    percent.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  },
});
