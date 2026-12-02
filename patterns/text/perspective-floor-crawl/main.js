/**
 * Perspective Floor Crawl.
 * Typography rests on a CSS 3D rotated floor plane beneath a top horizon fade mask, and a
 * scrubbed ScrollTrigger timeline glides the copy continuously toward the vanishing point.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILT_DEG = 52; // X-axis tilt of the receding floor plane in degrees
const PERSPECTIVE_PX = 480; // CSS perspective distance for the horizon foreshortening
const FLOOR_DEPTH = 920; // pixel length of the tilted perspective floor strip
const SCRUB = 0.85; // seconds the crawl lags smoothly behind scroll
const START_OFFSET = 0.28; // starting fraction down the floor strip where the headline begins
const END_OFFSET = 0.88; // ending fraction down the floor strip where the closing line rests
// ---------------------------------------------------------------------------------------------

const mask = document.querySelector('[data-mask]');
const plane = document.querySelector('[data-plane]');
const crawl = document.querySelector('[data-crawl]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

mask.style.perspective = `${PERSPECTIVE_PX}px`;
plane.style.height = `${FLOOR_DEPTH}px`;
plane.style.transform = `translateX(-50%) rotateX(${TILT_DEG}deg)`;

let timeline = null;

function build() {
  if (timeline) {
    timeline.scrollTrigger.kill();
    timeline.kill();
  }

  const height = crawl.scrollHeight;
  const startY = Math.round(FLOOR_DEPTH * START_OFFSET);
  const endY = Math.round(FLOOR_DEPTH * END_OFFSET - height);

  gsap.set(crawl, { y: startY });

  timeline = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        gsap.set(fill, { scaleX: self.progress });
        readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
      },
    },
  });

  timeline.to(crawl, { y: endY }, 0);
}

document.fonts.ready.then(() => {
  build();
  ScrollTrigger.refresh();
});

window.addEventListener('resize', () => {
  build();
  ScrollTrigger.refresh();
});
