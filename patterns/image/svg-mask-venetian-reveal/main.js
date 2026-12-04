/**
 * Venetian reveal. A stack of horizontal rectangles lives inside an SVG <mask> over a hero
 * photograph. Scroll scrubs a single timeline in which the slats unfold from their own centre
 * lines one after another, so the photograph appears through a smooth top-to-bottom wave.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 9; // slats stacked top to bottom
const STAGGER = 0.055; // timeline seconds between the start of one slat and the next
const OPEN = 0.36; // timeline seconds one slat takes to unfold
const SCRUB = 1.0; // seconds the reveal lags behind the scroll
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const slatGroup = document.querySelector('[data-slats]');
const fill = document.querySelector('[data-fill]');
const hint = document.querySelector('[data-hint]');

const slats = [];
let W = 0;
let H = 0;
let timeline = null;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  photo.setAttribute('width', W);
  photo.setAttribute('height', H);
  slatGroup.replaceChildren();
  slats.length = 0;
  const rowHeight = H / ROWS;
  for (let index = 0; index < ROWS; index++) {
    const slat = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    slat.setAttribute('x', -2);
    slat.setAttribute('width', W + 4);
    slat.setAttribute('fill', '#fff');
    slat._mid = Math.round(index * rowHeight + rowHeight / 2); // folded shut, at its centre line
    slat._openY = Math.round(index * rowHeight);
    slat._openH = Math.ceil(rowHeight) + 1; // one pixel of overlap hides the seams
    slat.setAttribute('y', slat._mid);
    slat.setAttribute('height', 0);
    slatGroup.appendChild(slat);
    slats.push(slat);
  }
}

function build() {
  if (timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
  }
  slats.forEach((slat) => gsap.set(slat, { attr: { y: slat._mid, height: 0 } }));
  gsap.set(hint, { autoAlpha: 1, y: 0 });

  timeline = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });
  slats.forEach((slat, index) => {
    timeline.to(slat, { attr: { y: slat._openY, height: slat._openH }, duration: OPEN }, index * STAGGER);
  });
  timeline.to(hint, { autoAlpha: 0, y: -8, duration: 0.08, ease: 'power1.out' }, 0);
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
