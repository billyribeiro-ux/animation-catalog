/**
 * Flip-card word rotator. The card is a two-faced 3D slab: a half-turn on rotateX brings
 * the pre-loaded back face to the viewer, then the texts swap on both faces and the inner
 * slab snaps back to zero while showing identical pixels, so the flip can loop forever.
 * While it rests, the whole card sways on rotationY so the object never sits still.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP = 1.05; // seconds the half-turn takes
const REST = 1.35; // seconds between flips
const SWAY = 5; // degrees the card idles either side of centre
const SWAY_PERIOD = 3.2; // seconds for one sway from side to side
const WORDS = ['Meridian', 'Almanac', 'Fieldnotes', 'Canals', 'Nightjar'];
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const inner = document.querySelector('[data-inner]');
const faces = {
  front: {
    title: document.querySelector('[data-front-title]'),
    no: document.querySelector('[data-front-no]'),
  },
  back: {
    title: document.querySelector('[data-back-title]'),
    no: document.querySelector('[data-back-no]'),
  },
};
const readout = document.querySelector('[data-readout]');

const pad = (n) => String(n).padStart(3, '0');
const paint = (face, index) => {
  faces[face].title.textContent = WORDS[index];
  faces[face].no.textContent = `Edition ${pad(index + 1)}`;
};

let index = 0; // the word the front face shows
paint('front', 0);
paint('back', 1);
readout.textContent = `001 / ${pad(WORDS.length)} · ${WORDS[0].toUpperCase()}`;

gsap.set(card, { rotationY: -SWAY });
gsap.to(card, { rotationY: SWAY, duration: SWAY_PERIOD, ease: 'sine.inOut', yoyo: true, repeat: -1 });

const timeline = gsap.timeline({ repeat: -1, repeatDelay: REST });
timeline.to(inner, { rotationX: -180, duration: FLIP, ease: 'power3.inOut' });
timeline.add(() => {
  // The back face has just been read; make it the front, load the next word on the back,
  // and reset the slab to zero — the viewer sees the same pixels across the swap.
  index = (index + 1) % WORDS.length;
  paint('front', index);
  paint('back', (index + 1) % WORDS.length);
  gsap.set(inner, { rotationX: 0 });
  readout.textContent = `${pad(index + 1)} / ${pad(WORDS.length)} · ${WORDS[index].toUpperCase()}`;
});

gsap.from('.intro > *, .stage', { autoAlpha: 0, y: 26, duration: 0.9, ease: 'power2.out', stagger: 0.1, delay: 0.15 });
