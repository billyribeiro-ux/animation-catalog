/**
 * Diagonal clip-path unveil. A stacked pair of editorial plates shares one frame; the top
 * plate is revealed by a slanted polygon clip whose leading edge sweeps across with the
 * scroll. A hairline rides the edge, and the plate captions crossfade on the same scrub.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the wipe lags behind the scroll
const OVERSCAN = 26; // percent of plate width the edge starts/ends outside the frame
const SLANT = 20; // percent of plate width the edge shifts from top to bottom
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const plateB = document.querySelector('[data-plate-b]');
const edge = document.querySelector('[data-edge]');
const capA = document.querySelector('[data-cap-a]');
const capB = document.querySelector('[data-cap-b]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

let plateW = 1;
let tilt = 0;
const measure = () => {
  plateW = plateB.offsetWidth || 1;
  tilt = (Math.atan((SLANT / 100) * plateW / plateB.offsetHeight) * 180) / Math.PI;
};
measure();
window.addEventListener('resize', measure);

gsap.set(capB, { autoAlpha: 0, y: 18 });

const apply = (p) => {
  const top = -OVERSCAN + (100 + OVERSCAN * 2) * p;
  const bottom = top - SLANT;
  plateB.style.clipPath = `polygon(-60% 0%, ${top.toFixed(2)}% 0%, ${bottom.toFixed(2)}% 100%, -60% 100%)`;
  gsap.set(edge, { x: (((top + bottom) / 2) / 100) * plateW, rotation: tilt });
};

apply(0);

const wipe = { p: 0 };
gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
})
  .to(wipe, { p: 1, duration: 0.86, ease: 'power1.inOut', onUpdate: () => apply(wipe.p) }, 0.07)
  .to(capA, { autoAlpha: 0, y: -18, duration: 0.1 }, 0.34)
  .fromTo(capB, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.14 }, 0.4);
