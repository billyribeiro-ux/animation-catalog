/**
 * Text-knockout hero. An oversized display word is the only white shape inside an SVG <mask>,
 * so a photograph shows through the letterforms alone. Scroll scrubs one timeline that pans
 * the photograph a full frame-width behind the word while the word itself drifts and swells
 * gently against it, which keeps the knockout feeling live rather than printed.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PAN_ROOM = 0.36; // extra image width beyond the viewport, as a fraction of it
const DRIFT = 42; // px the word drifts against the pan
const WORD_SCALE = 1.05; // scale the word reaches at full scroll
const WORD_HEIGHT = 0.42; // font size as a fraction of the viewport height
const SCRUB = 1.0; // seconds the pan lags behind the scroll
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const word = document.querySelector('[data-word]');
const pan = document.querySelector('[data-pan]');

let W = 0;
let H = 0;
let panDistance = 0;
let timeline = null;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  const imageWidth = Math.round(W * (1 + PAN_ROOM));
  photo.setAttribute('width', imageWidth);
  photo.setAttribute('height', H);
  panDistance = imageWidth - W;

  const fontSize = Math.round(H * WORD_HEIGHT);
  word.setAttribute('font-size', fontSize);
  word.setAttribute('x', Math.round(W / 2));
  word.setAttribute('y', Math.round(H * 0.5 + fontSize * 0.35));
  word.setAttribute('textLength', Math.round(W * 0.92));
  word.setAttribute('lengthAdjust', 'spacingAndGlyphs');
}

function build() {
  if (timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
  }
  // Pan with the x attribute, not a transform: mask content lives in the element's user
  // space, so a CSS transform would carry the knockout word along with the photograph.
  gsap.set(photo, { attr: { x: 0 } });
  gsap.set(word, { x: DRIFT, scale: 1, svgOrigin: `${W / 2} ${H * 0.5}` });

  timeline = gsap.timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        pan.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      },
    },
  });
  timeline.to(photo, { attr: { x: -panDistance }, ease: 'none', duration: 1 }, 0);
  timeline.to(word, { x: -DRIFT, scale: WORD_SCALE, ease: 'power1.inOut', duration: 1 }, 0);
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
