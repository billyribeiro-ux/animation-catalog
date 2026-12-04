/**
 * Tilted grid flyover. A blueprint city plan (a large CSS-grid plane with crossed gradient
 * slabs for towers) sits inside a rotateX-tilted frame. Scroll pushes that frame toward the
 * camera on Z while steepening the tilt, a touch of scale and a slight bank, so the grid
 * glides beneath the viewer like low flight over a map. The slabs are two intersecting
 * planes each, pinned to the ground by their bottom edge with rotateX(-90deg).
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;      // seconds the flight lags behind the scroll
const TILT_START = 60;  // deg of camera pitch at scroll 0
const TILT_END = 67;    // deg of camera pitch at scroll 100%
const DOLLY = 2500;     // px the whole plan travels toward the camera
const ZOOM_END = 1.16;  // scale at the end of the run
const BANK = -2.5;      // deg of rotateZ drift across the run
const SLABS = [
  // x, y (map px), width, height — kept off the centre corridor on purpose
  [-420, 300, 150, 220], [430, 520, 190, 300], [-760, 240, 130, 170], [820, -60, 160, 260],
  [-1150, 640, 210, 340], [1210, 380, 150, 210], [-520, -420, 170, 280], [610, -680, 220, 380],
  [-980, -900, 190, 300], [1060, -1120, 160, 240], [-340, -1360, 140, 210], [460, -1520, 180, 260],
  [-1240, -1700, 230, 360], [880, -1860, 150, 220], [-720, -2100, 170, 250], [520, -2380, 200, 310],
];
// ---------------------------------------------------------------------------------------------

const tilt = document.querySelector('[data-tilt]');
const city = document.querySelector('[data-city]');
const alt = document.querySelector('[data-alt]');
const north = document.querySelector('[data-north]');
const tiltro = document.querySelector('[data-tiltro]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

for (const [x, y, w, h] of SLABS) {
  for (let face = 0; face < 2; face++) {
    const slab = document.createElement('div');
    slab.className = 'slab';
    slab.style.left = `${x - w / 2}px`;
    slab.style.top = `${y - h}px`;
    slab.style.width = `${w}px`;
    slab.style.height = `${h}px`;
    slab.style.transform = face === 0 ? 'rotateX(-90deg)' : 'rotateX(-90deg) rotateY(90deg)';
    city.appendChild(slab);
  }
}

gsap.set(tilt, { rotationX: TILT_START, z: -150, scale: 1 });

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
