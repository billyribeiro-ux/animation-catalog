/**
 * Accordion width scroll. Three pinned lines start fully condensed (wdth 75, light weight)
 * and open their width axis one after another as the page scrolls, each on its own window of
 * the scrubbed timeline. The proxies carry the two axis values so the style string is written
 * only from one place.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the fold lags behind the scroll
const WINDOWS = [
  [0.04, 0.36],
  [0.3, 0.62],
  [0.56, 0.92],
]; // one [start, end] window per line, on the 0–1 timeline
const W_OPEN = 640; // weight reached when a line is open
const D_OPEN = 125; // width axis reached when a line is open
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const track = document.querySelector('[data-track]');
const lines = [...document.querySelectorAll('[data-line]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const proxies = lines.map(() => ({ w: 200, d: 75 }));

function applyLine(i) {
  const pr = proxies[i];
  lines[i].style.fontVariationSettings = `'wght' ${Math.round(pr.w)}, 'wdth' ${Math.round(pr.d)}`;
}

document.fonts.ready.then(() => {
  if (reduced) {
    lines.forEach((line) => {
      line.style.fontVariationSettings = `'wght' ${W_OPEN}, 'wdth' ${D_OPEN}`;
    });
    fill.style.transform = 'scaleX(1)';
    return;
  }

  const timeline = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        fill.style.transform = `scaleX(${self.progress})`;
      },
    },
  });

  WINDOWS.forEach(([start, end], i) => {
    timeline.to(
      proxies[i],
      { w: W_OPEN, d: D_OPEN, duration: end - start, onUpdate: () => applyLine(i) },
      start,
    );
  });
});
