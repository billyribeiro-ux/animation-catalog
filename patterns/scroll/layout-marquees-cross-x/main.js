/**
 * Crossing marquees: two oversized typography bands are tilted into an X — one solid accent,
 * one outlined — and scrubbed with the scroll. Each band travels along its own diagonal so the
 * blades meet at the viewport centre mid-scroll and pass through each other, while their inner
 * text strips slide in opposite directions like two counter-running tickers.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILT_A = 12; // degrees the accent band is tilted
const TILT_B = -12; // degrees the outlined band is tilted
const SWEEP_X = 42; // vw each band sweeps across horizontally
const SWEEP_Y = 19; // vh each band sweeps across vertically
const END_AT = '+=240%'; // scroll distance the crossing is scrubbed over
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const stripA = document.querySelector('[data-strip-a]');
const stripB = document.querySelector('[data-strip-b]');

// Bands sit centred on the stage; the scrub sweeps them along their own diagonals so they
// cross exactly at the middle of the move. The stage is untransformed — the bands carry the
// rotation — so the trigger's measured box never shifts.
gsap.set('[data-band-a]', { xPercent: -50, yPercent: -50, rotation: TILT_A });
gsap.set('[data-band-b]', { xPercent: -50, yPercent: -50, rotation: TILT_B });

const stripTravel = () => {
  const chunk = stripA.querySelector('.chunk');
  return chunk ? chunk.getBoundingClientRect().width * 1.15 : 200;
};

const tl = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: { trigger: stage, start: 'top top', end: END_AT, pin: true, scrub: true, anticipatePin: 1, invalidateOnRefresh: true },
});

tl.fromTo('[data-band-a]', { x: `${-SWEEP_X}vw`, y: `${-SWEEP_Y}vh` }, { x: `${SWEEP_X}vw`, y: `${SWEEP_Y}vh` }, 0)
  .fromTo('[data-band-b]', { x: `${-SWEEP_X}vw`, y: `${SWEEP_Y}vh` }, { x: `${SWEEP_X}vw`, y: `${-SWEEP_Y}vh` }, 0)
  .fromTo(stripA, { x: 0 }, { x: () => -stripTravel() }, 0)
  .fromTo(stripB, { x: () => -stripTravel() }, { x: 0 }, 0);
