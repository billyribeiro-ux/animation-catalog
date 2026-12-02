/**
 * Split colour: the letters of a headline alternate between two colours. As you scroll, a wave
 * runs through the first line and then back through the second, and every letter it reaches
 * trades its colour for the other one, flashing a third colour at the moment of handover.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const COLOR_A = '#1f3fc4'; // cobalt: the 1st, 3rd, 5th… letter
const COLOR_B = '#e4472b'; // vermilion: the 2nd, 4th, 6th… letter
const COLOR_HOT = '#f2c300'; // flash at the wave front while a letter changes hands
const TURN = 0.04; // share of the scroll track one letter takes to flip
const WAVE = 0.3; // share of the track one line's wave takes
const LAG = 0.04; // pause between the first line finishing and the answer setting out
const SCRUB = 0.5; // seconds the wave lags behind the scroll
// ---------------------------------------------------------------------------------------------

const FIRST_LINE = 4; // letters in "CALL"; the rest belong to the answer
const headline = document.querySelector('.headline');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, {
    type: 'words,chars',
    onSplit(self) {
      // Each letter's colour is a pure function of its own 0–1 progress, so scrubbing back and
      // forth always lands on the same colour.
      const letters = self.chars.map((el, index) => {
        const from = index % 2 ? COLOR_B : COLOR_A;
        const to = index % 2 ? COLOR_A : COLOR_B;
        const rush = gsap.utils.interpolate(from, COLOR_HOT);
        const settle = gsap.utils.interpolate(COLOR_HOT, to);
        const state = { p: 0 };
        const paint = () => {
          el.style.color = state.p < 0.5 ? rush(state.p * 2) : settle((state.p - 0.5) * 2);
        };
        paint();
        return { state, paint, line: index < FIRST_LINE ? 0 : 1 };
      });

      const tl = gsap.timeline({
        scrollTrigger: { trigger: '.track', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
      });
      [0, 1].forEach((line) => {
        const row = letters.filter((letter) => letter.line === line);
        const order = line === 0 ? row : row.reverse(); // the answer comes back from the right
        const start = line === 0 ? 0 : WAVE + TURN + LAG;
        order.forEach((letter, i) => {
          tl.to(letter.state, { p: 1, duration: TURN, ease: 'none', onUpdate: letter.paint }, start + (i / (order.length - 1)) * WAVE);
        });
      });
      tl.to({ t: 0 }, { t: 1, duration: 1 - tl.duration(), ease: 'none' }); // hold the result
      return tl;
    },
  });
  if (reduced) split.revert();
});
