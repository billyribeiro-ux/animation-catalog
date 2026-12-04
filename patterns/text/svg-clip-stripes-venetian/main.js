/**
 * Venetian slat reveal: the headline is drawn once as SVG text, then sliced into horizontal
 * slats, each one a <use> copy of the word clipped by its own band rect. A scroll-scrubbed
 * timeline scales the band rects open with a top-to-bottom stagger (the venetian tilt), a
 * soft highlight floods across once the last slat opens, and the pull cord rises the whole way.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STRIPS = 9; // horizontal slats the word is sliced into
const STAGGER = 0.075; // timeline seconds between one slat starting to open and the next
const SLAT_DURATION = 0.18; // timeline seconds one slat takes to open
const SLAT_MIN = 0.045; // how much of a closed slat still catches light
const SCRUB = 1.1; // seconds the slats lag behind the scroll
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.querySelector('[data-blinds]');
const defs = svg.querySelector('defs');
const slats = svg.querySelector('[data-slats]');
const skeleton = svg.querySelector('[data-skeleton]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const viewBox = svg.viewBox.baseVal;
const bandH = viewBox.height / STRIPS;
const bands = [];

for (let i = 0; i < STRIPS; i++) {
  // Blind skeleton: the slat edges stay visible even while the bands are shut.
  const edge = document.createElementNS(SVG_NS, 'line');
  edge.setAttribute('x1', 24);
  edge.setAttribute('x2', viewBox.width - 24);
  edge.setAttribute('y1', i * bandH);
  edge.setAttribute('y2', i * bandH);
  skeleton.appendChild(edge);

  const clip = document.createElementNS(SVG_NS, 'clipPath');
  clip.setAttribute('id', `slat-${i}`);
  const rect = document.createElementNS(SVG_NS, 'rect');
  rect.setAttribute('x', 0);
  rect.setAttribute('y', i * bandH);
  rect.setAttribute('width', viewBox.width);
  rect.setAttribute('height', bandH);
  clip.appendChild(rect);
  defs.appendChild(clip);

  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', '#word');
  use.setAttribute('clip-path', `url(#slat-${i})`);
  slats.appendChild(use);
  bands.push(rect);
}

const bottomEdge = document.createElementNS(SVG_NS, 'line');
bottomEdge.setAttribute('x1', 24);
bottomEdge.setAttribute('x2', viewBox.width - 24);
bottomEdge.setAttribute('y1', viewBox.height);
bottomEdge.setAttribute('y2', viewBox.height);
skeleton.appendChild(bottomEdge);

if (reduced) {
  gsap.set(bands, { scaleY: 1 });
  gsap.set('[data-cord]', { y: -150 });
  readout.textContent = '100';
  gsap.set(fill, { scaleX: 1 });
} else {
  // Closed slats still catch a sliver of light at their centre.
  gsap.set(bands, { transformOrigin: '50% 50%', scaleY: SLAT_MIN });

  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '[data-pin]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });

  bands.forEach((rect, i) => {
    timeline.to(rect, { scaleY: 1, duration: SLAT_DURATION, ease: 'power2.inOut' }, i * STAGGER);
  });

  // Once the last slat is open, one pass of morning light crosses the lettering.
  timeline.fromTo(
    '[data-flood]',
    { attr: { x: -480 }, opacity: 0.9 },
    { attr: { x: 1280 }, opacity: 0.9, duration: 0.16, ease: 'power1.in' },
    0.8
  );
  timeline.to('[data-flood]', { opacity: 0, duration: 0.04 }, 0.96);

  // The pull cord climbs the whole way down the page.
  timeline.to('[data-cord]', { y: -150, duration: 1 }, 0);
}
