/**
 * Paper fold. A sheet is cut into horizontal segments nested one inside the next, each hinged
 * to the bottom of the one above. Scroll turns every hinge by the same angle in alternating
 * directions, so the sheet folds into a zigzag that swings out toward the viewer and up over
 * the top edge, revealing the page beneath. Faces are shaded as they turn edge-on.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the hinges lag behind the scroll
const SEGMENTS = 5; // horizontal bands the sheet is cut into
const MAX_FOLD = 165; // degrees each hinge turns by the end of the scroll; past 150 the sheet has left the stage
const FOLD = [0.05, 0.95]; // scroll progress over which the hinges turn
const FOLD_EASE = (progress) => progress ** 1.4; // slow start like paper resisting, then a sweep: about 60° at half the scroll
const PERSPECTIVE = 1400; // px; the sheet is viewed from the centre of the stage
const SHADE = { tilted: 0.5, upright: 0.08, back: 0.26 }; // how dark each kind of face gets as the hinges turn
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
scene.style.setProperty('--segments', SEGMENTS);
scene.style.perspective = `${PERSPECTIVE}px`;

// The first segment is in the markup; the rest are nested clones that each show the next band
// of the same sheet (a full-height copy shifted up by its index).
const first = scene.querySelector('[data-seg]');
const template = first.querySelector('[data-sheet]');
const segments = [first];
let parent = first;
for (let index = 1; index < SEGMENTS; index++) {
  const seg = first.cloneNode(false);
  const sheet = template.cloneNode(true);
  sheet.style.top = `${-index * 100}%`;
  const front = document.createElement('div');
  front.className = 'face front';
  front.append(sheet);
  const back = document.createElement('div');
  back.className = 'face back';
  seg.append(front, back);
  parent.append(seg);
  parent = seg;
  segments.push(seg);
}

const fold = { angle: 0 };
const render = () => {
  const sine = Math.sin((fold.angle * Math.PI) / 180);
  segments.forEach((seg, index) => {
    const upright = index % 2 === 1; // even bands tilt with the hinges, odd ones stay facing the viewer
    seg.style.transform = `rotateX(${upright ? -fold.angle : fold.angle}deg)`;
    seg.style.setProperty('--shade', (sine * (upright ? SHADE.upright : SHADE.tilted)).toFixed(3));
  });
  scene.style.setProperty('--shade-back', (sine * SHADE.back).toFixed(3));
};

const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

timeline
  .to(fold, { angle: MAX_FOLD, duration: FOLD[1] - FOLD[0], ease: FOLD_EASE, onUpdate: render }, FOLD[0])
  // Lifts the page out of shadow while the paper leaves; runs to the end so the timeline spans 0–1.
  .to('[data-dim]', { opacity: 0, duration: 1 - 0.08, ease: 'none' }, 0.08)
  .from('.page-copy > *', { y: 40, autoAlpha: 0, duration: 0.2, stagger: 0.05, ease: 'power2.out' }, 0.5)
  .to('[data-cue]', { autoAlpha: 0, duration: 0.08 }, 0.03);
