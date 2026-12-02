/**
 * Letter wheel: each letter of a phrase is pinned to the rim of a 3D wheel. The wheel turns
 * with the scroll across a fixed hero; letters fade up as they roll round from the back.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PHRASE = 'MOTION IN EVERY LETTER '; // one lap of the rim; the trailing space closes the loop
const RADIUS = 330; // px from the hub to the rim
const TILT = -24; // degrees the wheel leans so the near side rides lower than the far side
const TURN = 300; // degrees the wheel turns across the whole track
const BACK_OPACITY = 0.14; // opacity of a letter on the far side of the wheel
const SCRUB = 0.6; // seconds the spin lags behind the scroll
// ---------------------------------------------------------------------------------------------

const tilt = document.querySelector('.tilt');
const wheel = document.querySelector('.wheel');
const readout = document.querySelector('.hub strong');
const rail = document.querySelector('.rail i');
const chars = [...PHRASE];
const step = 360 / chars.length;

// One spoke per letter: rotated around the hub, then pushed out to the rim.
const glyphs = chars.map((char, index) => {
  const spoke = document.createElement('span');
  const glyph = document.createElement('b');
  spoke.className = 'spoke';
  spoke.setAttribute('aria-hidden', 'true');
  spoke.style.transform = `rotateY(${index * step}deg) translateZ(${RADIUS}px)`;
  glyph.textContent = char;
  spoke.append(glyph);
  wheel.append(spoke);
  return glyph;
});

const spin = { deg: 0 };
let front = -1;

// Depth cue: a letter brightens as it swings to the front; the one facing us takes the accent.
function paint() {
  let nearest = 0;
  let best = -2;
  glyphs.forEach((glyph, index) => {
    const facing = Math.cos(((spin.deg + index * step) * Math.PI) / 180); // 1 = facing the reader
    const t = (facing + 1) / 2;
    glyph.style.opacity = (BACK_OPACITY + (1 - BACK_OPACITY) * t * t).toFixed(3);
    if (facing > best) {
      best = facing;
      nearest = index;
    }
  });
  if (nearest !== front) {
    glyphs[front]?.classList.remove('is-front');
    glyphs[nearest].classList.add('is-front');
    front = nearest;
    const count = String(chars.length).padStart(2, '0');
    readout.textContent = `${String(nearest + 1).padStart(2, '0')} / ${count}`;
  }
}

tilt.style.transform = `rotateX(${TILT}deg)`;
paint();

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  gsap
    .timeline({
      scrollTrigger: { trigger: '.track', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
      onUpdate: paint,
    })
    .to(spin, { deg: TURN, ease: 'none', duration: 1 }, 0)
    .to(rail, { scaleX: 1, ease: 'none', duration: 1 }, 0);
}
