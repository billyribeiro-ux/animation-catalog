/**
 * Video Background Mask Reveal: a full-bleed background video is clipped to a central
 * rounded aperture that expands to the viewport edges on scroll while scrubbing the video.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the mask and video lag behind scroll
const START_INSET_Y = 26; // initial vertical clip percentage
const START_INSET_X = 30; // initial horizontal clip percentage
const START_RADIUS = 18; // initial corner radius in px
// ---------------------------------------------------------------------------------------------

const mask = document.querySelector('[data-mask]');
const video = document.querySelector('[data-video]');
const readout = document.querySelector('[data-readout]');

const state = { progress: 0 };

function apply(p) {
  const iy = START_INSET_Y * (1 - p);
  const ix = START_INSET_X * (1 - p);
  const rad = START_RADIUS * (1 - p);
  mask.style.clipPath = `inset(${iy.toFixed(2)}% ${ix.toFixed(2)}% ${iy.toFixed(2)}% ${ix.toFixed(2)}% round ${rad.toFixed(1)}px)`;
  const area = Math.round((1 - (iy * 2) / 100) * (1 - (ix * 2) / 100) * 100);
  readout.textContent = `Aperture ${String(area).padStart(2, '0')}%`;
  if (video.readyState >= 2 && Number.isFinite(video.duration) && video.duration > 0) {
    video.currentTime = p * video.duration * 0.95;
  }
}

apply(0);

video.addEventListener('loadeddata', () => apply(state.progress), { once: true });

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    apply(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
