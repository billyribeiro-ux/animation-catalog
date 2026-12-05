/**
 * Inset clip close. The photograph is full size but carries a clip-path inset that
 * behaves like an aperture: at rest only a full-width slit survives, and a scrubbed
 * timeline drives the top and bottom insets to zero so the frame opens vertically
 * while the image inside settles from a slight zoom. Hairline edges track the two
 * moving clip boundaries until they reach the viewport edges.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLIT = 49.6; // percent inset from top and bottom while closed; the slit is 100 - 2 * SLIT
const SCRUB = 0.9; // seconds the clip lags behind the scroll
const INNER_SCALE = 1.35; // zoom the image settles from as the clip opens
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const img = frame.querySelector('img');
const edgeTop = document.querySelector('[data-edge-top]');
const edgeBottom = document.querySelector('[data-edge-bottom]');
const note = document.querySelector('[data-note]');
const chip = document.querySelector('[data-chip]');
const mast = document.querySelector('.mast');
const rail = document.querySelector('.rail');
const kicker = document.querySelector('.kicker');
const railLabel = document.querySelector('.rail span');
const headline = document.querySelector('h1');
const word = document.querySelector('h1 em');
const readout = document.querySelector('[data-readout]');

const OPEN = 'power1.inOut';
const END_COLOR = '#f6f0e4';

// Starting states live outside the scrubbed timeline so scroll 0 always shows them.
gsap.set(frame, { clipPath: `inset(${SLIT}% 0% ${SLIT}% 0%)` });
gsap.set(img, { scale: INNER_SCALE });
gsap.set(edgeTop, { top: `${SLIT}%` });
gsap.set(edgeBottom, { top: `${100 - SLIT}%` });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    },
  },
});

timeline
  .to(frame, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.82, ease: OPEN }, 0)
  .to(edgeTop, { top: '0%', duration: 0.82, ease: OPEN }, 0)
  .to(edgeBottom, { top: '100%', duration: 0.82, ease: OPEN }, 0)
  .to([edgeTop, edgeBottom], { opacity: 0, duration: 0.08 }, 0.78)
  .to(img, { scale: 1, duration: 1, ease: 'power1.out' }, 0)
  .to([mast, rail], { color: END_COLOR, duration: 0.18 }, 0.3)
  .to(headline, { textShadow: '0 3px 26px rgba(10, 6, 3, 0.9)', duration: 0.18 }, 0.3)
  .to([kicker, railLabel], { opacity: 1, textShadow: '0 1px 14px rgba(10, 6, 3, 0.85)', duration: 0.18 }, 0.3)
  .to(word, { color: '#ffd9ae', duration: 0.18 }, 0.3)
  // Paper scrim behind the caption: in before the fill reaches it, out with the caption.
  .fromTo(
    note,
    { backgroundColor: 'rgba(242, 237, 227, 0)' },
    { backgroundColor: 'rgba(242, 237, 227, 0.94)', duration: 0.2 },
    0.26
  )
  .to(note, { autoAlpha: 0, y: 16, duration: 0.16, ease: 'power2.in' }, 0.5)
  .to(chip, { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.86);
