/**
 * Circular gallery. Cards sit on a ring that is tilted back into depth: each frame a card's
 * angle on the ring gives its x, its height on screen (the ring's vertical axis is squashed)
 * and a depth value that drives its scale, brightness and stacking order. A scrubbed tween
 * advances the ring's angle, so scrolling turns the ring and the cards trade places through
 * the front.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the ring lags behind the scroll
const TURNS = 1.5; // ring revolutions over the full track
const TILT = 0.4; // vertical squash of the ring: 1 is a circle seen head-on, 0 a flat line
const RADIUS = 440; // largest ring radius in px; narrower viewports get 34% of their width
const NEAR = 1.06; // scale of a card passing the front
const FAR = 0.64; // scale of a card at the back
const DIM = 0.5; // brightness of a card at the back; the front card is fully lit
const PRINTS = [
  ['abstract-07', 'Venn'],
  ['abstract-06', 'Static'],
  ['abstract-05', 'Dusk'],
  ['abstract-01', 'Haze'],
  ['abstract-04', 'Halftone'],
  ['abstract-08', 'Tessera'],
  ['abstract-03', 'Current'],
  ['abstract-02', 'Sunbow'],
];
// ---------------------------------------------------------------------------------------------

const wheel = document.querySelector('[data-wheel]');
const hub = document.querySelector('[data-name]');
const indexOut = document.querySelector('[data-index]');
const fill = document.querySelector('[data-fill]');
const dots = [...document.querySelectorAll('[data-dots] i')];
const orbit = document.querySelector('[data-orbit]');
const guide = document.querySelector('[data-guide]');
const toRad = Math.PI / 180;
const two = (value) => String(value).padStart(2, '0');

const cards = PRINTS.map(([file, name], index) => {
  const card = document.createElement('figure');
  card.className = 'card';
  card.innerHTML = `<img src="/assets/${file}.jpg" alt="Wallpaper print ${name}" /><figcaption><b>${two(index + 1)}</b><span>${name}</span></figcaption>`;
  wheel.append(card);
  return card;
});
indexOut.parentElement.querySelector('[data-total]').textContent = two(cards.length);

const step = 360 / cards.length;
const state = { angle: 0 };
let active = -1;
let radius = RADIUS;
let perimeter = 1;

function layout() {
  cards.forEach((card, index) => {
    const theta = (index * step - state.angle) * toRad; // 0 at the front, growing towards the back
    const depth = (Math.cos(theta) + 1) / 2; // 1 at the front of the ring, 0 at the back
    const scale = FAR + (NEAR - FAR) * depth;
    card.style.transform = `translate(${(radius * Math.sin(theta)).toFixed(1)}px, ${(radius * TILT * Math.cos(theta)).toFixed(1)}px) scale(${scale.toFixed(3)})`;
    card.style.zIndex = String(10 + Math.round(depth * 100));
    card.style.filter = `brightness(${(DIM + (1 - DIM) * depth).toFixed(3)})`;
  });
  // The dashed orbit crawls with the ring.
  orbit.setAttribute('stroke-dashoffset', (-(state.angle / 360) * perimeter).toFixed(1));

  const index = ((Math.round(state.angle / step) % cards.length) + cards.length) % cards.length;
  if (index !== active) {
    active = index;
    hub.textContent = PRINTS[index][1];
    indexOut.textContent = two(index + 1);
    dots.forEach((dot, at) => dot.classList.toggle('on', at === index));
    gsap.fromTo(hub, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: 'power2.out' });
  }
}

// The ring and its orbit are measured from the viewport so the guide always matches the cards.
function measure() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  radius = Math.min(RADIUS, width * 0.34);
  const squash = radius * TILT;
  guide.setAttribute('viewBox', `0 0 ${width} ${height}`);
  orbit.setAttribute('cx', width / 2);
  orbit.setAttribute('cy', height * 0.47);
  orbit.setAttribute('rx', radius);
  orbit.setAttribute('ry', radius * TILT);
  const near = radius + squash;
  const far = radius + 3 * squash;
  perimeter = Math.PI * (3 * near - Math.sqrt((3 * radius + squash) * far));
  layout();
}

measure();
window.addEventListener('resize', measure);

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  gsap
    .timeline({
      defaults: { duration: 1, ease: 'none' },
      scrollTrigger: {
        trigger: '[data-track]',
        start: 'top top',
        end: 'bottom bottom',
        scrub: SCRUB,
        onUpdate(self) {
          fill.style.transform = `scaleX(${self.progress.toFixed(4)})`;
        },
      },
    })
    .to(state, { angle: 360 * TURNS, onUpdate: layout }, 0);
}
