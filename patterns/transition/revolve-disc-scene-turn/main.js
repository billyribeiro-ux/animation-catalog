/**
 * Stage revolve page transition. The deck spins 180 degrees on a tilted revolve: the old
 * scene rides off one side while the new half arrives home, deck seams and spike tape
 * catching the light as the turn passes through the shear.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN = 1.5;        // seconds for the main 176 degree turn
const SPIN_DELAY = 0.35; // seconds between the click and the turn
const BRAKE = 0.75;      // seconds of slow braking drift over the last 4 degrees
const SWAP_AT = 1.85;    // seconds into the pass the deck captions swap
// ---------------------------------------------------------------------------------------------

const disc = document.querySelector('[data-disc]');
const wobble = document.querySelector('[data-wobble]');
const caption = document.querySelector('[data-caption]');
const glareA = document.querySelector('.half-a .glare');
const glareB = document.querySelector('.half-b .glare');
const trigger = document.querySelector('.revolve-trigger');

const CAPTIONS = [
  'On deck · Act I — the orchard at dusk',
  'On deck · Act II — the ballroom, midnight',
];

let act = 0;
let pass = null;

gsap.set(glareA, { opacity: 0 });
gsap.set(glareB, { opacity: 0 });

// The deck never quite rests: a slow house-light wobble and a light sweep keep it alive.
gsap.to(wobble, { rotation: 2, duration: 2, ease: 'sine.inOut', yoyo: true, repeat: -1 });

function runPass() {
  if (pass) return;
  const next = (act + 1) % 2;
  const leaving = act === 0 ? glareA : glareB;
  pass = gsap.timeline({
    onComplete() {
      pass = null;
      act = next;
    },
  });
  pass
    .to(disc, { rotation: '+=176', duration: SPIN, ease: 'power2.inOut' }, SPIN_DELAY)
    .to(disc, { rotation: '+=4', duration: BRAKE, ease: 'power1.out' }, SPIN_DELAY + SPIN)
    .fromTo(leaving, { opacity: 0 }, { opacity: 0.65, duration: 0.22, ease: 'power1.in' }, SPIN_DELAY)
    .to(leaving, { opacity: 0, duration: 0.34, ease: 'power1.out' }, SPIN_DELAY + 0.28)
    .to(caption, { autoAlpha: 0, y: -8, duration: 0.16, ease: 'power1.in' }, SWAP_AT)
    .add(() => {
      caption.textContent = CAPTIONS[next];
    }, SWAP_AT + 0.17)
    .fromTo(caption, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.22, ease: 'power1.out' }, SWAP_AT + 0.19);
}

trigger.addEventListener('click', runPass);
