/**
 * Spotlight page: the page sits dim in the dark and a warm pool of light follows the pointer.
 * A fully lit clone of the page is stacked over the dim one and masked by a radial gradient
 * whose centre is driven from CSS variables, so only what the light touches becomes readable.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 260; // px, half-height of the light pool at rest
const WIDTH = 1.3; // pool width as a multiple of its height
const FOLLOW = 0.16; // per-frame catch-up of the light at 60 fps; lower drags further behind
const BREATH = 0.07; // share of RADIUS the pool breathes in and out while the pointer rests
const SWAY = 4; // px the pool drifts around a resting pointer, like a hand-held lamp
const FLICKER = 0.18; // share of halo brightness the lamp flickers by
const FADE = 0.6; // seconds for the light to come up, or go out when the pointer leaves
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const room = document.querySelector('.room');
const page = document.querySelector('.page');

// Without a fine pointer (touch, or no pointer at all) the page simply stays lit.
if (finePointer && !reducedMotion) {
  document.documentElement.classList.add('spot');

  const lit = page.cloneNode(true);
  lit.classList.add('page--lit');
  lit.setAttribute('aria-hidden', 'true');
  room.append(lit);

  const lamp = document.createElement('div');
  lamp.className = 'lamp';
  lamp.setAttribute('aria-hidden', 'true');
  document.body.append(lamp);

  const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const light = { ...pointer };
  let seen = false;

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!seen) {
        // First movement: the light switches on under the pointer instead of sliding in.
        seen = true;
        Object.assign(light, pointer);
        gsap.to([lit, lamp], { opacity: 1, duration: FADE, ease: 'power2.out' });
      }
    },
    { passive: true },
  );

  // No further move arrives once the pointer has left the window: put the light out then.
  document.documentElement.addEventListener('pointerleave', () => {
    seen = false;
    gsap.to([lit, lamp], { opacity: 0, duration: FADE * 0.7, ease: 'power2.in' });
  });

  gsap.ticker.add((time) => {
    const catchUp = 1 - Math.pow(1 - FOLLOW, gsap.ticker.deltaRatio(60));
    light.x += (pointer.x - light.x) * catchUp;
    light.y += (pointer.y - light.y) * catchUp;

    // A hand-held lamp is never perfectly still: the pool breathes and sways, and the
    // halo flickers a little.
    const radius = RADIUS * (1 + Math.sin(time * 1.4) * BREATH);
    const x = light.x + Math.sin(time * 0.9) * SWAY;
    const y = light.y + Math.cos(time * 1.3) * SWAY;
    const flicker = 1 - FLICKER * (0.5 + 0.5 * Math.sin(time * 5.1) * Math.sin(time * 2.3));

    // The lamp is fixed to the viewport; the masked page scrolls with the document.
    const bounds = room.getBoundingClientRect();
    const place = (element, px, py) => {
      element.style.setProperty('--x', `${px}px`);
      element.style.setProperty('--y', `${py}px`);
      element.style.setProperty('--r', `${radius}px`);
      element.style.setProperty('--w', `${radius * WIDTH}px`);
    };
    lamp.style.setProperty('--flicker', flicker.toFixed(3));
    place(lamp, x, y);
    place(lit, x - bounds.left, y - bounds.top);
  });
}
