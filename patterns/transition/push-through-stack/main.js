/**
 * Push through stack. Cards rest on a deck with the edges of the cards behind them showing
 * above. On a click the front card tips back and leaves through the top edge while the card
 * behind steps forward into its place; once the front card is gone it drops back onto the
 * rear of the deck, so there is always a next card and a way back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PEEK = 16; // pixels of a card that show above the card in front of it
const NARROW = 0.977; // scaleX of a card at rest behind another
const EXIT = 1.05; // seconds for the front card to leave
const TILT = 12; // degrees the front card tips back as it leaves
const SHRINK = 0.96; // scale of the front card at the end of its exit
const STEP_AT = 0.15; // seconds after the click that the card behind starts forward
const STEP = 1.1; // seconds for the card behind to reach the front
const RESTACK = 0.6; // seconds for the card that left to drop back onto the rear
const EXIT_EASE = 'power2.in';
const STEP_EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const views = [...stage.querySelectorAll('[data-view]')];
// Where a card rests behind another: lifted by PEEK and a touch narrower, hinged at its top.
const BACK = { y: -PEEK, scaleX: NARROW, scaleY: 1, rotationX: 0, transformOrigin: '50% 0%' };

let current = 0;
let moving = false;

// The deck at rest: the first card in front, the second and the blank behind it peeking above.
// The second card comes later in the markup, so the front card needs the higher stack level.
gsap.set(views[0], { zIndex: 3 });
gsap.set(views[1], BACK);
gsap.set(stage.querySelector('.ghost'), { ...BACK, y: -PEEK * 2 + 4, scaleX: NARROW * 0.977 });

// Bring one card to the front; the one in front of it goes to the rear.
function push(index) {
  if (moving || index === current) return;
  moving = true;
  const from = views[current];
  const to = views[index];
  const duration = reduceMotion ? 0.01 : 1;
  gsap.set(from, { zIndex: 3, transformOrigin: '50% 100%' });
  gsap.set(to, { zIndex: 2 });
  gsap
    .timeline({ onComplete() {
      moving = false;
    } })
    // The front card tips back and leaves through the top edge.
    .to(from, { yPercent: -112, rotationX: TILT, scale: SHRINK, duration: EXIT * duration, ease: EXIT_EASE }, 0)
    // The card behind steps forward into its place.
    .to(to, { y: 0, scaleX: 1, duration: STEP * duration, ease: STEP_EASE }, STEP_AT * duration)
    // The card that left settles back onto the rear of the deck.
    .set(from, { zIndex: 1, ...BACK }, EXIT * duration + 0.02)
    .to(from, { yPercent: 0, duration: RESTACK * duration, ease: 'power2.out' }, EXIT * duration + 0.02);
  current = index;
}

stage.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-go]');
  if (trigger) push(Number(trigger.dataset.go));
});
