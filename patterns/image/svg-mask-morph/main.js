/**
 * SVG mask morph. The photograph sits in an inline SVG behind a mask whose content is one
 * path. Scroll scrubs that path through a series of shapes (a porthole, a worn stone, a soft
 * rounded plate, the full frame), so the picture is uncovered by a shape in motion.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(ScrollTrigger, MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
// Closed shapes in a 1000 x 740 box, each twelve cubic segments from the top, clockwise.
const SHAPES = {
  porthole: 'M770.0 94.0 C779.6 94.0 794.7 98.0 803.0 102.8 C811.3 107.6 822.4 118.7 827.2 127.0 C832.0 135.3 836.0 150.4 836.0 160.0 C836.0 169.6 832.0 184.7 827.2 193.0 C822.4 201.3 811.3 212.4 803.0 217.2 C794.7 222.0 779.6 226.0 770.0 226.0 C760.4 226.0 745.3 222.0 737.0 217.2 C728.7 212.4 717.6 201.3 712.8 193.0 C708.0 184.7 704.0 169.6 704.0 160.0 C704.0 150.4 708.0 135.3 712.8 127.0 C717.6 118.7 728.7 107.6 737.0 102.8 C745.3 98.0 760.4 94.0 770.0 94.0 Z',
  stone: 'M500.0 137.4 C539.2 142.3 591.9 140.5 625.0 155.6 C658.0 170.6 704.8 209.5 727.0 241.0 C749.1 272.5 778.3 334.5 777.2 372.0 C776.2 409.5 743.7 470.3 719.9 499.0 C696.1 527.6 645.8 546.6 613.8 569.1 C581.8 591.6 535.9 648.6 500.0 653.4 C464.1 658.3 399.0 624.9 367.0 602.4 C335.0 580.0 295.5 532.5 280.1 499.0 C264.7 465.4 262.3 409.5 261.2 372.0 C260.2 334.5 259.3 277.3 273.0 241.0 C286.8 204.6 322.8 137.3 355.8 122.2 C388.8 107.2 460.8 132.6 500.0 137.4 Z',
  soft: 'M500.0 64.0 C545.2 64.0 620.5 76.5 655.3 100.9 C690.2 125.4 725.2 192.7 739.2 231.9 C753.3 271.0 752.0 329.8 752.0 370.0 C752.0 410.2 753.3 469.0 739.2 508.1 C725.2 547.3 690.2 614.6 655.3 639.1 C620.5 663.5 545.2 676.0 500.0 676.0 C454.8 676.0 379.5 663.5 344.7 639.1 C309.8 614.6 274.8 547.3 260.8 508.1 C246.7 469.0 248.0 410.2 248.0 370.0 C248.0 329.8 246.7 271.0 260.8 231.9 C274.8 192.7 309.8 125.4 344.7 100.9 C379.5 76.5 454.8 64.0 500.0 64.0 Z',
  plate: 'M18 0 H982 C992 0 1000 8 1000 18 V722 C1000 732 992 740 982 740 H18 C8 740 0 732 0 722 V18 C0 8 8 0 18 0 Z',
};
const ORDER = ['porthole', 'stone', 'soft', 'plate']; // the shapes in scroll order
const HOLD = 0.55; // time rested on each shape before the next morph, a morph being 1
const EASE = 'power1.inOut'; // shape of each morph between two rests
const SCRUB = 1; // seconds the morph lags behind the scroll
// ---------------------------------------------------------------------------------------------

const steps = [...document.querySelectorAll('.steps li')];
const morphs = ORDER.slice(1);

// One scrubbed timeline: a morph, a rest, a morph, a rest, a last morph to the full plate.
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
morphs.forEach((name, at) => {
  timeline.to('[data-shape]', { duration: 1, morphSVG: SHAPES[name], ease: EASE }, at === 0 ? 0 : `+=${HOLD}`);
});
const children = timeline.getChildren(false);

// The step list follows whichever shape is more than half arrived.
let drawn = -1;
gsap.ticker.add(() => {
  if (timeline.progress() === drawn) return;
  drawn = timeline.progress();
  const at = children.filter((child) => child.progress() > 0.5).length;
  steps.forEach((step, index) => step.classList.toggle('is-active', index === Math.min(at, steps.length - 1)));
});
