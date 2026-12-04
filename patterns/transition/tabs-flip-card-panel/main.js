/**
 * Switching tabs flips the whole content card 180 degrees around its vertical axis: the
 * next panel is rendered onto the hidden back face while the card turns, with a slight
 * dip in scale so the toss reads physical. Perspective lives on the scene container and
 * each face hides its own backface.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP = 2.2; // seconds for the half-turn
const DIP = 0.1; // how far the card shrinks at the halfway point (share of its size)
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const TABS = [
  {
    id: 'overview',
    eyebrow: 'Meridian One',
    title: 'Sound, unhurried',
    copy: 'A reference headphone built around one idea: nothing between you and the recording that does not need to be there. No app, no modes — a dial and a cable.',
    img: '/assets/abstract-02.jpg',
    chips: ['40h battery', 'Adaptive ANC', 'USB-C lossless'],
  },
  {
    id: 'materials',
    eyebrow: 'Materials',
    title: 'Milled, not moulded',
    copy: 'The yokes are machined from a single billet of Mg-10 alloy, the pads are hand-cut lambskin over memory foam, and every fastener is user-serviceable with one tool.',
    img: '/assets/abstract-03.jpg',
    chips: ['Mg-10 alloy', 'Lambskin pads', 'Knurled dial'],
  },
  {
    id: 'sound',
    eyebrow: 'Acoustics',
    title: 'Tuned by ear, proven by data',
    copy: 'A 42 mm planar driver sits in a pressed chamber tuned over eleven prototypes, then measured against the Harman curve until the two agreed to disagree.',
    img: '/assets/abstract-04.jpg',
    chips: ['Planar 42 mm', 'DSP bypass', '−88 dBA floor'],
  },
];

const flipper = document.querySelector('.flipper');
const faces = [document.querySelector('[data-face="front"]'), document.querySelector('[data-face="back"]')];
const tabs = [...document.querySelectorAll('.tab')];
let current = 0;
let shownFace = 0;
let angle = 0;
let busy = false;

function render(face, tab) {
  face.innerHTML = `
    <img src="${tab.img}" alt="" />
    <div class="body">
      <p class="eyebrow">${tab.eyebrow}</p>
      <h2>${tab.title}</h2>
      <p class="copy">${tab.copy}</p>
      <div class="chips">${tab.chips.map((chip) => `<span class="chip">${chip}</span>`).join('')}</div>
    </div>`;
}

function select(next) {
  if (next === current || busy) return;
  busy = true;
  // Render the destination onto whichever face is currently hidden, then turn the card.
  render(faces[1 - shownFace], TABS[next]);
  current = next;
  tabs.forEach((tab, index) => tab.classList.toggle('is-active', index === next));
  angle += 180;
  gsap.to(flipper, {
    rotationY: angle,
    duration: FLIP,
    ease: EASE,
    onComplete: () => {
      shownFace = 1 - shownFace;
      busy = false;
    },
  });
  gsap.to(flipper, {
    keyframes: [
      { scale: 1 - DIP, duration: FLIP / 2, ease: 'power2.in' },
      { scale: 1, duration: FLIP / 2, ease: 'power2.out' },
    ],
  });
}

gsap.set(flipper, { rotationY: 0, transformStyle: 'preserve-3d' });
render(faces[0], TABS[0]);
tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index)));
