/**
 * Lazy sequence. Each picture waits until its frame enters the viewport and the image has decoded,
 * then fades in from a slight zoom while its caption follows a beat later. Starts are queued a fixed
 * interval apart, so a whole row that arrives at once still comes in one after another.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START = 'top 92%'; // a picture starts loading in when its frame's top crosses 92% of the viewport
const STAGGER = 0.14; // minimum seconds between the starts of two pictures
const FADE = 1.1; // seconds a picture takes to fade in
const SCALE = 1.08; // zoom a picture starts at; it settles to 1 as it fades in
const EASE = 'power3.out'; // arrival curve of the fade and zoom
const CAPTION_DELAY = 0.18; // seconds after its picture that a caption starts to follow
const DECODE_TIMEOUT = 1200; // ms to wait for a picture to decode before showing it anyway
// ---------------------------------------------------------------------------------------------

const works = gsap.utils.toArray('[data-work]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fade = (value) => (reduced ? Math.min(value, 0.2) : value);

// Resolves when the image is decoded, when decoding fails, or when the timeout passes.
function decoded(img) {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, DECODE_TIMEOUT);
    img.decode ? img.decode().then(done, done) : done();
  });
}

let nextStart = 0; // clock time (seconds) at which the next picture is allowed to start

function reveal(work) {
  const img = work.querySelector('img');
  const caption = work.querySelector('figcaption');
  decoded(img).then(() => {
    const now = performance.now() / 1000;
    nextStart = Math.max(now, nextStart + STAGGER);
    gsap
      .timeline({ delay: Math.max(0, nextStart - now) })
      .to(img, { opacity: 1, scale: 1, duration: fade(FADE), ease: EASE })
      .to(caption, { opacity: 1, y: 0, duration: fade(0.6), ease: EASE }, CAPTION_DELAY);
  });
}

works.forEach((work) => {
  gsap.set(work.querySelector('img'), { opacity: 0, scale: reduced ? 1 : SCALE });
  gsap.set(work.querySelector('figcaption'), { opacity: 0, y: 14 });
  ScrollTrigger.create({ trigger: work, start: START, once: true, onEnter: () => reveal(work) });
});

// The headline reflows when its font arrives, which moves every start position.
document.fonts.ready.then(() => ScrollTrigger.refresh());
