/**
 * Scale background bleed: a fixed full-bleed photograph starts slightly over-zoomed
 * and eases out to its true frame while the foreground article scrolls up over it.
 * One scrubbed timeline spans the whole document so the zoom settles exactly as the
 * sheet covers the image.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCALE_FROM = 1.34; // starting zoom; 1 is the object-fit cover frame
const Y_FROM = -6; // starting vertical offset of the image, in percent
const SCRUB = 1.1; // seconds the zoom lags behind the scroll
// ---------------------------------------------------------------------------------------------

const image = document.querySelector('[data-bleed]');

gsap.set(image, { scale: SCALE_FROM, yPercent: Y_FROM });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '.page',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(image, { scale: 1, yPercent: 0, ease: 'none', duration: 1 }, 0)
  .to('[data-hero]', { autoAlpha: 0, yPercent: -14, ease: 'power1.in', duration: 0.18 }, 0);

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
});
