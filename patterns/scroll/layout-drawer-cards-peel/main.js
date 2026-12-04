/**
 * Drawer cards peel. A deck of oversized index cards rests in a sticky stage; each scroll
 * segment peels the top card up and off the pad (a rise with a slight 3D tip and tilt)
 * while the card beneath settles flush into its place. A final beat presses the last card
 * home and thumps a brass stamp of approval beside it. One scrubbed timeline maps the whole
 * track from 0 to 1, so scroll position alone decides which card is in hand.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the deck lags behind the scroll
const SEGMENT = 0.2; // share of the timeline each peel takes
const BREATH = 0.02; // share of the timeline between peels
const DEPTH_Y = 15; // px each deeper card rests lower in the drawer
const DEPTH_SCALE = 0.055; // how much smaller each deeper card rests
const COUNTER_STOPS = [0.22, 0.44, 0.66]; // timeline points where the counter ticks over
// ---------------------------------------------------------------------------------------------

const cards = gsap.utils.toArray('.card');
const counter = document.querySelector('[data-count]');

// Resting deck: card one flush, the others tucked slightly under it. Set before the
// timeline so the first captured frame already shows the stacked deck.
cards.forEach((card, index) => {
  gsap.set(card, { y: DEPTH_Y * index, scale: 1 - DEPTH_SCALE * index, transformOrigin: '50% 60%' });
});
gsap.set('.stamp', { autoAlpha: 0, rotation: -12, scale: 1.7 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      let index = 0;
      COUNTER_STOPS.forEach((stop, i) => {
        if (self.progress >= stop) index = i + 1;
      });
      counter.textContent = String(index + 1).padStart(2, '0');
    },
  },
});

cards.slice(0, -1).forEach((card, index) => {
  const at = index * (SEGMENT + BREATH);
  timeline.to(
    card,
    { yPercent: -128, rotationX: 24, rotation: -5, ease: 'power2.in', duration: SEGMENT },
    at
  );
  timeline.to(cards[index + 1], { y: 0, scale: 1, ease: 'power2.out', duration: SEGMENT }, at + BREATH);
});

// Finale: press the last card home, then the stamp lands.
timeline.to(cards[cards.length - 1], { scale: 1.045, duration: 0.3, ease: 'power1.inOut' }, 0.68);
timeline.to('.stamp', { autoAlpha: 1, scale: 1, duration: 0.16, ease: 'power3.out' }, 0.78);
