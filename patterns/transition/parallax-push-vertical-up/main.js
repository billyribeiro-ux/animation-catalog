/**
 * Vertical parallax push transition.
 *
 * The incoming view pushes upward from the bottom edge of the viewport at full travel while
 * the outgoing view recedes upward at half speed and darkens slightly, creating tactile
 * stacked-sheet depth between full-bleed editorial pages.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for the full vertical push handoff
const PARALLAX_RATIO = 0.5; // outgoing view travels this fraction of the viewport upward
const OUTGOING_DIM = 0.42; // scrim opacity applied to the receding view
const IMAGE_SHIFT = 14; // percentage counter-shift on the incoming image for depth
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const trigger = document.querySelector('[data-transition-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const counter = document.querySelector('[data-counter]');

let current = 0;
let animating = false;

gsap.set(scenes[0], { yPercent: 0, zIndex: 2, autoAlpha: 1 });
gsap.set(scenes[1], { yPercent: 100, zIndex: 1, autoAlpha: 0 });

function pushNext() {
  if (animating) return;
  animating = true;

  const outgoing = scenes[current];
  const next = (current + 1) % scenes.length;
  const incoming = scenes[next];
  const outScrim = outgoing.querySelector('[data-scrim]');
  const inScrim = incoming.querySelector('[data-scrim]');
  const outImg = outgoing.querySelector('img');
  const inImg = incoming.querySelector('img');

  outgoing.classList.remove('is-incoming');
  incoming.classList.add('is-incoming');

  gsap.set(outgoing, { zIndex: 1 });
  gsap.set(incoming, { yPercent: 100, zIndex: 3, autoAlpha: 1 });
  gsap.set(inScrim, { opacity: 0 });
  gsap.set(inImg, { yPercent: -IMAGE_SHIFT, scale: 1.04 });

  counter.textContent = next === 0 ? '01 / 02' : '02 / 02';
  btnLabel.textContent = next === 0 ? 'Next Project ↑' : 'Previous Project ↑';
  trigger.classList.toggle('is-forest', next === 1);

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(outgoing, { yPercent: 100, zIndex: 1, autoAlpha: 0 });
      gsap.set(outScrim, { opacity: 0 });
      gsap.set(outImg, { scale: 1, yPercent: 0 });
      gsap.set(incoming, { zIndex: 2 });
      current = next;
      animating = false;
    },
  });

  tl.to(
    incoming,
    { yPercent: 0, duration: DURATION, ease: EASE },
    0
  )
    .to(
      outgoing,
      { yPercent: -100 * PARALLAX_RATIO, duration: DURATION, ease: EASE },
      0
    )
    .to(
      outScrim,
      { opacity: OUTGOING_DIM, duration: DURATION, ease: 'power1.inOut' },
      0
    )
    .to(
      outImg,
      { scale: 1.07, duration: DURATION, ease: EASE },
      0
    )
    .to(
      inImg,
      { yPercent: 0, scale: 1, duration: DURATION, ease: EASE },
      0
    );
}

trigger.addEventListener('click', pushNext);
