/**
 * Strike through draw: each claim in an errata list has a red line drawn through it, left to
 * right with a hand-held tilt, while the text dims to a struck-out gray. The drawing is
 * scrubbed by scroll, so strikes draw and retract as the reader moves. Starting states are set
 * before the timeline; the timeline only carries motion.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STRIKE_SPAN = 0.1; // timeline span one strike takes, on the article's 0–1 scale
const ANGLE = -1.6; // degrees of hand-held tilt on every line
const DIM = 0.38; // opacity a claim settles at once struck
const STARTS = [0.06, 0.21, 0.36, 0.51, 0.66]; // timeline moment each claim is struck
const SCRUB = 0.5; // seconds the strikes lag the scroll
// ---------------------------------------------------------------------------------------------

const claims = gsap.utils.toArray('[data-claim]');
const lines = claims.map((claim) => claim.querySelector('[data-strike]'));

gsap.set(lines, { scaleX: 0, transformOrigin: '0% 50%', rotation: ANGLE });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.sheet',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

claims.forEach((claim, index) => {
  const at = STARTS[index % STARTS.length];
  timeline.to(lines[index], { scaleX: 1, duration: STRIKE_SPAN * 0.72, ease: 'power2.out' }, at);
  timeline.to(
    claim.querySelector('.claim-text'),
    { opacity: DIM, duration: STRIKE_SPAN * 0.5 },
    at + STRIKE_SPAN * 0.5
  );
});
