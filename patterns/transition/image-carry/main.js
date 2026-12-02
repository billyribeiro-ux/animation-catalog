/**
 * Shared-image carry transition powered by GSAP Flip.
 *
 * A single figure element is reparented between the index card slot and the full-height hero
 * slot of the detail view while Flip interpolates its exact bounds and border radius, keeping
 * the photograph continuously visible as the surrounding layout crossfades.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.36; // seconds for the image to carry between slots
const EASE = 'sine.inOut';
const CHROME_SHIFT = 22; // px vertical travel for fading copy blocks
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const slots = [...document.querySelectorAll('[data-slot]')];
const carrier = document.querySelector('[data-carrier]');
const triggers = [...document.querySelectorAll('[data-trigger]')];

let current = 0;
let busy = false;

const bgOf = (index) => views[index].querySelector('[data-bg]');
const chromeOf = (index) => [...views[index].querySelectorAll('[data-chrome]')];

gsap.set(views[0], { zIndex: 2, pointerEvents: 'auto' });
gsap.set(views[1], { zIndex: 1, pointerEvents: 'none' });
gsap.set(bgOf(0), { opacity: 1 });
gsap.set(bgOf(1), { opacity: 0 });
gsap.set(chromeOf(0), { opacity: 1, y: 0 });
gsap.set(chromeOf(1), { opacity: 0, y: CHROME_SHIFT });

function carryTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const prevIndex = current;
  const outgoingBg = bgOf(prevIndex);
  const incomingBg = bgOf(nextIndex);
  const outgoingChrome = chromeOf(prevIndex);
  const incomingChrome = chromeOf(nextIndex);

  // Record exact geometry and radius before reparenting the shared image.
  const state = Flip.getState(carrier, { props: 'borderRadius' });

  // Place incoming view above outgoing so the reparented carrier always rides on top.
  gsap.set(views[prevIndex], { zIndex: 2, pointerEvents: 'none' });
  gsap.set(views[nextIndex], { zIndex: 3, pointerEvents: 'none' });

  slots[nextIndex].appendChild(carrier);
  carrier.classList.toggle('is-hero', nextIndex === 1);

  const flipTween = Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    scale: false,
    simple: true,
  });

  const tl = gsap.timeline({
    onComplete() {
      current = nextIndex;
      gsap.set(outgoingBg, { opacity: 0 });
      gsap.set(views[prevIndex], { zIndex: 1, pointerEvents: 'none' });
      gsap.set(views[nextIndex], { zIndex: 2, pointerEvents: 'auto' });
      busy = false;
    },
  });

  tl.add(flipTween, 0);
  tl.to(outgoingChrome, { opacity: 0, y: -CHROME_SHIFT * 0.7, duration: DURATION * 0.36, ease: 'power2.in' }, 0);
  tl.to(incomingBg, { opacity: 1, duration: DURATION * 0.56, ease: 'power2.inOut' }, DURATION * 0.14);
  tl.fromTo(
    incomingChrome,
    { opacity: 0, y: CHROME_SHIFT },
    { opacity: 1, y: 0, duration: DURATION * 0.52, ease: 'power3.out', stagger: 0.05 },
    DURATION * 0.48,
  );
}

triggers.forEach((button) => {
  button.addEventListener('click', () => carryTo(current === 0 ? 1 : 0));
});
