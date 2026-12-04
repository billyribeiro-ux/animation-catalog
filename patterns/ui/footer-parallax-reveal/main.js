/**
 * Footer parallax reveal. The footer is a fixed layer beneath the page; scrolling the last
 * stretch lifts the content away like a curtain while the footer's inner content glides up
 * on a lag, so the wordmark arrives a beat after the paper has cleared it. A gradient shadow
 * along the page's bottom edge sells the lift.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FOOTER_DROP = 24; // percent the footer content sits low before the peel starts
const SCRUB = 0.8; // seconds the footer lags behind the scroll
// ---------------------------------------------------------------------------------------------

const page = document.querySelector('.page');
const footer = document.querySelector('.site-footer');
const inner = document.querySelector('[data-footer-inner]');
const shadow = document.querySelector('[data-peel-shadow]');
const readout = document.querySelector('[data-readout]');

// Starting state set before the timeline exists, so scroll 0 never shows the dropped footer.
gsap.set(inner, { yPercent: FOOTER_DROP });

gsap
  .timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: page,
      start: 'bottom bottom', // the peel begins as the page's bottom edge crosses the viewport
      end: () => '+=' + footer.offsetHeight, // and completes exactly on the last scroll line
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent =
          'Curtain ' + String(Math.round(self.progress * 100)).padStart(3, '0') + '%';
      },
    },
  })
  .to(inner, { yPercent: 0 }, 0)
  .to(shadow, { opacity: 1 }, 0);
