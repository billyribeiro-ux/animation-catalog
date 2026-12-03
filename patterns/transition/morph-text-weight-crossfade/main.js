/**
 * Morph text weight crossfade transition.
 *
 * Crossfades between two editorial views while simultaneously interpolating the variable font
 * weight ('wght') and width ('wdth') axes of Mona Sans on both the outgoing and incoming display
 * headlines, creating a fluid typographic weight morph.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for the weight morph and crossfade
const EASE = 'power2.inOut';
const STATES = [
  { bg: '#101216', ink: '#f3efe7', wght: 240, wdth: 118 },
  { bg: '#f2ece1', ink: '#141311', wght: 860, wdth: 84 },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const textLayers = gsap.utils.toArray('[data-text]');
const displays = gsap.utils.toArray('[data-display]');
const mediaLayers = gsap.utils.toArray('[data-media]');
const trigger = document.querySelector('[data-trigger]');
const readout = document.querySelector('[data-readout]');

let current = 0;
let busy = false;

function setAxes(el, wght, wdth) {
  el.style.fontVariationSettings = `'wght' ${Math.round(wght)}, 'wdth' ${Math.round(wdth)}`;
}

// Initial state
setAxes(displays[0], STATES[0].wght, STATES[0].wdth);
setAxes(displays[1], STATES[1].wght, STATES[1].wdth);
gsap.set(textLayers[0], { opacity: 1, y: 0 });
gsap.set(textLayers[1], { opacity: 0, y: 18 });
gsap.set(mediaLayers[0], { opacity: 1, scale: 1 });
gsap.set(mediaLayers[1], { opacity: 0, scale: 1.06 });

function morphView() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % STATES.length;
  const fromState = STATES[current];
  const toState = STATES[next];

  const outAxes = { wght: fromState.wght, wdth: fromState.wdth };
  const inAxes = { wght: fromState.wght, wdth: fromState.wdth };
  setAxes(displays[next], inAxes.wght, inAxes.wdth);

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      busy = false;
    },
  });

  tl.to(
    stage,
    {
      backgroundColor: toState.bg,
      color: toState.ink,
      duration: DURATION,
      ease: EASE,
    },
    0
  )
    .to(
      outAxes,
      {
        wght: toState.wght,
        wdth: toState.wdth,
        duration: DURATION * 0.85,
        ease: EASE,
        onUpdate() {
          setAxes(displays[current], outAxes.wght, outAxes.wdth);
        },
      },
      0
    )
    .to(
      inAxes,
      {
        wght: toState.wght,
        wdth: toState.wdth,
        duration: DURATION,
        ease: EASE,
        onUpdate() {
          setAxes(displays[next], inAxes.wght, inAxes.wdth);
          readout.textContent = `WGHT ${Math.round(inAxes.wght)} · WDTH ${Math.round(inAxes.wdth)}`;
        },
      },
      0
    )
    .to(
      textLayers[current],
      {
        opacity: 0,
        y: -18,
        duration: DURATION * 0.65,
        ease: 'power2.inOut',
      },
      0
    )
    .fromTo(
      textLayers[next],
      { opacity: 0, y: 18 },
      {
        opacity: 1,
        y: 0,
        duration: DURATION * 0.75,
        ease: 'power2.out',
      },
      DURATION * 0.25
    )
    .to(
      mediaLayers[current],
      { opacity: 0, scale: 0.96, duration: DURATION * 0.85, ease: EASE },
      0
    )
    .fromTo(
      mediaLayers[next],
      { opacity: 0, scale: 1.06 },
      { opacity: 1, scale: 1, duration: DURATION * 0.9, ease: EASE },
      DURATION * 0.1
    );
}

trigger.addEventListener('click', morphView);
