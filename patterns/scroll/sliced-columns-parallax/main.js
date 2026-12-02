/**
 * Sliced columns parallax. One photograph is rebuilt from N vertical slices that share a single
 * background image, each positioned so it shows its own column of the picture. Scroll moves every
 * slice along Y at a speed taken from a sine profile across the image (centre fastest), so the
 * picture shears apart, comes back together in the middle of the run and shears the other way.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLICES = 9; // columns the image is cut into
const OVERSCAN = 0.2; // fraction of the stage height each column extends above and below the frame
const EDGE = 0.35; // speed of the outer columns relative to the centre column
const RUN = 300; // scroll distance, in % of the viewport, of the whole shear
const SCRUB = 1; // seconds the slices lag behind the scroll
const IMAGE = '/assets/abstract-05.jpg';
const IMAGE_RATIO = 1.6; // width / height of the source image
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const slices = [...document.querySelectorAll('.slice')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// Speed profile: a half sine across the image, lifted so the outer columns still move a little.
slices.forEach((slice, index) => {
  slice.dataset.speed = (EDGE + (1 - EDGE) * Math.sin((Math.PI * index) / (SLICES - 1))).toFixed(4);
  slice.style.backgroundImage = `url('${IMAGE}')`;
});

// Size every column and give it the matching window into the shared image.
function layout() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const overscan = Math.round(height * OVERSCAN);
  const columnHeight = height + overscan * 2;

  // Cover the whole composite (stage width x column height) without distortion, centred.
  let bgHeight = columnHeight;
  let bgWidth = bgHeight * IMAGE_RATIO;
  if (bgWidth < width) {
    bgWidth = width;
    bgHeight = bgWidth / IMAGE_RATIO;
  }
  const cropX = (bgWidth - width) / 2;
  const cropY = (bgHeight - columnHeight) / 2;

  stage.style.setProperty('--overscan', `${overscan}px`);
  const step = width / SLICES;
  slices.forEach((slice, index) => {
    const x = index * step;
    slice.style.left = `${x}px`;
    slice.style.width = `${Math.ceil(step) + 1}px`; // one pixel of overlap hides hairline seams
    slice.style.backgroundSize = `${bgWidth}px ${bgHeight}px`;
    slice.style.backgroundPosition = `${-x - cropX}px ${-cropY}px`;
  });
}

ScrollTrigger.addEventListener('refreshInit', layout);
window.addEventListener('resize', layout);
layout();

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: stage,
    start: 'top top',
    end: () => `+=${(window.innerHeight * RUN) / 100}`,
    pin: true,
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

// Every slice starts shifted up by its reach and ends shifted down by the same amount, so the
// picture is sheared one way at the top, whole at 50% and sheared the other way at the end.
slices.forEach((slice) => {
  const reach = () => stage.clientHeight * OVERSCAN * Number(slice.dataset.speed);
  timeline.fromTo(slice, { y: () => -reach() }, { y: () => reach() }, 0);
});
