/**
 * Spiral ascent. Ten framed photographs wind up a helix in CSS 3D; scrolling climbs the
 * stack (the spiral turns and sinks while the camera stays put). The plate at the front of
 * the turn is sharp and bright with its plaque showing; neighbours blur and dim away.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 430;       // px from the spiral axis to each plate
const STEP = 250;         // vertical rise per landing
const ANGLE = 36;         // degrees between neighbouring plates
const LANDING_COUNT = 8;  // scrub steps across the spiral (0 to 8)
const SCRUB = 1.1;        // seconds the climb lags behind the scroll
const FOCUS_BLUR = 5;     // px of blur at the far side
// ---------------------------------------------------------------------------------------------

const spiral = document.querySelector('[data-spiral]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const caps = [...document.querySelectorAll('[data-cap]')];

const WORKS = [
  ['Ember Shelf', '/assets/abstract-01.jpg'],
  ['Tidal Study', '/assets/abstract-02.jpg'],
  ['Vermilion Fold', '/assets/abstract-03.jpg'],
  ['Nielsen Deep', '/assets/abstract-04.jpg'],
  ['Quarry Garden', '/assets/abstract-05.jpg'],
  ['Salt Meridian', '/assets/abstract-06.jpg'],
  ['North Window', '/assets/abstract-07.jpg'],
  ['Copper Season', '/assets/abstract-08.jpg'],
  ['Dune Section', '/assets/depth-color.jpg'],
  ['Orchard Fog', '/assets/abstract-05.jpg'],
];

const plates = WORKS.map(([title, src], index) => {
  const plate = document.createElement('figure');
  plate.className = 'plate';
  plate.innerHTML =
    `<div class="mat"><img src="${src}" alt="" /></div>` +
    `<div class="plaque"><span>№ ${String(index + 1).padStart(2, '0')}</span><span>${title}</span></div>`;
  plate.style.transform = `translateY(${-index * STEP}px) rotateY(${index * ANGLE}deg) translateZ(${RADIUS}px)`;
  spiral.appendChild(plate);
  return { el: plate, plaque: plate.querySelector('.plaque'), key: '' };
});

const state = { p: 0 };

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { p: 1, duration: 1 }, 0);

// Captions: the first is set visible up front, the rest crossfade around their landings.
timeline.to(caps[0], { autoAlpha: 0, yPercent: -12, duration: 0.08 }, 0.36);
timeline.fromTo(caps[1], { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, immediateRender: false }, 0.44);
timeline.to(caps[1], { autoAlpha: 0, yPercent: -12, duration: 0.08 }, 0.86);
timeline.fromTo(caps[2], { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, immediateRender: false }, 0.92);

let lastLanding = -1;

gsap.ticker.add(() => {
  const p = state.p;
  const spin = -p * LANDING_COUNT * ANGLE;
  const rise = p * LANDING_COUNT * STEP;
  spiral.style.transform = `translate3d(0, ${rise.toFixed(1)}px, 0) rotateY(${spin.toFixed(2)}deg)`;

  plates.forEach((plate, index) => {
    const facing = Math.cos(((index * ANGLE + spin) * Math.PI) / 180);
    const front = Math.max(0, facing);
    const vis = facing > 0 ? 1 : Math.max(0, 1 + facing * 2.4);
    const blur = FOCUS_BLUR * (1 - front);
    const bright = 0.3 + 0.7 * Math.pow(front, 1.15);
    const key = `${blur.toFixed(1)}|${bright.toFixed(2)}|${vis.toFixed(2)}`;
    if (key !== plate.key) {
      plate.key = key;
      plate.el.style.opacity = vis.toFixed(3);
      plate.el.style.filter = `blur(${blur.toFixed(1)}px) brightness(${bright.toFixed(3)})`;
      plate.plaque.style.opacity = Math.max(0, (facing - 0.8) / 0.2).toFixed(2);
    }
  });

  const landing = Math.round(p * LANDING_COUNT);
  if (landing !== lastLanding) {
    lastLanding = landing;
    readout.textContent = `${String(landing).padStart(2, '0')} / ${String(LANDING_COUNT).padStart(2, '0')}`;
    gsap.set(fill, { scaleX: p });
  }
});
