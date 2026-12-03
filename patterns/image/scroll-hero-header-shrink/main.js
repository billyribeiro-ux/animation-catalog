/**
 * Hero image shrinks into the header logo on scroll.
 *
 * The hero photograph is one fixed layer that opens at the full viewport. As the article
 * scrolls up over it, the same layer animates its box down to a 64px circle that lands exactly
 * in the logo slot of the fixed header — a hairline ring waits there, and the brand, nav and
 * subscribe action fade in once the mark has arrived.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the shrink lags behind the scroll
const LOGO_SIZE = 64; // px, the header's logo circle
const LOGO_TOP = 10; // px, top of the logo slot inside the 84px header
const LOGO_LEFT = 26; // px, header's left padding
// -----------------------------------------------------------------------------------------------

const media = document.querySelector('[data-media]');
const img = media.querySelector('img');
const title = document.querySelector('[data-title]');
const cue = document.querySelector('[data-cue]');
const fades = [...document.querySelectorAll('.header-fade')];
const header = document.querySelector('.site-header');

gsap.set(fades, { autoAlpha: 0 });
gsap.set(header, { backgroundColor: 'rgba(16, 17, 20, 0)' });

const tl = gsap.timeline({
  defaults: { ease: 'power1.inOut' },
  scrollTrigger: { trigger: '.article', start: 'top bottom', end: 'top top', scrub: SCRUB },
});
tl.to(media, {
    top: LOGO_TOP,
    left: LOGO_LEFT,
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: 999,
    duration: 1,
  }, 0)
  .to(img, { scale: 1.18, duration: 1 }, 0)
  .to(title, { autoAlpha: 0, y: -60, duration: 0.42 }, 0.06)
  .to(cue, { autoAlpha: 0, duration: 0.3 }, 0)
  .to(fades, { autoAlpha: 1, duration: 0.26, stagger: 0.04 }, 0.62)
  .to(header, { backgroundColor: 'rgba(16, 17, 20, 0.92)', duration: 0.3 }, 0.6);
