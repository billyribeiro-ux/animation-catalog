/**
 * Cylinder gallery. Ten editorial plates stand on one circle, each rotated STEP*i degrees
 * around the vertical axis at radius R and facing outward, which is what makes the drum
 * read as curved. Scroll rotates the whole ring a bit more than a full turn; back-facing
 * plates are hidden (backface-visibility) and side plates dim with cos(angle), so exactly
 * one plate is in focus at the front at all times. Two flat ring outlines above and below
 * draw the cylinder's caps.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;   // seconds the drum lags behind the scroll
const COUNT = 10;    // plates on the drum
const STEP = 36;     // deg between neighbouring plates
const RADIUS = 400;  // px from the axis to a plate
const TURNS = 1.1;   // full rotations across the whole scroll
// ---------------------------------------------------------------------------------------------

const ring = document.querySelector('[data-ring]');
const capNo = document.querySelector('[data-capno]');
const capTitle = document.querySelector('[data-captitle]');
const capMeta = document.querySelector('[data-capmeta]');
const indexList = document.querySelector('[data-index]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const PLATES = [
  { title: 'Signal Bloom', meta: 'pigment on cotton', img: '/assets/abstract-01.jpg' },
  { title: 'Meridian', meta: 'silkscreen, two passes', img: '/assets/abstract-02.jpg' },
  { title: 'Field Notes', meta: 'graphite on plate', img: '/assets/abstract-03.jpg' },
  { title: 'Night Arc', meta: 'oil on linen', img: '/assets/abstract-04.jpg' },
  { title: 'Dune Study', meta: 'sand and fixative', img: '/assets/abstract-05.jpg' },
  { title: 'Fault Lines', meta: 'etched zinc', img: '/assets/abstract-06.jpg' },
  { title: 'Orbit Music', meta: 'risograph in flame', img: '/assets/abstract-07.jpg' },
  { title: 'Mosaic Rain', meta: 'glass on panel', img: '/assets/abstract-08.jpg' },
  { title: 'Tidal Floor', meta: 'photogravure', img: '/assets/depth-color.jpg' },
  { title: 'Grain Mirror', meta: 'silver gelatin', img: '/assets/depth-map.jpg' },
];

const TOTAL = 360 * TURNS;

const items = PLATES.map((plate, i) => {
  const slot = document.createElement('figure');
  slot.className = 'slot';
  slot.innerHTML =
    `<img src="${plate.img}" alt="" />` +
    `<figcaption><span class="no">No. ${String(i + 1).padStart(2, '0')}</span>` +
    `<h3>${plate.title}</h3></figcaption>`;
  const a = (i * STEP * Math.PI) / 180;
  gsap.set(slot, {
    x: Math.sin(a) * RADIUS,
    y: i % 2 === 0 ? -8 : 8,
    z: Math.cos(a) * RADIUS,
    rotationY: i * STEP,
  });
  ring.appendChild(slot);

  const li = document.createElement('li');
  li.innerHTML = `<span>${String(i + 1).padStart(2, '0')}</span>${plate.title}`;
  indexList.appendChild(li);
  return { el: slot, angle: i * STEP, li };
});

let current = -1;
const showItem = (i) => {
  current = i;
  capNo.textContent = `No. ${String(i + 1).padStart(2, '0')}`;
  capTitle.textContent = PLATES[i].title;
  capMeta.textContent = PLATES[i].meta;
  items.forEach((item, k) => item.li.classList.toggle('on', k === i));
};

const paint = (p) => {
  const rot = -p * TOTAL;
  for (const { el, angle } of items) {
    const c = Math.cos(((angle + rot) * Math.PI) / 180);
    el.style.opacity = (0.22 + 0.78 * Math.max(0, c)).toFixed(3);
  }
  const idx = (((Math.round(-rot / STEP)) % COUNT) + COUNT) % COUNT;
  if (idx !== current) showItem(idx);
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
timeline.to(ring, { rotationY: -TOTAL }, 0);

showItem(0);
paint(0);
