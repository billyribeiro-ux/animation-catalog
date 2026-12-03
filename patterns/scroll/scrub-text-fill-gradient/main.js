/**
 * Scrubbed gradient text fill.
 *
 * Two copies of the headline are stacked: a hairline outline below and a gradient-filled
 * copy above (background-clip: text). Scroll progress wipes the top copy with a clip-path
 * inset, so colour pours left to right across the letterforms; a glowing edge line rides the
 * wipe boundary and a readout reports the fill percentage. One scrubbed object holds the
 * progress so the clip, the edge and the readout always agree.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the fill lags behind the scroll
const FILL_WINDOW = [0.05, 0.85]; // timeline span the wipe takes
const EDGE_FADE_AT = 0.8; // timeline position the leading edge fades out
const NOTE_AT = 0.87; // timeline position the footnote surfaces
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.fill-track');
const headline = document.querySelector('[data-headline]');
const grad = document.querySelector('[data-grad]');
const edge = document.querySelector('[data-edge]');
const note = document.querySelector('[data-note]');
const readout = document.querySelector('[data-fill-read]');

const state = { p: 0 };

function render() {
  gsap.set(grad, { clipPath: `inset(-3% ${(1 - state.p) * 100}% -3% -0.5%)` });
  gsap.set(edge, { x: headline.clientWidth * state.p });
  readout.textContent = String(Math.round(state.p * 100)).padStart(3, '0');
}

gsap.set(note, { autoAlpha: 0, y: 10 });
gsap.set(edge, { autoAlpha: 1 });
render();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(state, {
    p: 1,
    ease: 'none',
    duration: FILL_WINDOW[1] - FILL_WINDOW[0],
    onUpdate: render,
  }, FILL_WINDOW[0])
  .to(edge, { autoAlpha: 0, duration: 0.08, ease: 'power1.in' }, EDGE_FADE_AT)
  .to(note, { autoAlpha: 1, y: 0, duration: 0.13, ease: 'power2.out' }, NOTE_AT);
