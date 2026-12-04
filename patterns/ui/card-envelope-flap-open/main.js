/**
 * Envelope open. The flap is a 3D wrapper hinged on the envelope's top edge with a front and
 * a back face; opening swings it up and back past 90 degrees, and the wrapper's z travels
 * behind the envelope plane as it passes vertical, so the rising letter reads in front of
 * the opened flap. The letter is parked behind the pocket (a lower z) and slides up through
 * the V notch. Click again to seal everything back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLAP_TIME = 0.95; // seconds for the flap to swing open
const LETTER_DELAY = 0.5; // seconds after click before the letter starts moving
const LETTER_TIME = 1.3; // seconds for the letter to rise out of the pocket
const LETTER_RISE = 0.62; // fraction of the envelope height the letter climbs
// ---------------------------------------------------------------------------------------------

const envelope = document.querySelector('[data-envelope]');
const flap = envelope.querySelector('.flapwrap');
const letter = envelope.querySelector('.letter');
const seal = envelope.querySelector('.seal');
const pocket = envelope.querySelector('.pocket');
const hint = document.querySelector('[data-hint]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.set(flap, { transformOrigin: '50% 0%', z: 26 });
gsap.set(letter, { z: 2 });
gsap.set(pocket, { z: 24 });
gsap.set(seal, { z: 1 });

const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
tl.to(seal, { scale: 0.72, duration: 0.3 }, 0)
  .to(flap, { rotationX: -178, z: -24, duration: FLAP_TIME }, 0.04)
  .to(letter, { y: () => -envelope.offsetHeight * LETTER_RISE, duration: LETTER_TIME, ease: 'power3.inOut' }, LETTER_DELAY)
  .fromTo(
    letter.querySelectorAll('.lhead, li, .ghostlink'),
    { autoAlpha: 0, y: 14 },
    { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.07 },
    LETTER_DELAY + 0.35
  );

if (reduced) {
  tl.progress(1);
}

let open = false;
function toggle() {
  open = !open;
  hint.textContent = open ? 'Click again to seal it back up' : 'Click the envelope to read this week';
  if (open) tl.play();
  else tl.reverse();
}
envelope.addEventListener('click', toggle);
envelope.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    toggle();
  }
});
