/**
 * Day/night theme toggle.
 *
 * The icon is one SVG: collapsing the ray group to nothing and sliding a circle filled
 * with the chip colour over the disc carves a crescent moon, while the card's CSS custom
 * properties and the page background tween to the night palette. Clicking again reverses
 * both the morph and the colours. The palette lives entirely in custom properties, so
 * GSAP interpolates every surface in one tween.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_TIME = 0.8;   // seconds the icon takes to re-form
const PALETTE_TIME = 1.3; // seconds the palette crossfade takes
const NIGHT = {
  '--card': '#161d2b',
  '--inner': '#1d2637',
  '--ink': '#e9edf5',
  '--muted': '#8b96a8',
  '--line': '#2b3547',
  '--chip': '#222d40',
  '--accent': '#ffb38a',
};
const DAY = {
  '--card': '#fffdf8',
  '--inner': '#f7f2e7',
  '--ink': '#201d15',
  '--muted': '#7d7566',
  '--line': '#e7dfcb',
  '--chip': '#f2ecdd',
  '--accent': '#b8451a',
};
const PAGE = { day: '#f1eae0', night: '#0b0e15' };
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('.card');
const btn = document.querySelector('[data-mode]');
const rays = card.querySelector('.rays');
const disc = card.querySelector('.disc');
const bite = card.querySelector('.bite');
const dayWord = card.querySelector('[data-day]');
const nightWord = card.querySelector('[data-night]');

// The bite starts parked up and to the right, invisible against the chip it matches.
gsap.set(bite, { x: 10, y: -4 });

let night = false;
let busy = false;

btn.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  night = !night;
  const timeline = gsap.timeline({ onComplete: () => { busy = false; } });
  if (night) {
    timeline
      .to(rays, { scale: 0.12, rotation: 60, svgOrigin: '12 12', autoAlpha: 0, duration: 0.5, ease: 'power3.in' }, 0)
      .to(bite, { x: 0, y: 0, duration: MORPH_TIME, ease: 'power3.inOut' }, 0.28)
      .to(disc, { attr: { r: 4.9 }, duration: MORPH_TIME, ease: 'power3.inOut' }, 0.28)
      .to(card, { ...NIGHT, duration: PALETTE_TIME, ease: 'power2.inOut' }, 0.15)
      .to(document.body, { backgroundColor: PAGE.night, duration: PALETTE_TIME + 0.1, ease: 'power2.inOut' }, 0.15)
      .to(dayWord, { autoAlpha: 0, y: -10, duration: 0.3, ease: 'power2.in' }, 0.3)
      .fromTo(nightWord, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.6);
  } else {
    timeline
      .to(bite, { x: 10, y: -4, duration: MORPH_TIME, ease: 'power3.inOut' }, 0)
      .to(disc, { attr: { r: 4.6 }, duration: MORPH_TIME, ease: 'power3.inOut' }, 0)
      .to(rays, { scale: 1, rotation: 0, svgOrigin: '12 12', autoAlpha: 1, duration: 0.55, ease: 'back.out(1.6)' }, 0.4)
      .to(card, { ...DAY, duration: PALETTE_TIME, ease: 'power2.inOut' }, 0.1)
      .to(document.body, { backgroundColor: PAGE.day, duration: PALETTE_TIME + 0.1, ease: 'power2.inOut' }, 0.1)
      .to(nightWord, { autoAlpha: 0, y: -10, duration: 0.3, ease: 'power2.in' }, 0.25)
      .fromTo(dayWord, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.55);
  }
});
