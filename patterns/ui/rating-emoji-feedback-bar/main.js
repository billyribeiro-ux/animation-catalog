/**
 * Five-face feedback bar. Clicking a face pops it past its resting scale into its own colour
 * with an expanding ring, while every other face mutes to grey and shrinks. The chosen face
 * keeps a soft bob and a repeating halo pulse, and the verdict line rolls to the new text.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLORS = ['#D65B52', '#DE8A4C', '#D9B23F', '#7FA65C', '#4E9E6B']; // one per face, worst to best
const MUTED = '#A09B8E'; // colour of unselected faces
const POP_SCALE = 1.14; // scale of the selected face
const MUTE_SCALE = 0.86; // scale of the muted faces
// ---------------------------------------------------------------------------------------------

const WORDS = ['Terrible', 'Not great', 'Okay', 'Good', 'Excellent'];
const SUBS = [
  "We'll call you right away.",
  'We owe you a better one.',
  'Thanks — noted for the crew.',
  'Happy the crew got it right.',
  'You just made our day.',
];

const faces = gsap.utils.toArray('.face');
const wordEl = document.querySelector('[data-verdict-word]');
const subEl = document.querySelector('[data-verdict-sub]');

const bobs = faces.map(() => null);
const pulses = faces.map(() => null);
let selected = -1;

function flip(el, text) {
  el.textContent = text;
  gsap.fromTo(el, { yPercent: 95, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.45, ease: 'power3.out' });
}

function select(index) {
  if (index === selected) return;
  selected = index;

  faces.forEach((face, j) => {
    if (bobs[j]) {
      bobs[j].kill();
      bobs[j] = null;
    }
    if (pulses[j]) {
      pulses[j].kill();
      pulses[j] = null;
    }
  });

  faces.forEach((face, j) => {
    const on = j === index;
    gsap.to(face, { color: on ? COLORS[j] : MUTED, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(
      face,
      {
        scale: on ? POP_SCALE : MUTE_SCALE,
        opacity: on ? 1 : 0.55,
        y: 0,
        duration: on ? 0.6 : 0.45,
        ease: on ? 'back.out(2.2)' : 'power2.out',
        delay: on ? 0 : 0.05 + j * 0.03,
        overwrite: 'auto',
      }
    );
    if (on) {
      const ring = face.querySelector('.ring');
      gsap.set(ring, { borderColor: COLORS[j] });
      gsap.fromTo(
        ring,
        { scale: 0.72, autoAlpha: 0.9 },
        { scale: 1.5, autoAlpha: 0, duration: 0.75, ease: 'power2.out', overwrite: 'auto' }
      );
      pulses[j] = gsap.fromTo(
        ring,
        { scale: 0.9, autoAlpha: 0.5 },
        {
          scale: 1.4,
          autoAlpha: 0,
          duration: 1.1,
          ease: 'sine.out',
          repeat: -1,
          repeatDelay: 0.8,
          delay: 1.0,
          immediateRender: false,
        }
      );
      bobs[j] = gsap.to(face, { y: -4, duration: 1.15, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 0.75 });
    }
  });

  flip(wordEl, WORDS[index]);
  flip(subEl, SUBS[index]);
}

faces.forEach((face, index) => {
  face.addEventListener('click', () => select(index));
});
