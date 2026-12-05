/**
 * Evidence board. Six prints are pinned to a cork board; scroll draws the red string
 * pin to pin, each segment sagging between its nails, and the print a thread reaches
 * tilts up off the board as the string pulls taut — tack glints pop, typed labels and
 * a coffee ring dress the table. All choreography lives on one scrubbed timeline.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75;      // seconds the board lags behind the scroll
const SAG = 30;          // px of droop in the string between nails
const LIFT_DEG = 26;     // how far a connected print tilts up off the board
const LIFT_Y = 14;       // px a lifted print floats above the board
const SEG = 0.115;       // timeline share one thread segment takes to draw
const LIFT = 0.085;      // timeline share one print takes to tilt up
const STEP = 0.155;      // timeline gap between segment starts
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

const cork = document.querySelector('[data-cork]');
const svg = document.querySelector('[data-string]');
const labels = [...document.querySelectorAll('[data-label]')];

// Prints: pin position as a share of the board, static tilt, artwork, typed caption.
const PRINTS = [
  { x: 16, y: 30, r: -4, img: '/assets/abstract-02.jpg', cap: 'A · north pier, 11:42' },
  { x: 40, y: 22, r: 3, img: '/assets/abstract-08.jpg', cap: 'B · ticket stub, 12:05' },
  { x: 67, y: 26, r: -2, img: '/assets/abstract-05.jpg', cap: 'C · the ferry loft' },
  { x: 25, y: 66, r: 2, img: '/assets/abstract-03.jpg', cap: 'D · south stair, 12:31' },
  { x: 52, y: 62, r: -5, img: '/assets/abstract-07.jpg', cap: 'E · ledger, page 9' },
  { x: 78, y: 64, r: 3, img: '/assets/abstract-04.jpg', cap: 'F · harbour gate, 13:02' },
];
// The order the thread visits the pins.
const ORDER = [0, 2, 1, 4, 3, 5];
const SAGS = [26, 34, 30, 40, 32];

const cards = [];
const shades = [];
const glints = [];
const pins = [];

for (const d of PRINTS) {
  const print = document.createElement('div');
  print.className = 'print';
  print.style.left = `${d.x}%`;
  print.style.top = `${d.y}%`;
  const card = document.createElement('div');
  card.className = 'card';
  card.style.rotate = `${d.r}deg`;
  const img = document.createElement('img');
  img.src = d.img;
  img.alt = '';
  img.draggable = false;
  const cap = document.createElement('span');
  cap.className = 'cap';
  cap.textContent = d.cap;
  const shade = document.createElement('i');
  shade.className = 'shade';
  card.append(img, cap, shade);
  print.appendChild(card);
  cork.appendChild(print);
  cards.push(card);
  shades.push(shade);

  const pin = document.createElement('div');
  pin.className = 'pin';
  pin.style.left = `${d.x}%`;
  pin.style.top = `${d.y}%`;
  pin.innerHTML = '<i></i><span class="glint"></span>';
  cork.appendChild(pin);
  pins.push(pin);
  glints.push(pin.querySelector('.glint'));
}

const mains = [];
const shadows = [];
for (let k = 0; k < ORDER.length - 1; k++) {
  const shadow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  shadow.setAttribute('class', 'str-shadow');
  const main = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  main.setAttribute('class', 'str');
  svg.append(shadow, main);
  mains.push(main);
  shadows.push(shadow);
}

function layoutStrings() {
  const w = cork.clientWidth;
  const h = cork.clientHeight;
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  const pos = PRINTS.map((d) => ({ x: (d.x / 100) * w, y: (d.y / 100) * h }));
  for (let k = 0; k < ORDER.length - 1; k++) {
    const a = pos[ORDER[k]];
    const b = pos[ORDER[k + 1]];
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2 + SAGS[k % SAGS.length];
    const d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    mains[k].setAttribute('d', d);
    shadows[k].setAttribute('d', d);
  }
}

gsap.set(cards, { transformPerspective: 900, transformOrigin: '50% 96%' });

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '.wrap',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

// The first print is already up when the thread sets off from its tack.
tl.to(cards[ORDER[0]], { rotationX: LIFT_DEG, y: -LIFT_Y, duration: LIFT, ease: 'power3.out' }, 0.02);
tl.to(shades[ORDER[0]], { opacity: 1, duration: LIFT }, 0.02);

for (let k = 0; k < ORDER.length - 1; k++) {
  const at = 0.06 + k * STEP;
  const next = ORDER[k + 1];
  tl.fromTo(
    [mains[k], shadows[k]],
    { drawSVG: '0% 0%' },
    { drawSVG: '0% 100%', duration: SEG, ease: 'none' },
    at
  );
  tl.fromTo(
    glints[next],
    { scale: 2.4, opacity: 1 },
    { scale: 1, opacity: 0.9, duration: 0.06, ease: 'power2.out' },
    at + SEG
  );
  tl.to(cards[next], { rotationX: LIFT_DEG, y: -LIFT_Y, duration: LIFT, ease: 'power3.out' }, at + SEG);
  tl.to(shades[next], { opacity: 1, duration: LIFT }, at + SEG);
}

tl.fromTo(labels[0], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.07 }, 0.06 + SEG);
tl.fromTo(labels[1], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.07 }, 0.06 + 3 * STEP + SEG);

layoutStrings();
window.addEventListener('resize', layoutStrings);
