/**
 * Tilted grid flyover. A blueprint city plan (a large CSS-grid plane with an avenue down
 * its centre) sits inside a rotateX-tilted frame. Scroll pushes that frame toward the
 * camera on Z while steepening the tilt, a touch of scale and a slight bank, so the grid
 * glides beneath the viewer like low flight over a map. The dolly stays well inside the
 * perspective distance so the plane never crosses the camera's clipping horizon.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;      // seconds the flight lags behind the scroll
const TILT_START = 60;  // deg of camera pitch at scroll 0
const TILT_END = 67;    // deg of camera pitch at scroll 100%
const Z_BASE = -200;    // px depth of the plan at scroll 0
const DOLLY = 700;      // px the whole plan travels toward the camera
const ZOOM_END = 1.16;  // scale at the end of the run
const BANK = -2.5;      // deg of rotateZ drift across the run
// ---------------------------------------------------------------------------------------------

const tilt = document.querySelector('[data-tilt]');
const alt = document.querySelector('[data-alt]');
const north = document.querySelector('[data-north]');
const tiltro = document.querySelector('[data-tiltro]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

gsap.set(tilt, { rotationX: TILT_START, z: Z_BASE, scale: 1 });

const paint = (p) => {
  if (alt) alt.textContent = String(2400 - Math.round(p * 920));
  if (north) north.textContent = String(Math.round(p * 1240)).padStart(4, '0');
  if (tiltro) tiltro.textContent = (TILT_START + p * (TILT_END - TILT_START)).toFixed(1);
  if (readout) readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  if (fill) gsap.set(fill, { scaleX: p });
};

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      paint(self.progress);
    },
  },
});
timeline.to(tilt, { rotationX: TILT_END, z: DOLLY, scale: ZOOM_END, rotationZ: BANK }, 0);

paint(0);
