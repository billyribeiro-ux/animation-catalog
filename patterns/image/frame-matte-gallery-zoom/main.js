/**
 * Museum matte zoom. A scrubbed ScrollTrigger widens the matte around a hung print while
 * the photograph itself stays anchored: the mat borders grow, the wall lightens, the cast
 * shadow deepens, and the plaque counts the matte weight up in points.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MATTE_MIN_PX = 14; // matte width at the top of the scroll
const MATTE_MAX_PX = 72; // matte width at the end — capped so the frame clears the plaque
const PT_MIN = 12; // plaque readout at the top
const PT_MAX = 40; // plaque readout at the end
const SCRUB = 0.6; // seconds the matte lags behind the scroll
const WALL_FROM = '#d9d3c5'; // wall colour at the top of the scroll
const WALL_TO = '#f0ede4'; // wall colour at the end
// ---------------------------------------------------------------------------------------------

const matte = document.querySelector('[data-matte]');
const wall = document.querySelector('[data-wall]');
const shadow = document.querySelector('[data-shadow]');
const spec = document.querySelector('[data-spec]');
const whisper = document.querySelector('[data-whisper]');

const wallColor = gsap.utils.interpolate(WALL_FROM, WALL_TO);

gsap.set(whisper, { autoAlpha: 0, y: 12 });
gsap.set(matte, { padding: MATTE_MIN_PX });

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-hang]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      matte.style.padding = `${(MATTE_MIN_PX + (MATTE_MAX_PX - MATTE_MIN_PX) * p).toFixed(1)}px`;
      wall.style.backgroundColor = wallColor(p);
      shadow.style.opacity = (0.2 + 0.32 * p).toFixed(3);
      spec.textContent = `Matte ${Math.round(PT_MIN + (PT_MAX - PT_MIN) * p)} pt`;
    },
  },
})
  // The matting note arrives once the matte has most of its room.
  .to(whisper, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, 0.6);
