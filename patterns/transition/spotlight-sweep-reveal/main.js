/**
 * Spotlight sweep reveal transition.
 *
 * Sweeps a 45-degree luminous beam from top-left to bottom-right along the line x + y = d while
 * revealing the incoming scene directly behind it via a synchronized polygon clip-path wake.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.15; // seconds for the diagonal beam to cross the viewport
const BEAM_MARGIN = 260; // extra pixels before top-left and past bottom-right
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const beam = document.querySelector('[data-beam]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');
const actEl = document.querySelector('[data-act]');

const META = [
  { act: 'Cue 01 / 02 · Nocturne', btn: 'Sweep to Overture' },
  { act: 'Cue 02 / 02 · Overture', btn: 'Sweep to Nocturne' },
];

let active = 0;
let busy = false;

function positionBeam(d) {
  const half = d * 0.5;
  beam.style.transform = `translate(-50%, -50%) translate(${half.toFixed(1)}px, ${half.toFixed(1)}px) rotate(45deg)`;
}

function sweepReveal() {
  if (busy) return;
  busy = true;

  const outEl = scenes[active];
  const next = 1 - active;
  const inEl = scenes[next];
  const span = window.innerWidth + window.innerHeight;
  const state = { d: -BEAM_MARGIN };

  gsap.set(outEl, { zIndex: 2, autoAlpha: 1, clipPath: 'none' });
  gsap.set(inEl, { zIndex: 3, autoAlpha: 1, clipPath: 'polygon(0px 0px, 0px 0px, 0px 0px)' });
  positionBeam(state.d);

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(outEl, { zIndex: 1, autoAlpha: 0, clipPath: 'none' });
      gsap.set(inEl, { zIndex: 2, clipPath: 'none' });
      gsap.set(beam, { opacity: 0 });
      active = next;
      document.body.classList.toggle('is-champagne', next === 1);
      actEl.textContent = META[next].act;
      labelEl.textContent = META[next].btn;
      busy = false;
    },
  });

  tl.to(beam, { opacity: 1, duration: DURATION * 0.16, ease: 'power2.out' }, 0)
    .to(beam, { opacity: 0, duration: DURATION * 0.22, ease: 'power2.in' }, DURATION * 0.78)
    .to(
      state,
      {
        d: span + BEAM_MARGIN,
        duration: DURATION,
        ease: EASE,
        onUpdate() {
          const d = Math.max(0, state.d);
          inEl.style.clipPath = `polygon(0px 0px, ${d.toFixed(1)}px 0px, 0px ${d.toFixed(1)}px)`;
          positionBeam(state.d);
        },
      },
      0
    );
}

trigger.addEventListener('click', sweepReveal);
