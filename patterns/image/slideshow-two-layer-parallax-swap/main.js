/**
 * Two-layer parallax swap.
 *
 * Each photograph is staged twice: a full-bleed background plate and an arch-shaped
 * foreground cutout of the same image at a tighter crop. On a click the outgoing plate
 * and cutout shear apart in opposing directions while the incoming pair slides in from
 * the other side, so the swap reads as two depth layers passing each other.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPREADS = [
  { src: '/assets/depth-color.jpg', caption: 'Tessellated highlands — the valley holds the last of the light.' },
  { src: '/assets/abstract-03.jpg', caption: 'Bar-code sky — weather fronting in across the flats.' },
  { src: '/assets/abstract-06.jpg', caption: 'Slow electricity — a circuit blooming out of season.' },
];
const PLATE_TRAVEL = 15; // % of its own width the background plate slides (zoomed, so no gaps)
const CUTOUT_TRAVEL = 30; // % the foreground cutout slides, in the opposite direction
const CUTOUT_COUNTER = 12; // % of counter-parallax on the image inside the cutout
const DURATION = 1.8; // seconds for the swap
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const groups = [...document.querySelectorAll('[data-group]')];
const counter = document.querySelector('[data-counter]');

const apply = (group, i) => {
  const data = SPREADS[i];
  group.querySelector('[data-plate]').src = data.src;
  group.querySelector('[data-cutout]').src = data.src;
  group.querySelector('[data-cap]').textContent = data.caption;
};

// Static state: group 0 on top showing spread 0, group 1 staged behind with spread 1.
gsap.set('.plate img', { scale: 1.3 });
gsap.set('.cutout img', { scale: 1.45 });
apply(groups[0], 0);
apply(groups[1], 1);
gsap.set(groups[0], { autoAlpha: 1, zIndex: 2 });
gsap.set(groups[1], { autoAlpha: 0, zIndex: 1 });

let active = 0;
let current = 0;
let busy = false;

const swap = () => {
  if (busy) return;
  busy = true;

  const nextIndex = (current + 1) % SPREADS.length;
  const outG = groups[active];
  const inG = groups[1 - active];
  apply(inG, nextIndex);
  gsap.set(inG, { autoAlpha: 1 });
  gsap.set(inG, { zIndex: 2 });
  gsap.set(outG, { zIndex: 1 });

  const tl = gsap.timeline({
    onComplete() {
      active = 1 - active;
      current = nextIndex;
      busy = false;
      counter.textContent = `${String(current + 1).padStart(2, '0')} / ${String(SPREADS.length).padStart(2, '0')}`;
    },
  });

  // Outgoing: the cutout escapes right while the plate drifts left.
  tl.fromTo(outG.querySelector('.plate img'), { xPercent: 0 }, { xPercent: -PLATE_TRAVEL, duration: DURATION, ease: EASE }, 0)
    .fromTo(outG.querySelector('.cutout'), { xPercent: 0 }, { xPercent: CUTOUT_TRAVEL, duration: DURATION, ease: EASE }, 0)
    .fromTo(outG.querySelector('.cutout img'), { xPercent: 0 }, { xPercent: -CUTOUT_COUNTER, duration: DURATION, ease: EASE }, 0)
    // Incoming: mirrored — its plate enters from the right, its cutout from the left.
    .fromTo(inG.querySelector('.plate img'), { xPercent: PLATE_TRAVEL }, { xPercent: 0, duration: DURATION, ease: EASE }, 0)
    .fromTo(inG.querySelector('.cutout'), { xPercent: -CUTOUT_TRAVEL }, { xPercent: 0, duration: DURATION, ease: EASE }, 0)
    .fromTo(inG.querySelector('.cutout img'), { xPercent: -CUTOUT_COUNTER }, { xPercent: 0, duration: DURATION, ease: EASE }, 0)
    // The outgoing spread fades early and the incoming one fades in late, so the mid
    // frames show one arch shearing at a time instead of a double exposure.
    .fromTo(outG, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.6, ease: 'power1.in' }, DURATION * 0.42)
    .fromTo(inG, { autoAlpha: 0.25 }, { autoAlpha: 1, duration: 0.75, ease: 'power1.out' }, DURATION * 0.5);
};

stage.addEventListener('click', swap);
document.querySelector('[data-next]').addEventListener('click', swap);
