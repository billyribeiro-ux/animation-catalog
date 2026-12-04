/**
 * Variable-font weight and tracking scrub.
 *
 * A display headline is split into characters. A single scrubbed timeline swells every
 * character from weight 200 to weight 900 while its letter-spacing opens from tight to airy,
 * with the stagger radiating from the centre letters outward, so a wave of weight crosses the
 * word as the page scrolls. The readout reports the interpolated axis values.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WEIGHT_FROM = 200; // Mona Sans weight axis minimum used here
const WEIGHT_TO = 900; // peak weight as a letter crosses the swell
const TRACK_FROM_EM = -0.05; // starting letter-spacing, em
const TRACK_TO_EM = 0.12; // ending letter-spacing, em
const STAGGER = 0.02; // timeline seconds between neighbouring letters
const SWELL = 0.5; // timeline seconds one letter takes to swell
const SCRUB = 0.6; // seconds the swell lags behind the scroll
// ---------------------------------------------------------------------------------------------

const word = document.querySelector('[data-word]');
const readout = document.querySelector('[data-readout]');
const under = document.querySelector('[data-under]');

const text = word.textContent.trim();
word.textContent = '';
const chars = Array.from(text).map((letter) => {
  const span = document.createElement('span');
  span.className = 'ch';
  span.textContent = letter;
  word.appendChild(span);
  return span;
});

const TOTAL = SWELL + STAGGER * (chars.length - 1);

document.fonts.ready.then(() => {
  gsap.set(chars, { fontWeight: WEIGHT_FROM, letterSpacing: `${TRACK_FROM_EM}em` });
  gsap.set(under, { autoAlpha: 0, y: 16 });

  const timeline = gsap.timeline({
    defaults: { ease: 'sine.inOut' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const p = gsap.utils.clamp(0, 1, self.progress / TOTAL);
        const weight = Math.round(WEIGHT_FROM + (WEIGHT_TO - WEIGHT_FROM) * p);
        const track = TRACK_FROM_EM + (TRACK_TO_EM - TRACK_FROM_EM) * p;
        readout.textContent = `wght ${weight} · tracking ${track >= 0 ? '+' : '-'}${Math.abs(track).toFixed(3)}em`;
      },
    },
  });

  timeline.to(chars, {
    fontWeight: WEIGHT_TO,
    letterSpacing: `${TRACK_TO_EM}em`,
    duration: SWELL,
    ease: 'sine.inOut',
    stagger: { each: STAGGER, from: 'center' },
  }, 0);

  timeline.to(under, { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, Math.min(TOTAL, 0.6));
});
