/**
 * Stacked deck shuffle. Six prints sit in a tilted 3D stack, one depth slot
 * apart. Each click lifts the top print out over the deck, swings it back and
 * deals it into the rearmost slot while every other print steps one slot
 * forward, all inside a single GSAP timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GAP = 46; // px of depth between neighbouring prints
const LIFT = { x: 430, y: -170, z: 150 }; // where the top print flies before turning back
const SPIN = 16; // degrees the travelling print rotates on the way out
const FLIGHT_OUT = 0.62; // seconds out to the lift point
const FLIGHT_BACK = 0.9; // seconds from the lift point into the rearmost slot
const PRINTS = [
  ['/assets/abstract-01.jpg', 'Dune fence'],
  ['/assets/abstract-03.jpg', 'Harbor fog'],
  ['/assets/abstract-04.jpg', 'Pine grove'],
  ['/assets/abstract-06.jpg', 'Tide study'],
  ['/assets/abstract-07.jpg', 'Field arcs'],
  ['/assets/abstract-08.jpg', 'Mosaic wall'],
];
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const frontNo = document.querySelector('[data-front]');
const frontName = document.querySelector('[data-name]');

const cards = PRINTS.map(([src, name], i) => {
  const el = document.createElement('figure');
  el.className = 'print';
  el.innerHTML = `<img src="${src}" alt="" /><figcaption>${name}<span>Nº 0${i + 1}</span></figcaption>`;
  stack.appendChild(el);
  return { el, name, num: `0${i + 1} / 0${PRINTS.length}` };
});

// Resting pose for slot s (0 is the top of the deck, positive s sits deeper).
const slot = (s) => ({ z: -s * GAP, rotation: s % 2 ? -1.6 : 1.2, x: 0, y: 0 });
cards.forEach((card, s) => gsap.set(card.el, slot(s)));

const showFront = () => {
  frontNo.textContent = cards[0].num;
  frontName.textContent = cards[0].name;
};
showFront();

let busy = false;
document.querySelector('[data-scene]').addEventListener('click', () => {
  if (busy) return;
  busy = true;

  const top = cards.shift();
  cards.push(top);

  const timeline = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });
  timeline
    .to(
      top.el,
      {
        x: LIFT.x,
        y: LIFT.y,
        z: LIFT.z,
        rotation: SPIN,
        rotationY: -22,
        duration: FLIGHT_OUT,
        ease: 'power2.in',
      },
      0,
    )
    .to(
      top.el,
      {
        x: 0,
        y: 0,
        z: -(cards.length - 1) * GAP,
        rotation: -1.6,
        rotationY: 0,
        duration: FLIGHT_BACK,
        ease: 'power3.inOut',
      },
      FLIGHT_OUT,
    );

  // Every print still on the deck steps one slot toward the viewer.
  cards.slice(0, -1).forEach((card, s) => {
    timeline.to(card.el, { ...slot(s), duration: 0.75, ease: 'power2.inOut' }, 0.28);
  });

  timeline.call(showFront, null, FLIGHT_OUT + 0.1);
});
