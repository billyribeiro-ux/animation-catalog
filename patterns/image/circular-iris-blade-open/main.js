/**
 * Circular iris blade open: six interlocking geometric aperture blades rotate outward
 * simultaneously around outer barrel pivots on scroll, revealing a centered landscape.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLADE_COUNT = 6; // number of geometric aperture blades
const PIVOT_RADIUS = 236; // outer pivot ring radius in SVG viewBox units (barrel radius = 220)
const CLOSED_DEG = 5; // closed blade angle in degrees (tight dark central hexagon)
const OPEN_DEG = 72; // fully open blade angle in degrees (clear of the circular barrel)
const SCRUB = 0.85; // seconds the aperture rotation lags behind scroll
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const bladesRoot = document.querySelector('[data-blades]');
const photo = document.querySelector('[data-photo]');
const fstopEl = document.querySelector('[data-fstop]');
const degEl = document.querySelector('[data-deg]');

const F_STOPS = ['f/22', 'f/16', 'f/11', 'f/8', 'f/5.6', 'f/4', 'f/2.8', 'f/2', 'f/1.4'];
const pivots = [];

for (let i = 0; i < BLADE_COUNT; i++) {
  const sector = document.createElementNS(SVG_NS, 'g');
  sector.setAttribute('transform', `rotate(${(360 / BLADE_COUNT) * i})`);

  const pivot = document.createElementNS(SVG_NS, 'g');
  const blade = document.createElementNS(SVG_NS, 'polygon');
  // Straight cutting edge along y=0 toward center; wide swept body on y<0 covers outer sector.
  blade.setAttribute('points', '16,0 -295,0 -325,-195 -120,-285 65,-175');
  blade.setAttribute('fill', 'url(#blade-metal)');
  blade.setAttribute('stroke', 'rgba(255, 255, 255, 0.22)');
  blade.setAttribute('stroke-width', '1.4');
  blade.setAttribute('stroke-linejoin', 'round');

  const chamfer = document.createElementNS(SVG_NS, 'line');
  chamfer.setAttribute('x1', '0');
  chamfer.setAttribute('y1', '-5');
  chamfer.setAttribute('x2', '-270');
  chamfer.setAttribute('y2', '-5');
  chamfer.setAttribute('stroke', 'rgba(228, 163, 99, 0.26)');
  chamfer.setAttribute('stroke-width', '1');

  pivot.appendChild(blade);
  pivot.appendChild(chamfer);
  sector.appendChild(pivot);
  bladesRoot.appendChild(sector);
  pivots.push(pivot);
}

const iris = { deg: CLOSED_DEG };

function applyIris(deg) {
  const t = (deg - CLOSED_DEG) / (OPEN_DEG - CLOSED_DEG);
  const tf = `translate(${PIVOT_RADIUS}, 0) rotate(${deg.toFixed(2)})`;
  for (let i = 0; i < pivots.length; i++) {
    pivots[i].setAttribute('transform', tf);
  }
  const stopIdx = Math.min(F_STOPS.length - 1, Math.max(0, Math.round(t * (F_STOPS.length - 1))));
  fstopEl.textContent = F_STOPS[stopIdx];
  degEl.textContent = `${deg.toFixed(1).padStart(4, '0')}°`;
}

gsap.set(photo, { scale: 1.12, filter: 'brightness(0.84)' });
applyIris(CLOSED_DEG);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(iris, {
  deg: OPEN_DEG,
  duration: 1,
  ease: 'power2.inOut',
  onUpdate: () => applyIris(iris.deg),
}, 0);
timeline.to(photo, { scale: 1, filter: 'brightness(1.02)', duration: 1, ease: 'power2.out' }, 0);
