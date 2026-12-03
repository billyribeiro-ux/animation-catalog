/**
 * Scroll-driven playback rate. A ScrollTrigger maps the film section's position across the
 * viewport to the video element's playbackRate, so the same footage crawls as it enters and
 * sprints as it leaves. A fixed meter reports the live rate anywhere on the page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RATE_MIN = 0.25; // playback rate while the section waits below the viewport
const RATE_MAX = 3;    // playback rate as the section leaves at the top
// ---------------------------------------------------------------------------------------------

const video = document.querySelector('[data-video]');
const rateEl = document.querySelector('[data-rate]');
const fill = document.querySelector('[data-fill]');
const span = RATE_MAX - RATE_MIN;

const applyRate = (progress) => {
  const rate = RATE_MIN + span * progress;
  video.playbackRate = rate;
  rateEl.textContent = `${rate.toFixed(2)}\u00d7`;
  fill.style.transform = `scaleX(${progress.toFixed(3)})`;
};

const startPlayback = () => {
  video.play().catch(() => {});
};
video.addEventListener('loadeddata', startPlayback);
if (video.readyState >= 2) startPlayback();

applyRate(0);

ScrollTrigger.create({
  trigger: '.film',
  start: 'top bottom',
  end: 'bottom top',
  onUpdate(self) {
    applyRate(self.progress);
  },
});
