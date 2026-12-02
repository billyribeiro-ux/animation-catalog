/**
 * Scanline sweep reveal: horizontal raster strips cover the image and peel open sequentially
 * as a glowing phosphor scan beam sweeps from top to bottom along the scroll track.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LINES = 32; // number of horizontal scanline louvers
const BAND_SPAN = 0.28; // timeline fraction each scanline takes to peel open
const SCRUB = 0.5; // seconds the sweep lags behind scroll
const IMAGE_SCALE = 1.06; // subtle starting zoom that settles to 1 as the scan completes
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const monitor = document.querySelector('[data-monitor]');
const raster = document.querySelector('[data-raster]');
const beam = document.querySelector('[data-beam]');
const photo = document.querySelector('[data-photo]');
const linesLabel = document.querySelector('[data-lines]');
const pctLabel = document.querySelector('[data-pct]');

const strips = [];
for (let index = 0; index < LINES; index++) {
  const strip = document.createElement('div');
  strip.className = 'scanline';
  raster.appendChild(strip);
  strips.push(strip);
}

gsap.set(photo, { scale: IMAGE_SCALE, filter: 'brightness(0.84) contrast(1.08)' });
gsap.set(strips, { scaleY: 1.04, transformOrigin: '50% 100%' });
gsap.set(beam, { y: 0, autoAlpha: 0.95 });

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      const p = self.progress;
      const line = String(Math.round(p * LINES)).padStart(2, '0');
      const pct = String(Math.round(p * 100)).padStart(3, '0');
      linesLabel.textContent = `Line ${line} / ${LINES}`;
      pctLabel.textContent = p >= 0.98 ? 'Raster 100% · Locked' : `Raster ${pct}%`;
    },
  },
});

timeline.to(photo, { scale: 1, filter: 'brightness(1) contrast(1)', ease: 'none', duration: 1 }, 0);
timeline.to(beam, { y: () => monitor.clientHeight, ease: 'none', duration: 0.94 }, 0);
timeline.to(beam, { autoAlpha: 0, ease: 'power1.out', duration: 0.08 }, 0.92);

const staggerWindow = 1 - BAND_SPAN;
strips.forEach((strip, index) => {
  const start = (index / Math.max(1, LINES - 1)) * staggerWindow;
  timeline.to(strip, { scaleY: 0, duration: BAND_SPAN, ease: EASE }, start);
});
