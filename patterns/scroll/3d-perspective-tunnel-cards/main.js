/**
 * Perspective tunnel. A fixed stage holds a preserve-3d world anchored at the viewport
 * centre; scroll translates that whole world toward the camera, so art plates fly out of
 * deep Z-space along a central corridor. Each plate brightens through a fog window far
 * away and dissolves just before it passes the lens, while floor and ceiling grids glide
 * underneath to sell the tunnel. The scroll ends with the last plate parked exactly where
 * the first one began, so the trip composes at both ends.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;          // seconds the corridor lags behind the scroll
const GAP = 760;            // px between plates along the corridor
const PLATE_Z = -520;       // px depth of the focused plate at scroll 0 (and 100%)
const WALL_X = 360;         // px a plate sits off the corridor axis
const FACE = 30;            // deg a plate turns to face the axis
const NEAR_FADE = 300;      // px over which a plate dissolves before passing the lens
const FOG = [-6200, -2600]; // px window a plate brightens through, far to near
// ---------------------------------------------------------------------------------------------

const world = document.querySelector('[data-world]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const PLATES = [
  { title: 'Signal Bloom', img: '/assets/abstract-01.jpg' },
  { title: 'Meridian', img: '/assets/abstract-02.jpg' },
  { title: 'Field Notes', img: '/assets/abstract-03.jpg' },
  { title: 'Night Arc', img: '/assets/abstract-04.jpg' },
  { title: 'Dune Study', img: '/assets/abstract-05.jpg' },
  { title: 'Fault Lines', img: '/assets/abstract-06.jpg' },
  { title: 'Orbit Music', img: '/assets/abstract-07.jpg' },
  { title: 'Mosaic Rain', img: '/assets/abstract-08.jpg' },
  { title: 'Last Light', img: '/assets/depth-color.jpg' },
];

const cards = PLATES.map((plate, index) => {
  const el = document.createElement('article');
  el.className = 'card';
  el.innerHTML =
    `<img src="${plate.img}" alt="" />` +
    `<div class="bar"><h3>${plate.title}</h3>` +
    `<span class="no">${String(index + 1).padStart(2, '0')} / ${PLATES.length}</span></div>`;
  const side = index % 2 === 0 ? -1 : 1;
  const z = PLATE_Z - index * GAP;
  gsap.set(el, { x: side * WALL_X, y: index % 2 === 0 ? -18 : 26, z, rotationY: -side * FACE });
  world.appendChild(el);
  return { el, z };
});

// The world travels exactly the plate spacing, so the last plate lands on PLATE_Z.
const TRAVEL = (cards.length - 1) * GAP;

const fogOpacity = (eff) => {
  const far = gsap.utils.clamp(0, 1, (eff - FOG[0]) / (FOG[1] - FOG[0]));
  const near = gsap.utils.clamp(0, 1, (-40 - eff) / NEAR_FADE);
  return far * near;
};

const paint = (progress) => {
  const worldZ = progress * TRAVEL;
  for (const { el, z } of cards) {
    const o = fogOpacity(z + worldZ);
    el.style.opacity = o.toFixed(3);
    el.style.visibility = o < 0.02 ? 'hidden' : 'visible';
  }
  if (readout) readout.textContent = `${String(Math.round(worldZ / 10)).padStart(3, '0')} m`;
  if (fill) gsap.set(fill, { scaleX: progress });
};

const [capA, capB, capC] = captions;
gsap.set([capB, capC], { autoAlpha: 0 });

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
timeline.to(world, { z: TRAVEL, rotationY: -4 }, 0);

timeline.to(capA, { autoAlpha: 0, yPercent: -10, duration: 0.09, ease: 'power2.in' }, 0.1);
timeline.fromTo(capB, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.42);
timeline.to(capB, { autoAlpha: 0, yPercent: -10, duration: 0.08, ease: 'power2.in' }, 0.66);
timeline.fromTo(capC, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.86);

paint(0);
