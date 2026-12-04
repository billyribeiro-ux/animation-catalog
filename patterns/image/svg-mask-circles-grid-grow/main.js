/**
 * Circles-grid grow. A matrix of circles lives inside an SVG <mask> over a photograph. Scroll
 * scrubs one timeline in which every circle's radius grows from zero; the stagger is keyed to
 * each circle's distance from the viewport centre, so a dilation wave rolls outward and the
 * circles finally overlap into one seamless image.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // circles across
const ROWS = 5; // circles down
const SPREAD = 0.45; // timeline seconds for the wave to reach the last circle
const GROW = 0.5; // timeline seconds one circle takes to dilate
const PAD = 2; // extra pixels past the exact merge radius, to hide seams
const SCRUB = 1.0; // seconds the reveal lags behind the scroll
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const circleGroup = document.querySelector('[data-circles]');
const fill = document.querySelector('[data-fill]');
const count = document.querySelector('[data-count]');

const circles = [];
let W = 0;
let H = 0;
let timeline = null;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  photo.setAttribute('width', W);
  photo.setAttribute('height', H);
  circleGroup.replaceChildren();
  circles.length = 0;
  const cellW = W / COLS;
  const cellH = H / ROWS;
  const maxDistance = Math.hypot(W / 2, H / 2);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', Math.round((col + 0.5) * cellW));
      circle.setAttribute('cy', Math.round((row + 0.5) * cellH));
      circle.setAttribute('fill', '#fff');
      circle.setAttribute('r', 0);
      circle._merge = Math.hypot(cellW, cellH) / 2 + PAD; // radius at which neighbours touch
      const dx = (col + 0.5) * cellW - W / 2;
      const dy = (row + 0.5) * cellH - H / 2;
      circle._delay = (Math.hypot(dx, dy) / maxDistance) * SPREAD;
      circleGroup.appendChild(circle);
      circles.push(circle);
    }
  }
}

function build() {
  if (timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
  }
  circles.forEach((circle) => gsap.set(circle, { attr: { r: 0 } }));

  timeline = gsap.timeline({
    defaults: { ease: 'power1.inOut' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        gsap.set(fill, { scaleX: self.progress });
        const open = circles.filter((circle) => self.progress > (circle._delay + GROW * 0.5) / (SPREAD + GROW)).length;
        count.textContent = `${String(open).padStart(2, '0')} / ${circles.length}`;
      },
    },
  });
  circles.forEach((circle) => {
    timeline.to(circle, { attr: { r: circle._merge }, duration: GROW }, circle._delay);
  });
}

let resizeId = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeId);
  resizeId = setTimeout(() => {
    layout();
    build();
    ScrollTrigger.refresh();
  }, 160);
});

layout();
build();
