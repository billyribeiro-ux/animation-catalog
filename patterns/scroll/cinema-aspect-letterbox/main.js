/**
 * Cinema aspect letterbox: top and bottom matte bars open smoothly on scroll to reveal a
 * widescreen composition, then close back down into a formatted credits frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the letterbox bars trail scroll
const OPEN_SHIFT = -82; // % the top bar retreats upward when fully open
const CLOSE_SHIFT = -18; // % offset for the closing credits frame
// ---------------------------------------------------------------------------------------------

const barTop = document.querySelector('[data-bar-top]');
const barBottom = document.querySelector('[data-bar-bottom]');
const img = document.querySelector('[data-img]');
const opening = document.querySelector('[data-opening]');
const sceneNote = document.querySelector('[data-scene-note]');
const credits = document.querySelector('[data-credits]');
const aspectEl = document.querySelector('[data-aspect]');
const tcEl = document.querySelector('[data-tc]');
const phaseEl = document.querySelector('[data-phase]');

gsap.set(barTop, { yPercent: 0 });
gsap.set(barBottom, { yPercent: 0 });
gsap.set(img, { scale: 1.14, filter: 'brightness(0.72)' });
gsap.set(opening, { opacity: 1, y: 0 });
gsap.set(sceneNote, { opacity: 0, y: 18 });
gsap.set(credits, { opacity: 0, y: 18 });

const tl = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const frames = Math.round(p * 24 * 12);
      const sec = Math.floor(frames / 24);
      const rem = frames % 24;
      tcEl.textContent = `00:00:${String(sec).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
      if (p < 0.25) {
        aspectEl.textContent = '2.76 : 1';
        phaseEl.textContent = 'Opening Gate';
      } else if (p < 0.75) {
        aspectEl.textContent = '1.85 : 1';
        phaseEl.textContent = 'Full Aperture';
      } else {
        aspectEl.textContent = '2.39 : 1';
        phaseEl.textContent = 'Credits Frame';
      }
    },
  },
});

// 0 -> 0.5: open letterbox, fade out opening title, bring in full-frame scene note
tl.to(barTop, { yPercent: OPEN_SHIFT, duration: 0.45 }, 0)
  .to(barBottom, { yPercent: -OPEN_SHIFT, duration: 0.45 }, 0)
  .to(img, { scale: 1.0, filter: 'brightness(1)', duration: 0.48 }, 0)
  .to(opening, { opacity: 0, y: -24, duration: 0.24 }, 0.06)
  .to(sceneNote, { opacity: 1, y: 0, duration: 0.22 }, 0.32)
  // 0.5 -> 1.0: close into credits frame
  .to(sceneNote, { opacity: 0, y: -16, duration: 0.18 }, 0.6)
  .to(barTop, { yPercent: CLOSE_SHIFT, duration: 0.42 }, 0.58)
  .to(barBottom, { yPercent: -CLOSE_SHIFT, duration: 0.42 }, 0.58)
  .to(img, { scale: 1.08, filter: 'brightness(0.32)', duration: 0.42 }, 0.58)
  .to(credits, { opacity: 1, y: 0, duration: 0.24 }, 0.76);
