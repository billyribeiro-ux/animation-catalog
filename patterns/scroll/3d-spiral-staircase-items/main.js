/**
 * Spiral staircase. Ten gallery plates sit on a helix: plate i is rotated STEP*i degrees
 * around a vertical axis at radius R and lifted i*RISE px. Scroll spins the whole helix and
 * slides it down, so plate after plate rotates into focus at the front of the drum while the
 * stair climbs away behind it. Each plate is billboarded (counter-rotated by its own angle)
 * and dimmed by its angular distance to the front, which is what reads as "focus".
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;   // seconds the helix lags behind the scroll
const COUNT = 10;    // plates on the stair
const RADIUS = 460;  // px from the vertical axis to a plate
const STEP = 36;     // deg between plates around the axis
const RISE = 190;    // px between plates up the stair
// ---------------------------------------------------------------------------------------------

const helix = document.querySelector('[data-helix]');
const title = document.querySelector('[data-title]');
const meta = document.querySelector('[data-meta]');
const numeral = document.querySelector('[data-numeral]');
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

const TOTAL_STEP = (COUNT - 1) * STEP;
const TOTAL_RISE = (COUNT - 1) * RISE;

const items = PLATES.map((plate, i) => {
  const slot = document.createElement('figure');
  slot.className = 'slot';
  slot.innerHTML =
    `<img src="${plate.img}" alt="" />` +
    `<figcaption><span class="no">No. ${String(i + 1).padStart(2, '0')}</span>` +
    `<h3>${plate.title}</h3><span class="meta">${plate.meta}</span></figcaption>`;
  const a = (i * STEP * Math.PI) / 180;
  // translate3d to the ring position, then rotate by +STEP*i so that when the helix has
  // spun the plate to the front (container at -STEP*i) the two rotations cancel and the
  // plate faces the camera exactly.
  gsap.set(slot, {
    x: Math.sin(a) * RADIUS,
    y: -i * RISE,
    z: Math.cos(a) * RADIUS,
    rotationY: i * STEP,
  });
  helix.appendChild(slot);

  const li = document.createElement('li');
  li.innerHTML = `<span>${String(i + 1).padStart(2, '0')}</span>${plate.title}`;
  indexList.appendChild(li);
  return { el: slot, angle: i * STEP, li };
});

let current = -1;
const showItem = (i) => {
  current = i;
  title.textContent = PLATES[i].title;
  meta.textContent = PLATES[i].meta;
  numeral.textContent = String(i + 1).padStart(2, '0');
  readout.textContent = `${String(i + 1).padStart(2, '0')} / ${COUNT}`;
  items.forEach((item, k) => item.li.classList.toggle('on', k === i));
};

const paint = (p) => {
  const rot = -p * TOTAL_STEP;
  for (const { el, angle } of items) {
    const c = Math.cos(((angle + rot) * Math.PI) / 180);
    const focus = Math.max(0, c);
    gsap.set(el, { opacity: 0.16 + 0.84 * focus, scale: 0.9 + 0.1 * focus });
  }
  const idx = Math.round(p * (COUNT - 1));
  if (idx !== current) showItem(idx);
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
timeline.to(helix, { rotationY: -TOTAL_STEP, y: TOTAL_RISE }, 0);

showItem(0);
paint(0);
