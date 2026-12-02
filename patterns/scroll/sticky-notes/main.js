/**
 * Sticky notes pile. Every note is position: sticky at the same viewport line inside its own
 * block, so the next note travels up over the previous one (later siblings paint on top) and
 * the pile accumulates. As a note lands, a scrubbed trigger presses the notes beneath it:
 * each loses a little scale, lifts a few pixels, gains a degree of tilt and dims under a
 * shade, which is what makes the stack read as a physical pile of cards.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STICK_TOP = 12; // vh where notes pin
const DEPTH_SCALE = 0.045; // scale a note loses per note stacked above it
const LIFT = 14; // px a note rises per note stacked above it
const TILT_PER_COVER = 0.9; // extra degrees of tilt per note stacked above
const MAX_SHADE = 0.32; // strongest dimming applied to buried notes
const SHADE_PER_COVER = 0.075; // shade added per note stacked above
const APPROACH = 'top 62%'; // scroll line where the landing tween starts
// ---------------------------------------------------------------------------------------------

const notes = gsap.utils.toArray('.note');
const shades = notes.map((note) => note.querySelector('.shade'));
const tilts = notes.map((note) => parseFloat(note.style.getPropertyValue('--tilt')) || 0);
const counter = document.querySelector('[data-count]');

gsap.set(notes, { transformOrigin: '50% 50%' });

notes.forEach((note, index) => {
  if (index === 0) return; // the first note is already on the wall
  const group = notes.slice(0, index);
  const depth = (i) => index - i;
  ScrollTrigger.create({
    trigger: note,
    start: APPROACH,
    end: `top ${STICK_TOP}%`,
    scrub: true,
    animation: gsap
      .timeline({ defaults: { ease: 'power1.inOut', duration: 1 } })
      .to(
        group,
        {
          scale: (i) => Math.max(0.78, 1 - depth(i) * DEPTH_SCALE),
          y: (i) => -depth(i) * LIFT,
          rotation: (i) => tilts[i] + depth(i) * TILT_PER_COVER,
        },
        0
      )
      .to(
        shades.slice(0, index),
        {
          opacity: (i) => Math.min(MAX_SHADE, depth(i) * SHADE_PER_COVER),
        },
        0
      ),
  });
});

ScrollTrigger.create({
  trigger: '.wall',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    const landed = Math.max(1, Math.min(notes.length, Math.ceil(self.progress * notes.length)));
    counter.textContent = String(landed).padStart(2, '0');
  },
});

document.fonts.ready.then(() => ScrollTrigger.refresh());
