/**
 * Scrim gauze light flip. A gauze scrim hangs motionless over the stage. The front-of-house
 * warm bank fades, the old scene painted on the scrim drains into translucency, the back-of-
 * house cool bank rises, and the new page shines through the same fabric weave. Not one
 * element moves — the whole swap is stagecraft lighting, driven by opacity and a filter only.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WASH_END = 0.7; // when the front warm wash is fully out
const OLD_END = 0.85; // when the old scene has drained into the weave
const GLOW_START = 0.35; // when the back cool bank starts rising
const GLOW_END = 1.25; // when the back bank is fully up
const NEW_END = 1.35; // when the new scene is fully back-lit
const WEAVE_END = 1.45; // when the weave settles at its faint texture level
const WEAVE_REST = 0.07; // opacity the gauze keeps once the flip is done
// ---------------------------------------------------------------------------------------------

const oldView = document.querySelector('[data-old]');
const newView = document.querySelector('[data-new]');
const backglow = document.querySelector('[data-backglow]');
const weave = document.querySelector('[data-weave]');
const wash = document.querySelector('[data-wash]');
const trigger = document.querySelector('[data-trigger]');

gsap.set(newView, { opacity: 0.3 });
gsap.set(oldView, { filter: 'brightness(1) saturate(1)' });
gsap.set(backglow, { opacity: 0 });

const tl = gsap.timeline({ paused: true });
tl.to(wash, { opacity: 0, duration: WASH_END, ease: 'power1.in' }, 0)
  .to(oldView, { opacity: 0.12, filter: 'brightness(0.6) saturate(0.5)', duration: OLD_END - 0.1, ease: 'power2.in' }, 0.1)
  .to(backglow, { opacity: 0.9, duration: GLOW_END - GLOW_START, ease: 'power2.out' }, GLOW_START)
  .to(newView, { opacity: 1, duration: NEW_END - GLOW_START, ease: 'power1.inOut' }, GLOW_START)
  .to(weave, { opacity: WEAVE_REST, duration: WEAVE_END - 0.45, ease: 'power1.inOut' }, 0.45);

let secondAct = false;
trigger.addEventListener('click', () => {
  if (tl.isActive()) return;
  secondAct = !secondAct;
  trigger.textContent = secondAct ? 'Bring the house up' : 'Fade to the second act';
  if (secondAct) tl.play(0);
  else tl.reverse();
});
