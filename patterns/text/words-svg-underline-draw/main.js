/**
 * Hand-drawn SVG underline: each marked word gets an SVG measured to its exact rendered
 * pixel width so 1 viewBox unit equals 1 CSS pixel (no aspect distortion and exact
 * stroke-dasharray math). A bespoke wobbly cubic Bezier path sits beneath each word, and
 * one pinned ScrollTrigger timeline draws every stroke left to right in sequence.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the drawing lags behind the scroll
const PIN_LENGTH = 2400; // px of scroll the pinned sequence spans
const STROKE_WIDTH = 3.8; // px thickness of the hand-drawn underline
const DRAWS = [
  // start and end of each underline on the 0-1 scroll timeline
  [0.04, 0.24],
  [0.24, 0.44],
  [0.42, 0.68],
  [0.7, 0.94],
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const words = [...document.querySelectorAll('[data-u]')];
const count = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');

// Distinct hand-drawn curves normalised in [0..1] x [0..18] so each word has its own stroke.
const CURVES = [
  (w) => `M 2 11.5 C ${w * 0.22} 5.2, ${w * 0.44} 14.2, ${w * 0.66} 9.4 S ${w * 0.88} 6.2, ${w - 2} 9.8`,
  (w) => `M 2 9.4 C ${w * 0.24} 14.4, ${w * 0.48} 4.8, ${w * 0.72} 10.6 S ${w * 0.9} 12.8, ${w - 2} 6.6`,
  (w) => `M 2 12.2 C ${w * 0.2} 7.4, ${w * 0.42} 13.6, ${w * 0.62} 8.4 S ${w * 0.86} 11.8, ${w - 2} 7.8`,
  (w) => `M 2 10.2 C ${w * 0.26} 13.8, ${w * 0.52} 5.6, ${w * 0.74} 11.4 S ${w * 0.9} 8.2, ${w - 2} 6.4`,
];

let timeline = null;

function build() {
  if (timeline) {
    timeline.scrollTrigger?.kill();
    timeline.kill();
  }

  const paths = words.map((word, i) => {
    word.querySelector('svg')?.remove();
    const w = Math.max(48, Math.round(word.getBoundingClientRect().width + 8));
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} 18`);
    svg.setAttribute('aria-hidden', 'true');
    svg.style.width = `${w}px`;

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', CURVES[i % CURVES.length](w));
    path.setAttribute('stroke-width', String(STROKE_WIDTH));
    svg.appendChild(path);
    word.appendChild(svg);
    return path;
  });

  gsap.set(paths, { drawSVG: '0% 0%' });
  gsap.set(fill, { scaleX: 0 });

  timeline = gsap.timeline({
    scrollTrigger: {
      trigger: '.board',
      start: 'top top',
      end: '+=' + PIN_LENGTH,
      pin: true,
      scrub: SCRUB,
      onUpdate(self) {
        const done = DRAWS.filter(([, end]) => self.progress >= end - 0.02).length;
        count.textContent = `${String(done).padStart(2, '0')} / 0${paths.length} strokes`;
      },
    },
  });

  timeline.to(fill, { scaleX: 1, ease: 'none', duration: 1 }, 0);
  paths.forEach((path, i) => {
    const [start, end] = DRAWS[i] || [0.1 + i * 0.2, 0.28 + i * 0.2];
    timeline.to(path, { drawSVG: '0% 100%', ease: 'none', duration: end - start }, start);
  });
}

document.fonts.ready.then(build);

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    build();
    ScrollTrigger.refresh();
  }, 180);
});
