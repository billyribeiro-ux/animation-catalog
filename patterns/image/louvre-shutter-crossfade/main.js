/**
 * Louvre shutter crossfade.
 *
 * Eight diagonal polygon strips clip the foreground photograph over the destination plate.
 * Scrolling scrubs each blade from full strip width down to a hairline slit with a tight
 * stagger, creating a crisp architectural louvre transition.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLADE_COUNT = 8; // number of diagonal shutter blades
const SLANT = 0.28; // horizontal skew fraction across the frame height
const STAGGER_SHARE = 0.36; // portion of scroll progress spent staggering the blades
const SCRUB = 0.6; // seconds the shutter lags behind scroll
// ---------------------------------------------------------------------------------------------

const bladesRoot = document.querySelector('[data-blades]');
const angleOut = document.querySelector('[data-angle]');
const plateOut = document.querySelector('[data-plate]');

const blades = [];
for (let i = 0; i < BLADE_COUNT; i++) {
  const el = document.createElement('div');
  el.className = 'blade';
  bladesRoot.appendChild(el);
  blades.push(el);
}

function updateBlades(progress) {
  const span = 1 + SLANT;
  const step = span / BLADE_COUNT;
  const bladeDuration = 1 - STAGGER_SHARE;

  for (let i = 0; i < BLADE_COUNT; i++) {
    const delay = (i / Math.max(1, BLADE_COUNT - 1)) * STAGGER_SHARE;
    const local = gsap.utils.clamp(0, 1, (progress - delay) / bladeDuration);
    const eased = local * local * (3 - 2 * local);

    const x0 = -SLANT + i * step;
    const x1 = x0 + step * (1 - eased) + 0.002;

    const tl = (x0 + SLANT) * 100;
    const tr = (x1 + SLANT) * 100;
    const br = x1 * 100;
    const bl = x0 * 100;

    blades[i].style.clipPath = `polygon(${tl.toFixed(2)}% 0%, ${tr.toFixed(2)}% 0%, ${br.toFixed(2)}% 100%, ${bl.toFixed(2)}% 100%)`;
  }

  angleOut.textContent = `${(progress * 90).toFixed(1).padStart(4, '0')}°`;
  plateOut.textContent = progress < 0.5 ? '01 — DAYLIGHT' : '02 — DUSK';
}

updateBlades(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => updateBlades(state.progress),
});
