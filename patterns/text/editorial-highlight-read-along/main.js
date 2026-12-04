/**
 * Karaoke read-along. A highlighter bar sweeps across each sentence of a paragraph in turn,
 * driven by one scrubbed timeline so the scroll position is the reading position. Multi-line
 * sentences keep the sweep with box-decoration-break: clone.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.4; // seconds the highlight lags behind the scroll
const START = 'top 74%'; // when the paragraph begins lighting up
const END = 'bottom 62%'; // when the last sentence completes
const BAR_HEIGHT = 82; // percent of the line the highlighter covers
const BAR_OVERSHOOT = 104; // final width as a percent of the sentence, covering padding
// ---------------------------------------------------------------------------------------------

const sentences = gsap.utils.toArray('.sent');
const from = `0% ${BAR_HEIGHT}%`;
const to = `${BAR_OVERSHOOT}% ${BAR_HEIGHT}%`;

gsap.set(sentences, { backgroundSize: from });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '.readalong', start: START, end: END, scrub: SCRUB },
});

sentences.forEach((sentence, index) => {
  timeline.fromTo(sentence, { backgroundSize: from }, { backgroundSize: to, duration: 1 }, index);
});
