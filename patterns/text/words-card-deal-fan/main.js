/**
 * Words card deal fan. Headline words start stacked on a deck of cards in the
 * bottom-right corner, tilted and edge-on. A scroll-scrubbed timeline deals
 * them out one at a time: each word climbs an arc toward the baseline, flips
 * face-up, and settles with a small fan tilt so the finished line reads like a
 * dealt hand of cards.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the deal lags behind the scroll
const DEAL_LEN = 0.34; // each word's flight length on the 0–1 timeline
const ARC_SHARE = 0.55; // share of the flight spent climbing the arc
const DECK_TILT = 14; // degrees a word keeps while it waits on the deck
const FLIP_FROM = 78; // starting rotationY: near edge-on, like a card on its side
const FAN_ROT = [-2.5, 1.8, -1.4, 2.2, -1]; // final per-word tilts, the fan
const FAN_Y = [5, -4, 6, -3, 4]; // final per-word nudges off the baseline
// ---------------------------------------------------------------------------------------------

const h1 = document.querySelector('[data-headline]');
const deck = document.querySelector('.deck');
const topCard = document.querySelector('.deck i:last-child');
const countEl = document.querySelector('[data-count]');
const stateEl = document.querySelector('[data-state]');

const text = h1.textContent.trim();
h1.setAttribute('aria-label', text);
h1.textContent = '';
const words = [];
text.split(' ').forEach((word, i, all) => {
  const span = document.createElement('span');
  span.className = 'wd';
  span.textContent = word + (i < all.length - 1 ? ' ' : '');
  span.setAttribute('aria-hidden', 'true');
  h1.appendChild(span);
  words.push(span);
  span.style.zIndex = String(all.length - i); // the first word dealt is the top card
});

let tl = null;

function build() {
  if (tl) {
    tl.scrollTrigger.kill();
    tl.kill();
  }
  const h1Rect = h1.getBoundingClientRect();
  const deckRect = deck.getBoundingClientRect();
  const deckX = deckRect.left + deckRect.width / 2 - h1Rect.left;
  const deckY = deckRect.top + deckRect.height / 2 - h1Rect.top;

  const n = words.length;
  words.forEach((wd, i) => {
    const cx = wd.offsetLeft + wd.offsetWidth / 2;
    const cy = wd.offsetTop + wd.offsetHeight / 2;
    gsap.set(wd, {
      x: deckX - cx,
      y: deckY - cy,
      rotation: DECK_TILT,
      rotationY: FLIP_FROM,
      scale: 0.9,
      transformPerspective: 900,
      transformOrigin: '50% 50%',
    });
  });

  tl = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        let dealt = 0;
        words.forEach((wd, i) => {
          const done = (i / n) * (1 - DEAL_LEN) + DEAL_LEN * 0.85;
          if (self.progress >= done) dealt++;
        });
        countEl.textContent = `HAND ${dealt} / ${n}`;
        stateEl.textContent = dealt === n ? 'your turn' : 'dealing';
      },
    },
  });

  words.forEach((wd, i) => {
    const s = (i / n) * (1 - DEAL_LEN);
    const d = DEAL_LEN;
    const cy = wd.offsetTop + wd.offsetHeight / 2;
    const deckY = deckRect.top + deckRect.height / 2 - h1Rect.top;
    const lift = Math.min(150, Math.abs(deckY - cy) * 0.42 + 40);
    tl.to(wd, { x: 0, duration: d, ease: 'power1.out' }, s);
    tl.to(wd, { rotationY: 0, duration: d * 0.55, ease: 'power2.out' }, s);
    tl.to(wd, { rotation: FAN_ROT[i % FAN_ROT.length], duration: d, ease: 'power1.inOut' }, s);
    tl.to(wd, { scale: 1, duration: d, ease: 'power1.out' }, s);
    // Climb above the line, then drop onto it: the deal arc.
    tl.to(wd, { y: -lift, duration: d * ARC_SHARE, ease: 'sine.out' }, s);
    tl.to(wd, { y: FAN_Y[i % FAN_Y.length], duration: d * (1 - ARC_SHARE), ease: 'sine.in' }, s + d * ARC_SHARE);
  });

  // The top card lifts as the first word leaves the deck.
  tl.to(topCard, { y: -10, duration: 0.08, ease: 'power2.out' }, 0);
  tl.to(topCard, { y: 0, duration: 0.14, ease: 'bounce.out' }, 0.08);
}

document.fonts.ready.then(build);

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 220);
});
