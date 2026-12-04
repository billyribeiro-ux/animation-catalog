/**
 * Fan spread. A deck of plates is stacked with small offsets and true Z depth inside a
 * sticky, perspective stage. Scroll through the section tweens every plate from its stack
 * position onto a circle: each plate moves to x = sin(a)*R, z = (cos(a)-1)*R and turns to
 * rotationY ~ a, which is what makes the spread read as a fan in 3D rather than a flat
 * row. The plates leave the stack left to right, a beat apart.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;    // seconds the fan lags behind the scroll
const SPREAD = 17;    // deg between neighbouring plates on the arc
const RADIUS = 560;   // px radius of the arc the plates sit on
const ARC_Y = 26;     // px the arc droops toward its ends
const TILT = 4;       // deg of rotateZ lean at the arc's ends
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const deck = document.querySelector('[data-deck]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const CARDS = [
  { title: 'Threshold', img: '/assets/abstract-01.jpg' },
  { title: 'Current', img: '/assets/abstract-02.jpg' },
  { title: 'Rift', img: '/assets/abstract-03.jpg' },
  { title: 'Canopy', img: '/assets/abstract-04.jpg' },
  { title: 'Strata', img: '/assets/abstract-05.jpg' },
  { title: 'Ember', img: '/assets/abstract-06.jpg' },
  { title: 'Undertow', img: '/assets/abstract-07.jpg' },
];

const mid = (CARDS.length - 1) / 2;
const cards = CARDS.map((data, i) => {
  const el = document.createElement('article');
  el.className = 'card';
  el.innerHTML =
    `<img src="${data.img}" alt="" />` +
    `<div class="bar"><span class="no">${String(i + 1).padStart(2, '0')} / ${CARDS.length}</span>` +
    `<h3>${data.title}</h3></div>`;
  deck.appendChild(el);
  return el;
});

// Stacked starting state, set before the timeline so scroll 0 always shows the deck.
cards.forEach((el, i) => {
  gsap.set(el, {
    x: (i - mid) * 14,
    y: (i - mid) * 5,
    z: -(CARDS.length - 1 - i) * 46,
    rotationY: (i - mid) * 3,
    rotationZ: (i - mid) * 1.2,
  });
});
gsap.set(deck, { rotationY: -8 });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: wrap,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      if (readout) readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      if (fill) gsap.set(fill, { scaleX: self.progress });
    },
  },
});

// The last plate starts at 45% of the scroll and lands exactly at 100%.
cards.forEach((el, i) => {
  const aDeg = (i - mid) * SPREAD;
  const a = (aDeg * Math.PI) / 180;
  timeline.to(
    el,
    {
      x: Math.sin(a) * RADIUS,
      y: 24 + Math.abs(i - mid) * ARC_Y,
      z: (Math.cos(a) - 1) * RADIUS,
      rotationY: aDeg * 0.92,
      rotationZ: -(i - mid) * TILT,
      duration: 0.55,
      ease: 'power2.inOut',
    },
    (i / (CARDS.length - 1)) * 0.45
  );
});

// The whole fan drifts as one, which keeps the arc visibly three-dimensional.
timeline.to(deck, { rotationY: 7 }, 0);
