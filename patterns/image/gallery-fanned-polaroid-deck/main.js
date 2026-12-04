/**
 * Fanned polaroid deck. Six prints start as a small stacked pile; one paused
 * GSAP timeline carries each print onto a circular arc (x = sin·R, y = 1−cos·R
 * along the fan radius). Play on click to spread, reverse to gather.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FAN_RADIUS = 560; // px radius of the arc the prints travel along
const FAN_SPREAD = 38; // degrees from the leftmost to the rightmost print
const DURATION = 1.3; // seconds one print takes to reach its slot
const STAGGER = 0.07; // seconds between successive prints
const PRINTS = [
  ['/assets/abstract-01.jpg', 'Dune fence'],
  ['/assets/abstract-03.jpg', 'Harbor fog'],
  ['/assets/abstract-04.jpg', 'Pine grove'],
  ['/assets/abstract-06.jpg', 'Tide study'],
  ['/assets/abstract-07.jpg', 'Field arcs'],
  ['/assets/abstract-08.jpg', 'Mosaic wall'],
];
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('.deck');
const cards = PRINTS.map(([src, name]) => {
  const card = document.createElement('figure');
  card.className = 'card';
  card.innerHTML = `<img src="${src}" alt="${name}" /><figcaption>${name}</figcaption>`;
  deck.appendChild(card);
  return card;
});

// Stacked start: small deterministic jitter keeps the pile from looking machined.
cards.forEach((card, i) => {
  gsap.set(card, {
    x: (i - 2.5) * 2.4,
    y: i * 2.6,
    rotation: (i - 2.5) * 3.1,
    zIndex: 10 - i,
  });
});

const fan = gsap.timeline({
  paused: true,
  defaults: { duration: DURATION, ease: 'power3.inOut' },
});
cards.forEach((card, i) => {
  const half = (cards.length - 1) / 2;
  const t = (i - half) / half; // -1 .. 1 across the fan
  const angle = (t * FAN_SPREAD * Math.PI) / 180;
  fan.to(
    card,
    {
      x: Math.sin(angle) * FAN_RADIUS,
      y: (1 - Math.cos(angle)) * FAN_RADIUS * 0.62 - 26,
      rotation: t * FAN_SPREAD * 1.06,
    },
    i * STAGGER,
  );
});

let open = false;
document.querySelector('.zone').addEventListener('click', () => {
  open = !open;
  if (open) fan.play();
  else fan.reverse();
});
